"""Check the staged VS Code runtime and create a checksum alongside its VSIX."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
src = root / "adapters/vscode"
pkg = json.loads((src / "package.json").read_text())
archive = root / "dist" / f"{pkg['name']}-{pkg['version']}.vsix"
required = {"extension.js", "review.schema.json", "chat.schema.json", "plan.schema.json",
            "executables.js", pkg["icon"], "LICENSE", "README.md"}
required.update(item for item in pkg["files"] if not item.endswith("/**"))
with ZipFile(archive) as bundle:
    if bundle.testzip() or len(set(bundle.namelist())) != len(bundle.namelist()):
        raise ValueError("Invalid archive")
    manifest = json.loads(bundle.read("extension/package.json"))
    for key in ("publisher", "name", "version", "main", "icon", "engines"):
        if manifest[key] != pkg[key]:
            raise ValueError(key)
    if manifest.get("preview") or b"Microsoft.VisualStudio.Code.PreRelease" in bundle.read("extension.vsixmanifest"):
        raise ValueError("Expected a regular release")
    for item in required:
        data = bundle.read("extension/" + item)
        if not data or (item != "README.md" and data != (src / item).read_bytes()):
            raise ValueError(item)
    core = root / "dalil"
    files = list((core / "scripts").rglob("*.py"))
    files.extend(core / "references" / f"{name}.md" for name in ("review", "mentoring", "backlog", "roadmap"))
    for path in files:
        if bundle.read("extension/core/" + path.relative_to(core).as_posix()) != path.read_bytes():
            raise ValueError(path.name)
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".vsix.sha256").write_text(f"{digest}  {archive.name}\n", encoding="ascii")
print(archive.name, digest)
