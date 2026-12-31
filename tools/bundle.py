"""Build, verify and optionally exercise a deterministic single-skill ZIP."""
import argparse
import hashlib
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
VERSION = (ROOT / "VERSION").read_text("ascii").strip()
DIST = ROOT / "dist"


def sources() -> dict[str, bytes]:
    entries = subprocess.check_output(
        ["git", "ls-files", "-z", "--", "dalil", "LICENSE"], cwd=ROOT,
    ).decode().split("\0")[:-1]
    result = {}
    for entry in sorted(entries):
        path = ROOT / entry
        if not re.fullmatch(r"LICENSE|dalil/(SKILL\.md|agents/openai\.yaml|"
                            r"(references|assets)/[a-z0-9_/-]+\.(md|json)|scripts/[a-z_0-9/]+\.py)", entry):
            raise ValueError(f"Unexpected bundle file: {entry}")
        if path.resolve() != path or not path.is_file():
            raise ValueError("Bundle requires regular files")
        name = "dalil/LICENSE" if entry == "LICENSE" else entry
        result[name] = path.read_bytes()
    if not {"dalil/SKILL.md", "dalil/scripts/dalil.py", "dalil/LICENSE"} <= result.keys():
        raise ValueError("Incomplete bundle")
    return result


def build(archive: Path, files: dict[str, bytes]) -> None:
    with ZipFile(archive, "w") as bundle:
        for name, data in files.items():
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            bundle.writestr(entry, data)


def verify(archive: Path, files: dict[str, bytes]) -> str:
    with ZipFile(archive) as bundle:
        if bundle.namelist() != list(files) or bundle.testzip() is not None:
            raise ValueError("Invalid bundle contents")
        for entry in bundle.infolist():
            if entry.external_attr >> 16 != 0o100644 or bundle.read(entry) != files[entry.filename]:
                raise ValueError("Unexpected archive data or permissions")
    return hashlib.sha256(archive.read_bytes()).hexdigest() + "  " + archive.name + "\n"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", action="store_true")
    args = parser.parse_args()
    if not re.fullmatch(r"\d+\.\d+\.\d+(-beta\.[1-9]\d*)?", VERSION):
        raise ValueError("Invalid release version")
    DIST.mkdir(exist_ok=True)
    archive = DIST / f"dalil-v{VERSION}.zip"
    files = sources()
    build(archive, files)
    checksum = verify(archive, files)
    with tempfile.TemporaryDirectory() as tmp:
        other = Path(tmp) / archive.name
        build(other, files)
        if verify(other, files) != checksum:
            raise ValueError("Non-reproducible archive")
        if args.test:
            with ZipFile(archive) as bundle:
                bundle.extractall(tmp)
            subprocess.run(
                [sys.executable, "-B", "-m", "unittest", "discover", "-s", "tests", "-v"],
                env=dict(os.environ, BUNDLE=str(Path(tmp) / "dalil")), cwd=ROOT, check=True,
            )
    (DIST / "SHA256SUMS").write_bytes(checksum.encode("ascii"))
    print(checksum, end="")


if __name__ == "__main__":
    main()
