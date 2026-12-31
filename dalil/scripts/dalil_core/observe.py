"""Build review scopes. Never put patch text in a review cursor."""
import argparse
import difflib
import json
import re
from collections.abc import Callable
from pathlib import Path

from .common import SECRET, Json, key, require, sensitive
from .git import Changes, Entry, blob, delta, git, local, oid, run, tree, val, working

LIMITS = {"quick": (5, 6000), "standard": (20, 24000), "deep": (80, 90000)}


def github(path: Path, pr: str, budget: int) -> tuple[Json, list[Json]]:
    require(re.fullmatch(r"[\w-]+/[\w.-]+/[1-9]\d*", pr, re.ASCII) and ".." not in pr)
    repo, num = pr.rsplit("/", 1)

    def get(extra: str = "") -> Json | list[Json]:
        url = f"repos/{repo}/pulls/{num}{extra}"
        return json.loads(run(["gh", "api", "--hostname", "github.com", "--method", "GET", url], path))

    meta = get()
    if not isinstance(meta, dict):
        raise ValueError
    count = meta["changed_files"]
    rows = []
    for page in range(1, min(30, (count + 99) // 100) + 1):
        batch = get(f"/files?per_page=100&page={page}")
        if not isinstance(batch, list):
            raise ValueError
        rows.extend(batch)
        if len(batch) < 100 or len(rows) >= budget:
            break
    after = get()
    if not isinstance(after, dict):
        raise ValueError
    require(count == after["changed_files"] and all(
        meta[x]["sha"] == after[x]["sha"] for x in ("head", "base")
    ), "PR changed during read")
    require(len({row["filename"] for row in rows}) == len(rows), "inconsistent PR listing")
    return meta, rows


def diff(path: Path, stage: str, name: str, old: Entry | None, new: Entry | None) -> str | None:
    if stage == "excluded":
        return None
    before = blob(path, old)
    if stage in ("unstaged", "untracked"):
        actual, after = local(path, name)
        require(actual == new, "file changed during review")
        if not actual:
            after = b""
    else:
        after = blob(path, new)
    if before is None or after is None or b"\0" in before or b"\0" in after:
        return None
    try:
        left = before.decode().splitlines(True)
        right = after.decode().splitlines(True)
    except UnicodeError:
        return None
    if len(left) * len(right) > 4_000_000:
        return None
    lines = difflib.unified_diff(left, right, "before", "after")
    return "".join(line if line.endswith("\n") else line + "\n" for line in lines) or (
        f"metadata change {old} -> {new}"
    )


def revisions(path: Path, args: argparse.Namespace, cursors: Json) -> tuple[str, str | None, str | None, str]:
    if args.commit:
        head = oid(path, args.commit)
        base = val(path, "rev-parse", "--verify", head + "^1")
        require(base or val(path, "rev-parse", "--is-shallow-repository") == "false", "missing parent")
        return "commit/" + head, head, base, "single commit vs first parent"
    if args.branch:
        ref = args.branch if args.branch.startswith("refs/") else "refs/heads/" + args.branch
        require(ref.startswith(("refs/heads/", "refs/remotes/")))
        require(git(path, "check-ref-format", ref, optional=True) is not None, "invalid branch")
        head = oid(path, ref)
    else:
        head = val(path, "rev-parse", "--verify", "HEAD")
        ref = val(path, "symbolic-ref", "-q", "HEAD") or "detached/" + str(head)
    require(not sensitive(ref), "unsafe branch metadata")
    if args.wip:
        return "wip/" + key([str(path), ref]), head, head, "working tree vs index and HEAD"
    if args.base:
        require(head, "no committed head")
        base = val(path, "merge-base", oid(path, args.base), head)
        require(base, "no common base")
        return ref, head, base, "merge base"
    old = cursors.get(ref, {}).get("head")
    if not args.full and old and head and git(
        path, "merge-base", "--is-ancestor", old, head, optional=True
    ) is not None:
        return ref, head, old, "incremental"
    return ref, head, None, "full tree, missing or divergent cursor"


def scope(path: Path, args: argparse.Namespace, state: Json) -> tuple[Json, Json]:
    maxfiles, cap = LIMITS[args.mode]
    if args.files is not None:
        maxfiles = args.files
    if args.chars is not None:
        cap = args.chars
    require(0 < maxfiles <= 200 and 0 < cap <= 500_000)
    cursors = state.get("cursors", {})
    patches: dict[str, str] = {}
    skips: dict[str, str] = {}
    covered: list[str] = []
    marks: dict[str, str] = {}

    def add(label: str, name: str, payload: Callable[[], str | None]) -> None:
        nonlocal cap
        if sensitive(name):
            skips[key(label)] = "sensitive path"
            return
        if args.path and name not in args.path:
            skips[label] = "outside selection"
            return
        if len(patches) >= maxfiles or cap <= 0:
            skips[label] = "budget"
            return
        if not args.path and re.search(
            r"(^|/)(vendor|dist|node_modules|target)/|\.lock$|package-lock\.json$|\.min\.js$", name
        ):
            skips[label] = "generated or dependency"
            return
        data = payload()
        if data is None:
            skips[label] = "unavailable, binary, conflict or truncated"
            return
        # A private key or an assignment may span multiple lines.
        if SECRET.search(data):
            skips[label] = "redacted"
            return
        patches[label] = data[:cap]
        if len(data) > cap:
            skips[label] = "truncated"
        else:
            covered.append(label)
        cap -= len(data)

    if args.pr:
        require(not sensitive(args.pr), "unsafe PR identifier")
        meta, rows = github(path, args.pr, maxfiles if not args.path else 3000)
        ref = "pr/" + args.pr
        head, base = meta["head"]["sha"], meta["base"]["sha"]
        previous = cursors.get(ref, {})
        for row in rows:
            name = row["filename"]
            if sensitive(name) or sensitive(row.get("previous_filename", "-")):
                skips[key(name)] = "sensitive path"
                continue
            patch = row.get("patch")
            ok = patch and sum(line.startswith(("+", "-")) for line in patch.splitlines()) == row["changes"]
            marks[name] = key([row["sha"], row["status"], patch, row.get("previous_filename")])
            if ok and not args.full and previous.get("base") == base and previous["marks"].get(name) == marks[name]:
                continue
            add(name, name, lambda: patch if ok else None)
        if len(rows) != meta["changed_files"]:
            skips["<remaining>"] = "incomplete GitHub listing"
        reason = "GitHub net patches, " + meta["state"]
    else:
        ref, head, base, reason = revisions(path, args, cursors)
        changes: Changes
        if args.wip:
            changes = working(path, head)
        else:
            left, right = tree(path, base), tree(path, head)
            changes = {("commit", n): (left.get(n), right.get(n)) for n in delta(left, right)}
        previous = cursors.get(ref, {})
        for (stage, name), (old, new) in sorted(changes.items()):
            label = stage + ":" + name
            if args.wip and not sensitive(name):
                marks[label] = key([old, new])
                if not args.full and previous.get("head") == head and previous.get("marks", {}).get(label) == marks[label]:
                    continue
            add(label, name, lambda: diff(path, stage, name, old, new))

    result = dict(ref=ref, base=base, head=head, reason=reason, covered=covered, skipped=skips, mode=args.mode)
    result["partial"] = bool(skips) or args.mode == "quick" or bool(args.path)
    result["snapshot"] = key([result, marks, patches])
    cursor = dict(head=head, base=base, base_ref=args.base or cursors.get(ref, {}).get("base_ref"), marks=marks)
    return dict(**result, patches=patches), cursor
