"""Version 1 snapshots, opt-in preferences and revision-checked writes."""
import json
import os
import re
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from .common import SECRET, Json, require

STATUSES = ("open", "resolved", "accepted", "ignored", "uncertain")
LISTS = ("focus", "roadmap", "stack", "decisions")
DEFAULTS = dict(language="auto", tone="warm", depth="adaptive", retention=100)
MAX_STATE = 16 * 1024 * 1024


def check_private(path: Path) -> None:
    require(not path.is_symlink() and path.resolve() == path, "unsafe private path")
    if path.exists() and os.name != "nt":
        info = path.stat()
        require(info.st_uid == os.getuid() and not info.st_mode & 0o077, "restrict private permissions")


def root(project: Path) -> Path:
    if os.name == "nt":
        default = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "Dalil"
    else:
        default = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share") / "dalil"
    path = Path(os.environ.get("DALIL_HOME") or default)
    require(path.is_absolute() and not path.is_symlink())
    path = path.resolve()
    require(not path.is_relative_to(project), "state must be outside project")
    for parent in (path, *path.parents):
        require(not (parent / ".git").exists() and not (parent / "HEAD").is_file(),
                "use private DALIL_HOME outside Git")
    check_private(path)
    return path


def safe(value: str) -> str:
    require(
        isinstance(value, str) and 0 < len(value) <= 500 and value.strip()
        and value.isprintable() and not SECRET.search(value)
        and "~~~" not in value and "```" not in value and "://" not in value,
        "use short plain summaries without secrets",
    )
    return value


def strings(values: list[str]) -> list[str]:
    require(isinstance(values, list) and len(values) <= 200)
    return [safe(value) for value in values]


def prefs(data: Json) -> Json:
    require(isinstance(data, dict) and data.keys() <= DEFAULTS.keys())
    require(data.get("tone", "warm") in ("warm", "neutral", "direct"))
    require(data.get("depth", "adaptive") in ("short", "standard", "detailed", "adaptive"))
    safe(data.get("language", "auto"))
    retention = data.get("retention", 100)
    require(type(retention) is int and 1 <= retention <= 1000)
    return data


def validate(state: Json, ident: str) -> Json:
    require(isinstance(state, dict) and state["id"] == ident, "wrong project state")
    require(type(state["schema_version"]) is int and state["schema_version"] == 1, "unsupported state version")
    require(type(state["revision"]) is int and state["revision"] > 0 and type(state["updated"]) is int)
    require(not SECRET.search(json.dumps(state)), "sensitive metadata rejected")
    for field in ("cursors", "findings", "inventory", "archived"):
        require(isinstance(state[field], dict))
    for field in (*LISTS, "observations"):
        strings(state[field])
    safe(state["brief"])
    require(isinstance(state["reviews"], list))
    for review in state["reviews"]:
        require(isinstance(review, dict) and "patches" not in review and type(review["partial"]) is bool)
        safe(review["summary"])
        strings(review["reviewed"])
    for cursor in state["cursors"].values():
        require(isinstance(cursor, dict) and isinstance(cursor["marks"], dict))
        require(cursor["head"] is None or re.fullmatch("[a-f0-9]{40}|[a-f0-9]{64}", cursor["head"]))
    for finding in state["findings"].values():
        require(finding["status"] in STATUSES and safe(finding["text"]))
    require(prefs(state["preferences"]).keys() == DEFAULTS.keys())
    return state


def read(path: Path) -> Json:
    check_private(path)
    require(path.is_file())
    with path.open("rb") as stream:
        raw = stream.read(MAX_STATE + 1)
    require(len(raw) <= MAX_STATE, "state too large")
    return json.loads(raw)


def load(path: Path) -> Json | None:
    check_private(path)
    return validate(read(path), path.stem) if path.exists() else None


def save(path: Path, data: Json) -> None:
    check_private(path)
    raw = json.dumps(data, ensure_ascii=True).encode()
    require(len(raw) <= MAX_STATE, "state too large")
    fd, tmp = tempfile.mkstemp(dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp, path)
    finally:
        Path(tmp).unlink(missing_ok=True)


@contextmanager
def lock(path: Path) -> Iterator[None]:
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    check_private(path.parent)
    directory = path.with_suffix(".lock")
    directory.mkdir(mode=0o700)
    try:
        yield
    finally:
        directory.rmdir()


def initial(ident: str, data: Json, defaults: Path | None) -> Json:
    require(data.keys() <= {"brief", "preferences", *LISTS})
    settings = DEFAULTS.copy()
    if defaults and defaults.exists():
        settings.update(prefs(read(defaults)))
    settings.update(prefs(data.get("preferences", {})))
    return dict(
        schema_version=1, id=ident, revision=0, preferences=settings, brief=safe(data["brief"]),
        inventory={}, cursors={}, findings={}, reviews=[], observations=[], archived={},
        **{field: strings(data.get(field, [])) for field in LISTS},
    )


def refresh(state: Json, current: Json, now: int) -> None:
    previous = state["inventory"].get("branches", {})
    known = previous.keys() | {ref for ref in state["cursors"] if ref.startswith("refs/")}
    for ref in known - current["branches"].keys():
        state["archived"][ref] = dict(
            **previous.get(ref, {}), cursor=state["cursors"].pop(ref, None), at=now,
        )
    for ref, branch in current["branches"].items():
        branch.update(observed_at=now, previous_head=previous.get(ref, {}).get("head_oid"))
    state["inventory"] = current


def compact(state: Json, now: int) -> None:
    keep = state["preferences"]["retention"]
    state["reviews"] = state["reviews"][-keep:]
    findings = state["findings"]
    closed = sorted((k for k in findings if findings[k]["status"] == "resolved"),
                    key=lambda k: findings[k]["at"])
    for ref in closed[:-keep]:
        del findings[ref]
    state.update(updated=now, revision=state["revision"] + 1)


def summary(state: Json) -> Json:
    result = {k: v for k, v in state.items() if k not in ("reviews", "archived", "cursors", "findings")}
    result["last_reviews"] = state["reviews"][-2:]
    result["cursors"] = {k: {i: v[i] for i in v if i != "marks"} for k, v in state["cursors"].items()}
    result["findings"] = [v for v in state["findings"].values() if v["status"] != "resolved"]
    return result
