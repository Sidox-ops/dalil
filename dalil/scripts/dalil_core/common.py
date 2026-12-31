"""Validation shared by the read-only observers and private storage."""
import hashlib
import json
import re
from typing import Any

Json = dict[str, Any]
SECRET = re.compile(
    r"(?i)(?:-----BEGIN [^\n]*PRIVATE KEY|"
    r"(?:password|passwd|secret|token|api[_-]?key|authorization)\s*[\"']?\s*[:=]|"
    r"(?:github_pat_|gh[pousr]_|sk-|AKIA)[\w-]{10,}|://[^/\s]+@|bearer\s+\S+)"
)


class InvalidInput(ValueError):
    """Only raise with fixed messages safe to display."""


def require(ok: object, message: str = "invalid input") -> None:
    if not ok:
        raise InvalidInput(message)


def key(value: object) -> str:
    return hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()


def sensitive(name: str) -> bool:
    return not name.isprintable() or bool(SECRET.search(name)) or bool(re.search(
        r"(?i)(^|/)(\.git|\.env[^/]*|\.ssh|\.npmrc|\.netrc|\.pypirc|id_(rsa|ed25519)|"
        r"[^/]*(credential|secret|private.key)[^/]*|[^/]+\.(pem|key|pfx|p12|keystore))($|/)",
        name.replace("\\", "/"),
    ))
