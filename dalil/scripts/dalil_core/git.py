"""Bounded plumbing calls and raw-byte comparisons. Never invoke project tools."""
import hashlib
import os
import re
import subprocess
import threading
from collections import Counter
from pathlib import Path
from typing import Literal, overload

from .common import InvalidInput, Json, key, require, sensitive

Entry = tuple[str, str]
Changes = dict[tuple[str, str], tuple[Entry | None, Entry | None]]
MAX_FILE = 256_000


def executable(name: str, project: Path) -> Path | None:
    # Ignore relative PATH entries and Windows implicit current-directory search.
    for parent in (project, *project.parents):
        if (parent / ".git").exists():
            project = parent
            break
    for directory in os.get_exec_path():
        if not Path(directory).is_absolute():
            continue
        path = Path(directory) / (name + ".exe" if os.name == "nt" else name)
        if path.is_file() and os.access(path, os.X_OK):
            resolved = path.resolve()
            if not resolved.is_relative_to(project) and not path.is_relative_to(project):
                return resolved
    return None


def run(args: list[str], cwd: Path, limit: int = 8_000_000, optional: bool = False) -> bytes | None:
    require(args[0] in ("git", "gh"))
    exe = executable(args[0], cwd)
    require(exe, "missing trusted CLI outside project")
    env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "GH_"))}
    env["PATH"] = os.pathsep.join(
        directory for directory in os.get_exec_path()
        if Path(directory).is_absolute() and not Path(directory).resolve().is_relative_to(cwd)
    )
    env.update(
        GIT_OPTIONAL_LOCKS="0", GIT_NO_LAZY_FETCH="1", GIT_ALLOW_PROTOCOL="",
        GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL=os.devnull, GIT_TERMINAL_PROMPT="0",
        GIT_NO_REPLACE_OBJECTS="1", GH_PROMPT_DISABLED="1", GH_NO_UPDATE_NOTIFIER="1",
        GH_NO_EXTENSION_UPDATE_NOTIFIER="1", GH_PAGER="",
    )
    if args[0] == "gh":
        for name in ("GH_TOKEN", "GH_CONFIG_DIR"):
            if name in os.environ:
                env[name] = os.environ[name]

    with subprocess.Popen(
        [str(exe), *args[1:]], cwd=cwd, env=env, stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, shell=False,
    ) as proc:
        timer = threading.Timer(12, proc.kill)
        timer.start()
        try:
            assert proc.stdout is not None
            data = proc.stdout.read(limit + 1)
            if len(data) > limit:
                proc.kill()
                raise InvalidInput("output cap reached, narrow scope")
            if proc.wait():
                if optional:
                    return None
                raise InvalidInput("read failed or unavailable revision/access")
            return data
        finally:
            timer.cancel()


@overload
def git(path: Path, *args: str, limit: int = ..., optional: Literal[False] = ...) -> bytes: ...


@overload
def git(path: Path, *args: str, limit: int = ..., optional: Literal[True]) -> bytes | None: ...


def git(path: Path, *args: str, limit: int = 8_000_000, optional: bool = False) -> bytes | None:
    return run([
        "git", "--no-pager", "-c", "core.fsmonitor=false", "-c", "core.untrackedCache=false",
        "-c", "core.hooksPath=" + os.devnull, "-c", "core.quotePath=false",
        "-c", "core.alternateRefsCommand=", "-c", "maintenance.auto=false", *args,
    ], path, limit, optional)


def val(path: Path, *args: str) -> str | None:
    data = git(path, *args, optional=True)
    return os.fsdecode(data.removesuffix(b"\n")) if data else None


def oid(path: Path, ref: str) -> str:
    require(ref and not ref.startswith("-") and ref.isprintable() and ":" not in ref)
    result = val(path, "rev-parse", "--verify", "--end-of-options", ref + "^{commit}")
    require(result and re.fullmatch("[a-f0-9]{40}|[a-f0-9]{64}", result), "unknown commit")
    return result


def tree(path: Path, rev: str | None) -> dict[str, Entry]:
    if not rev:
        return {}
    out = {}
    for row in git(path, "ls-tree", "-rz", rev).split(b"\0")[:-1]:
        meta, name = row.split(b"\t", 1)
        mode, _, obj = meta.decode().split()
        out[os.fsdecode(name)] = (mode, obj)
    return out


