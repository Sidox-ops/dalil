"""Dalil command line. Send private summaries via JSON stdin."""
import argparse
import json
import os
import platform
import sys
import time
from pathlib import Path

# With -I the installed package must be added explicitly.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from dalil_core import state
from dalil_core.common import InvalidInput, Json, key, require, sensitive
from dalil_core.git import executable, inventory, val
from dalil_core.observe import LIMITS, scope
from dalil_core.state import safe, strings

ACTIONS = (
    "doctor inspect init-state resume status review-scope record-review "
    "set-preferences update-roadmap finding-update export-state delete-state topics"
).split()
MARKERS = {
    "tsconfig.json": "TypeScript", "package.json": "Node candidate",
    "pyproject.toml": "Python", "requirements.txt": "Python", "Cargo.toml": "Rust",
}
IGNORE = {"target", "build", "dist", "vendor", "node_modules", "bin", "obj", "__pycache__"}


def scan(path: Path) -> Json:
    stack = {}
    limit = 2000
    partial = False

    def inaccessible(_: OSError) -> None:
        nonlocal partial
        partial = True

    for directory, dirs, files in os.walk(path, onerror=inaccessible):
        folder = Path(directory)
        dirs[:] = sorted(n for n in dirs if not n.startswith(".") and n not in IGNORE
                         and not sensitive(n) and (folder / n).resolve() == folder / n)
        limit -= len(dirs) + len(files)
        if limit < 0:
            return dict(markers=stack, partial=True)
        for name in sorted(files):
            language = MARKERS.get(name) or ("C#" if name.endswith((".sln", ".csproj")) else None)
            if language and not sensitive(name) and not (folder / name).is_symlink():
                stack[(folder / name).relative_to(path).as_posix()] = language
    return dict(markers=stack, partial=partial)


class Parser(argparse.ArgumentParser):
    def error(self, message: str) -> None:
        raise InvalidInput("invalid arguments, see --help")


def arguments() -> argparse.Namespace:
    parser = Parser(allow_abbrev=False)
    parser.add_argument("action", choices=ACTIONS)
    parser.add_argument("--repo", default=".")
    parser.add_argument("--root-only", action="store_true")
    group = parser.add_mutually_exclusive_group()
    for flag in ("branch", "commit", "pr"):
        group.add_argument("--" + flag)
    group.add_argument("--wip", action="store_true")
    for flag in ("confirm", "full", "remember", "reuse"):
        parser.add_argument("--" + flag, action="store_true")
    parser.add_argument("--mode", choices=LIMITS, default="standard")
    for flag in ("base", "topic"):
        parser.add_argument("--" + flag)
    for flag in ("chars", "files", "revision"):
        parser.add_argument("--" + flag, type=int)
    parser.add_argument("--path", action="append")
    args = parser.parse_args()
    require(all(x is None or x.strip() for x in (args.pr, args.branch, args.commit, args.base)))
    require(not (args.base and (args.pr or args.commit or args.wip)))
    return args


def record(path: Path, args: argparse.Namespace, data: Json, saved: Json, now: int) -> None:
    meta, cursor = scope(path, args, saved)
    patches = meta.pop("patches")
    require(meta["snapshot"] == data["snapshot"], "scope changed, read again")
    reviewed = strings(data["reviewed"])
    require(len(set(reviewed)) == len(reviewed) and set(reviewed) <= patches.keys())
    require(type(data["complete"]) is bool)
    meta["partial"] |= set(reviewed) != set(meta["covered"]) or not data["complete"]
    review_id = key([saved["id"], saved["revision"], meta["snapshot"]])[:16]
    meta.update(id=review_id, at=now, summary=safe(data["summary"]), reviewed=reviewed,
                origin="static mentor review")
    if not meta["partial"]:
        cursor.update(review_id=review_id, at=now)
        if args.wip:
            cursor["worktree"] = key(str(path))[:16]
        saved["cursors"][meta["ref"]] = cursor
    findings = data.get("findings", [])
    require(isinstance(findings, list))
    for point in findings:
        anchor = safe(point["anchor"])
        fid = key([meta["ref"], anchor])[:16]
        require(point["priority"] in ("critical", "important", "suggestion"))
        item = saved["findings"].setdefault(fid, {"status": "open"})
        if item["status"] == "resolved":
            item.pop("evidence", None)
            item["status"] = "open"
        item.update(id=fid, ref=meta["ref"], anchor=anchor, text=safe(point["text"]),
                    priority=point["priority"], review=review_id, at=now)
    saved["observations"] = (saved["observations"] + strings(data.get("observations", [])))[-40:]
    saved["reviews"].append(meta)


