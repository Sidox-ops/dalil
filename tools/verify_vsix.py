"""Check the staged VS Code runtime and create a checksum alongside its VSIX."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
src = root / "adapters/vscode"
pkg = json.loads((src / "package.json").read_bytes())
archive = root / "dist" / f"{pkg['name']}-{pkg['version']}.vsix"
required = {"extension.js", "review.schema.json", "chat.schema.json", "plan.schema.json",
            "executables.js", "LICENSE", "README.md", "runtime.js"}
required.add(pkg["icon"])
required.update(item for item in pkg["files"] if not item.endswith("/**"))
with ZipFile(archive) as bundle:
    if bundle.testzip() or len(set(bundle.namelist())) != len(bundle.namelist()):
        raise ValueError("Invalid archive")
    manifest = json.loads(bundle.read("extension/package.json"))
    for key in ("publisher", "name", "version", "main", "icon", "engines"):
        if manifest.get(key) != pkg.get(key):
            raise ValueError(key)
    if manifest.get("preview") or (
        b"Microsoft.VisualStudio.Code.PreRelease" in bundle.read("extension.vsixmanifest")
    ):
        raise ValueError("Expected a regular release")
    renamed = {"LICENSE": "LICENSE.txt", "README.md": "readme.md"}
    expected = {"extension.vsixmanifest", "[Content_Types].xml", "extension/package.json"}
    for item in required:
        entry = "extension/" + renamed.get(item, item)
        expected.add(entry)
        data = bundle.read(entry)
        if not data or (item != "README.md" and data != (src / item).read_bytes()):
            raise ValueError(item)
    core = root / "dalil"
    files = list((core / "scripts").rglob("*.py"))
    files.extend(core / "references" / f"{name}.md" for name in ("review", "mentoring", "backlog", "roadmap"))
    for path in files:
        entry = "extension/core/" + path.relative_to(core).as_posix()
        expected.add(entry)
        if path.is_symlink() or bundle.read(entry) != path.read_bytes():
            raise ValueError(path.name)
    if set(bundle.namelist()) != expected:
        raise ValueError("Unexpected VSIX contents")
    for item in ("backlog.py", "dalil.py", "dalil_core/common.py", "dalil_core/git.py",
                 "dalil_core/state.py", "dalil_core/observe.py"):
        if not bundle.read("extension/core/scripts/" + item):
            raise ValueError(item)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".vsix.sha256").write_text(f"{digest}  {archive.name}\n", encoding="ascii", newline="\n")
print(archive.name, digest)