def local(path: Path, name: str) -> tuple[Entry | None, bytes | None]:
    require(not Path(name).anchor and ".." not in Path(name).parts)
    file = path / name
    if sensitive(name):
        return ("excluded", ""), None
    if file.resolve() != file or file.is_symlink():
        return ("link", ""), None
    if not file.exists():
        return None, None
    if not file.is_file() or file.stat().st_size > MAX_FILE:
        return ("large-or-special", ""), None
    with file.open("rb") as stream:
        data = stream.read(MAX_FILE + 1)
    require(len(data) <= MAX_FILE, "file changed during review")
    return ("file", hashlib.sha256(data).hexdigest()), data


def blob(path: Path, item: Entry | None) -> bytes | None:
    if not item:
        return b""
    if item[0] not in ("100644", "100755"):
        return None
    if int(git(path, "cat-file", "-s", item[1])) > MAX_FILE:
        return None
    return git(path, "cat-file", "blob", item[1], limit=MAX_FILE)


def delta(left: dict[str, Entry], right: dict[str, Entry]) -> list[str]:
    return sorted(n for n in left.keys() | right.keys() if left.get(n) != right.get(n))


def working(path: Path, head: str | None) -> Changes:
    index = {}
    changes: Changes = {}
    for row in git(path, "ls-files", "-sz").split(b"\0")[:-1]:
        meta, name = row.split(b"\t", 1)
        mode, obj, stage = meta.decode().split()
        index[os.fsdecode(name)] = (mode if stage == "0" else "conflict", obj)
    base = tree(path, head)
    for name in delta(base, index):
        changes["staged", name] = (base.get(name), index.get(name))
    others = git(path, "ls-files", "--others", "--exclude-standard", "-z")
    free = {os.fsdecode(name) for name in others.split(b"\0")[:-1]}
    require(len(index) + len(free) <= 15_000, "worktree too large for full scan")
    budget = 64_000_000
    for name in sorted(index.keys() | free):
        old = index.get(name)
        if sensitive(name) or (old and old[0] not in ("100644", "100755")):
            changes["excluded", name] = (old, None)
            continue
        new, data = local(path, name)
        budget -= len(data or b"")
        require(budget >= 0, "worktree scan cap reached")
        if old and data is not None:
            algo = "sha1" if len(old[1]) == 40 else "sha256"
            digest = hashlib.new(algo, b"blob %d\0" % len(data) + data, usedforsecurity=False)
            if digest.hexdigest() == old[1]:
                if os.name == "nt" or bool((path / name).stat().st_mode & 0o100) == (old[0] == "100755"):
                    continue
        changes["unstaged" if old else "untracked", name] = (old, new)
    return changes


def inventory(path: Path) -> Json:
    branches = {}
    fmt = "--format=%(refname)%00%(objectname)%00%(upstream)"
    for row in git(path, "for-each-ref", fmt, "refs/heads", "refs/remotes").splitlines():
        ref, head, upstream = os.fsdecode(row).split("\0")
        require(not sensitive(ref) and not sensitive(upstream or "-"), "unsafe branch metadata")
        branches[ref] = dict(head_oid=head, upstream=upstream or None)
    work = {}
    for record in git(path, "worktree", "list", "--porcelain", "-z").split(b"\0\0"):
        if not record:
            continue
        fields = dict(os.fsdecode(f).partition(" ")[::2] for f in record.split(b"\0"))
        ref = fields.get("branch")
        require(not sensitive(ref or "-"), "unsafe worktree metadata")
        # A Git record is not permission to traverse another checkout.
        current = Path(fields["worktree"]) == path
        info: Json = dict(ref=ref, head=fields.get("HEAD"), current=current)
        work[key(fields["worktree"])[:16]] = info
        if not current:
            info["unavailable"] = True
            continue
        try:
            changes = working(path, val(path, "rev-parse", "--verify", "HEAD"))
            counts = dict(Counter(stage for stage, _ in changes))
            info.update(fingerprint=key(sorted(changes.items())), counts=counts)
        except (ValueError, OSError):
            info["unavailable"] = True
    return dict(branches=branches, worktrees=work, remote_freshness="unknown")
