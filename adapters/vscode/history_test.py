"""Offline transcript fixtures with unrelated projects and tool calls."""
import json
import os
import re
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from history import claude, hermes


class History(unittest.TestCase):
    def test_claude_scope(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, CLAUDE_CONFIG_DIR=tmp):
            repo = "/sample/code"
            folder = Path(tmp) / "projects" / re.sub("[^a-zA-Z0-9]", "-", repo)
            folder.mkdir(parents=True)
            data = [json.dumps({"cwd": cwd, "type": role, "message": {"content": [
                {"type": "text", "text": text}, {"type": "tool_use", "text": "skip"}]}})
                for cwd, role, text in [(repo, "assistant", "yes"), (repo, "user", "skip"),
                                        ("/sample/other", "assistant", "skip")]]
            (folder / "test.jsonl").write_text("\n".join(data))
            self.assertEqual(claude(repo, None)[0]["id"], "test")
            self.assertEqual(claude(repo, "test"), ["yes"])
            self.assertEqual(claude(repo, "../elsewhere"), [])

    def test_hermes_scope(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, HERMES_HOME=tmp):
            db = sqlite3.connect(Path(tmp) / "state.db")
            db.executescript("""
                CREATE TABLE sessions(id TEXT, cwd TEXT, started_at INTEGER);
                CREATE TABLE messages(id INTEGER, session_id TEXT, role TEXT, content TEXT);
                INSERT INTO sessions VALUES('a','/sample',0),('b','/other',1);
                INSERT INTO messages VALUES(0,'a','assistant','yes'),(1,'b','assistant','skip'),(2,'a','user','skip');
            """)
            db.close()
            self.assertEqual(hermes("/sample", None), [{"id": "a", "at": 0}])
            self.assertEqual(hermes("/sample", "a"), ["yes"])
            self.assertEqual(hermes("/sample", "b"), [])


if __name__ == "__main__":
    unittest.main()