def update(args: argparse.Namespace, data: Json, saved: Json, now: int) -> None:
    if args.action == "set-preferences":
        saved["preferences"].update(state.prefs(data))
    elif args.action == "update-roadmap":
        require(data.keys() <= {"brief", *state.LISTS})
        if data.keys() & {"brief", "stack", "focus"}:
            require(args.confirm)
        for field, value in data.items():
            saved[field] = safe(value) if field == "brief" else strings(value)
    elif args.action == "finding-update":
        item = saved["findings"][data["id"]]
        require(data["status"] in state.STATUSES)
        item.update(status=data["status"], evidence=safe(data["evidence"]), at=now)


def main() -> Json | list[Json]:
    args = arguments()
    action = args.action
    if action == "doctor":
        skill = Path(__file__).resolve().parents[1]
        return dict(python=platform.python_version(), git=bool(executable("git", skill)),
                    gh=bool(executable("gh", skill)), offline=True)
    if action == "topics":
        file = Path(__file__).resolve().parents[1] / "references/knowledge-index.json"
        index = json.loads(file.read_text("utf8"))
        return [r for r in index if not args.topic or args.topic.lower() in json.dumps(r).lower()]

    path = Path(args.repo).resolve(strict=True)
    require(path.is_dir())
    top = val(path, "rev-parse", "--show-toplevel") if executable("git", path) else None
    if top:
        project = Path(top).resolve(strict=True)
        require(path.is_relative_to(project), "Git root outside selected project")
        require(not args.root_only or path == project, "open the Git root for this review")
        path = project
    common = val(path, "rev-parse", "--path-format=absolute", "--git-common-dir") if top else None
    require(not top or common, "Git common directory unavailable")
    if common:
        # Keep distinct bare or externally managed common directories separate.
        store = Path(common).resolve()
        identity = store.parent if store.name == ".git" else store
    else:
        identity = path
    if action == "inspect":
        return dict(**scan(path), git=inventory(path) if top else None)
    if action in ("record-review", "review-scope"):
        require(args.pr or top, "Local Git scope unavailable. Ask for a snippet or diff to review.")

    try:
        home = state.root(path)
        ident = key(str(identity))
        file = home / (ident + ".json")
        saved = state.load(file)
    except (ValueError, OSError, KeyError, TypeError, RecursionError) as error:
        if action == "review-scope":
            return dict(**scope(path, args, {})[0], stateless=True)
        raise InvalidInput("state unavailable or unsafe, preserve existing data") from error

    if action == "review-scope":
        return dict(**scope(path, args, saved or {})[0], revision=saved["revision"] if saved else None)
    if action == "status":
        return state.summary(saved) if saved else dict(initialized=False)
    if action == "resume" and not saved:
        return dict(initialized=False, **scan(path))
    if action == "init-state":
        require(args.confirm and saved is None, "confirm once after onboarding")
    else:
        require(saved is not None, "initialize private state first")
    if action == "export-state":
        require(args.confirm)
        return saved

    data = {}
    if action not in ("resume", "delete-state"):
        raw = sys.stdin.buffer.read(65537)
        require(len(raw) <= 65536, "input exceeds 64 KiB")
        data = json.loads(raw)
        require(isinstance(data, dict))

    with state.lock(file):
        require(saved == state.load(file), "concurrent change, reload")
        if action not in ("init-state", "resume"):
            require(args.revision == saved["revision"], "revision changed, reload")
        now = int(time.time())
        defaults = home / "preferences.json"
        if action == "delete-state":
            require(args.confirm)
            file.unlink()
            return dict(deleted=ident)
        if action == "init-state":
            saved = state.initial(ident, data, defaults if args.reuse else None)
        if action in ("init-state", "resume", "record-review") and top:
            state.refresh(saved, inventory(path), now)
        if action == "record-review":
            record(path, args, data, saved, now)
        else:
            update(args, data, saved, now)
        state.compact(saved, now)
        state.save(file, state.validate(saved, ident))
        result = state.summary(saved)
        if action == "set-preferences" and args.remember:
            try:
                state.save(defaults, saved["preferences"])
            except (OSError, InvalidInput):
                result["warning"] = "project saved, global preferences unchanged"
        return result


if __name__ == "__main__":
    try:
        print(json.dumps(main(), ensure_ascii=True))
    except Exception as error:
        message = str(error) if isinstance(error, InvalidInput) else type(error).__name__
        print(json.dumps({"error": message, "saved": False}))
        sys.exit(2)
