"""Read selected-project assistant messages from local Claude Code and Hermes stores."""
import json
import os
import re
import sqlite3
import sys
from pathlib import Path


def claude(repo, selected):
    home = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
    folder = home / "projects" / re.sub("[^a-zA-Z0-9]", "-", repo)
    if not folder.is_dir() or folder.is_symlink() or not home.is_absolute():
        return []
    choices = []
    for path in sorted(folder.glob("*.jsonl"), key=lambda p: p.lstat().st_mtime, reverse=True)[:50]:
        if selected and path.stem != selected:
            continue
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 32_000_000:
            continue
        replies = []
        with path.open(encoding="utf-8", errors="replace") as stream:
            for line in stream:
                try:
                    row = json.loads(line)
                except ValueError:
                    continue
                if not isinstance(row, dict) or row.get("cwd") != repo or row.get("isSidechain"):
                    continue
                if row.get("type") != "assistant":
                    continue
                body = row.get("message", {}).get("content", [])
                if isinstance(body, list):
                    body = "\n".join(c.get("text", "") for c in body if isinstance(c, dict) and c.get("type") == "text")
                if isinstance(body, str) and body.strip():
                    replies.append(body[:16000])
                    if not selected:
                        break
        if replies:
            if selected:
                return replies[-16:]
            choices.append(dict(id=path.stem, at=int(path.stat().st_mtime)))
    return choices


def hermes(repo, selected):
    path = Path(os.environ.get("HERMES_HOME") or Path.home() / ".hermes") / "state.db"
    if not path.is_absolute() or path.is_symlink() or not path.is_file():
        return []
    db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=1)
    try:
        db.execute("PRAGMA query_only=ON")
        db.execute("PRAGMA trusted_schema=OFF")
        cols = {r[1] for r in db.execute("PRAGMA table_info(sessions)")}
        fields = [k for k in ("cwd", "git_repo_root") if k in cols]
        if not fields:
            return []
        where = "(" + " OR ".join("s." + k + "=?" for k in fields) + ")"
        args = [repo] * len(fields)
        if selected:
            rows = db.execute("SELECT substr(m.content,1,16000) FROM messages m JOIN sessions s ON s.id=m.session_id "
                              "WHERE " + where + " AND s.id=? AND m.role='assistant' AND length(m.content)>0 "
                              "ORDER BY m.id DESC LIMIT 16", [*args, selected])
            return [r[0] for r in rows if isinstance(r[0], str)][::-1]
        rows = db.execute("SELECT s.id,s.started_at FROM sessions s WHERE " + where +
                          " ORDER BY s.started_at DESC LIMIT 50", args)
        return [dict(id=r[0], at=r[1]) for r in rows]
    finally:
        db.close()


if __name__ == "__main__":
    try:
        data = json.load(sys.stdin)
        print(json.dumps({"result": {"Claude": claude, "Hermes": hermes}[data["agent"]](
            data["repo"], data.get("selected"))}, ensure_ascii=False))
    except (OSError, sqlite3.Error, ValueError, KeyError, TypeError, AttributeError):
        print(json.dumps({"error": "Historique local incompatible ou inaccessible."}))
        sys.exit(2)
