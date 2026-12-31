"""Release-only tests. Never imported by the distributed skill."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from bundle import ROOT, VERSION, build, verify


class ArchiveTests(unittest.TestCase):
    def test_npm_package_matches_release_version(self):
        package = json.loads((ROOT / "package.json").read_bytes())
        self.assertEqual(package["version"], VERSION)

    def test_changed_bytes_and_extra_entries_fail(self):
        files = {"dalil/SKILL.md": b"expected"}
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / "fixture.zip"
            for altered in ({"dalil/SKILL.md": b"changed"}, {**files, "../outside": b"unexpected"}):
                with self.subTest(entries=list(altered)):
                    build(archive, altered)
                    with self.assertRaises(ValueError):
                        verify(archive, files)
