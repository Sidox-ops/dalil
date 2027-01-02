import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import importlib.util

SCRIPT = Path(os.environ.get("BUNDLE", Path(__file__).resolve().parents[1] / "dalil")) / "scripts/backlog.py"


def ticket(key, deps=None):
    return dict(id=key, title="Calculate", task="Calculate the result", criteria=["100 returns 5"],
                dependsOn=deps or [])


class Capabilities(unittest.TestCase):
    def test_missing_directory_descriptors_never_write(self):
        spec = importlib.util.spec_from_file_location("backlog", SCRIPT)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with tempfile.TemporaryDirectory() as tmp, patch.object(os, "supports_dir_fd", set()):
            repo = Path(tmp)
            self.assertTrue(module.execute(repo, "show", {}, False)["standalone"])
            for action in ("propose", "validate", "start", "finish", "reopen", "pause"):
                with self.assertRaisesRegex(ValueError, "Planification"):
                    module.execute(repo, action, {}, True)
            self.assertFalse((repo / ".dalil").exists())


@unittest.skipUnless(os.open in os.supports_dir_fd and hasattr(os, 'O_NOFOLLOW'), 'POSIX adapter')
class Backlog(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.project = dict(name="Test", description="Learn", stack=["Rust"], learningGoals=[])
        self.rev = "empty"

    def run_cli(self, action, ok=True, confirm=True, **kwargs):
        result = subprocess.run([sys.executable, "-I", "-B", str(SCRIPT), action, "--repo", str(self.root),
                                 *(["--confirm"] if confirm else [])],
                                input=json.dumps(dict(revision=self.rev, **kwargs)), capture_output=True, text=True)
        self.assertEqual(result.returncode, 0 if ok else 2, result.stderr + result.stdout)
        value = json.loads(result.stdout)
        if ok and action != "validate":
            self.rev = value["revision"]
        return value

    def test_graph(self):
        self.assertEqual(self.run_cli("show")["revision"], "empty")
        plan = dict(project=self.project, tickets=[ticket("A"), ticket("B", ["A"]), ticket("C")], start="A")
        self.run_cli("validate", **plan)
        self.run_cli("propose", False, False, **plan)
        self.assertFalse((self.root / ".dalil").exists())
        self.assertEqual(self.run_cli("propose", **plan)["blocked"]["B"], ["A"])
        self.run_cli("start", False, id="B", pause="A")
        self.run_cli("start", False, id="C")
        self.run_cli("start", id="C", pause="A")
        self.run_cli("pause", id="C")
        self.run_cli("start", id="A")
        self.run_cli("finish", False, id="A", partial=True, blocking=False, checks=["ok"])
        self.run_cli("finish", False, id="A", partial=False, blocking=True, checks=["ok"])
        self.run_cli("finish", False, id="A", partial=False, blocking=False, checks=["unknown"])
        rev = self.rev
        self.run_cli("finish", id="A", partial=False, blocking=False, checks=["ok"])
        current = self.rev
        self.rev = rev
        self.run_cli("start", False, id="B")
        self.rev = current
        self.assertEqual(self.run_cli("start", id="B")["active"], "B")
        self.run_cli("reopen", False, id="A")
        self.assertEqual(self.run_cli("propose", tickets=[ticket("D", ["B"])])["active"], "B")

    def test_bad_data(self):
        for tickets in [[ticket("A"), ticket("A")], [ticket("A", ["B"])],
                        [ticket("A", ["B"]), ticket("B", ["A"])], [ticket("A", ["A"])]]:
            self.run_cli("propose", False, project=self.project, tickets=tickets)
        folder = self.root / ".dalil"
        folder.symlink_to(self.root)
        self.run_cli("propose", False, project=self.project, tickets=[ticket("A")])
        self.assertFalse((self.root / "project.json").exists())
        folder.unlink()
        folder.mkdir()
        (folder / "project.json").write_text("bad")
        self.run_cli("show", False)
        self.assertEqual((folder / "project.json").read_text(), "bad")
