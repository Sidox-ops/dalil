"""Offline release checks. Run only on a trusted Dalil source checkout."""
import json
import re
import subprocess
from graphlib import TopologicalSorter
from pathlib import Path
from urllib.parse import urlparse

import yaml
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "dalil"


def check(ok: object, message: str) -> None:
    if not ok:
        raise ValueError(message)


def resource(name: str) -> str:
    file = SKILL / name
    check(file.resolve().is_relative_to(SKILL) and file.is_file(), f"Missing resource {name}")
    return file.read_text("utf8")


def manifest() -> None:
    start, header, body = resource("SKILL.md").split("---\n", 2)
    fields = yaml.safe_load(header)
    check(start == "" and body.strip() and len(body.splitlines()) < 500, "Invalid manifest body")
    check(fields.keys() == {"name", "description", "license", "metadata"}, "Check frontmatter")
    check(fields["name"] == SKILL.name and fields["license"] == "MIT", "Check name and license")
    version = (ROOT / "VERSION").read_text("ascii").strip()
    check(fields["metadata"] == {"version": version}, "Version mismatch")
    description = fields["description"]
    check(isinstance(description, str) and 0 < len(description.strip()) <= 1024
          and not re.search("[<>]", description), "Invalid skill description")
    for path in re.findall(r"(?:references|scripts|assets)/[\w./-]+\.(?:py|md|json)", body):
        resource(path)
    ui = yaml.safe_load(resource("agents/openai.yaml"))["interface"]
    check("$dalil" in ui["default_prompt"] and 25 <= len(ui["short_description"]) <= 64, "Codex metadata")


def catalogue() -> None:
    schemas = {}
    for file in (SKILL / "assets/schemas").glob("*.json"):
        schema = json.loads(file.read_bytes())
        Draft202012Validator.check_schema(schema)
        schemas[file.stem] = schema
    check(set(schemas) == {"catalogue", "report", "state", "event"}, "Missing schema")
    check(schemas["state"]["properties"]["reviews"]["items"] == {
        k: v for k, v in schemas["event"].items() if k != "$schema"
    }, "Review schema drift")
    cards = json.loads(resource("references/knowledge-index.json"))
    Draft202012Validator(schemas["catalogue"]).validate(cards)
    graph = {card["id"]: card["requires"] for card in cards}
    check(len(cards) == len(graph) > 0, "Empty or duplicate catalogue")
    paths = set()
    for card in cards:
        name, path = card["id"], card["path"]
        check(re.fullmatch("[a-z][a-z0-9-]*", name), "Invalid card identifier")
        check(set(graph[name]) <= graph.keys(), f"Unknown prerequisite for {name}")
        kind = "stacks" if "example" in card else "engineering"
        check(path == f"references/{kind}/{name}.md", f"Invalid path for {name}")
        text = resource(path)
        check(text.startswith("# " + card["title"] + "\n"), f"Title mismatch in {path}")
        check(card["resources"] and all(urlparse(url).scheme == "https" and url in text
                                        for url in card["resources"]), f"Invalid reading list for {name}")
        paths.add(path)
        if "example" in card:
            check(card["example"] == f"assets/examples/{name}.md" and resource(card["example"]).strip(),
                  f"Missing example for {name}")
            paths.add(card["example"])
    tuple(TopologicalSorter(graph).static_order())
    actual = {p.relative_to(SKILL).as_posix() for folder in
              ("references/engineering", "references/stacks", "assets/examples")
              for p in (SKILL / folder).rglob("*.md")}
    check(paths == actual, "Unindexed card or example")


def hygiene() -> None:
    names = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")[:-1]
    suspicious = re.compile(
        r"(?:gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{18,}|AKIA[A-Z0-9]{16}|"
        r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|"
        r"(?:/Users/|/home/|[A-Za-z]:\\Users\\)[\w.-]+/|"
        r"[\w.+-]+@(?!example\.(?:org|com)\b)[\w.-]+\.[a-zA-Z]{2,}\b"
    )
    for name in names:
        path = ROOT / name
        check(not path.is_symlink() and path.is_file(), f"Unexpected path {name}")
        if path.suffix == ".png":
            data = path.read_bytes()
            check(data.startswith(b"\x89PNG\r\n\x1a\n"), f"Invalid PNG signature in {name}")
            # Keep scanning readable metadata without treating compressed pixels as UTF-8.
            text = data.decode("utf8", errors="replace")
        else:
            text = path.read_text("utf8")
        check(not suspicious.search(text), f"Review possible sensitive data in {name}")
        if path.suffix in (".yaml", ".yml"):
            check(isinstance(yaml.safe_load(text), dict), f"Invalid YAML in {name}")
        if path.suffix == ".md":
            for link in re.findall(r"\[[^\]]*\]\(([^)]+)\)", text):
                if link.startswith("https://"):
                    continue
                target = (path.parent / link.split("#")[0]).resolve()
                check(target.is_relative_to(ROOT) and target.exists(), f"Broken link in {name}: {link}")


if __name__ == "__main__":
    manifest()
    catalogue()
    hygiene()
    print("Manifest, catalogue, schemas, local links and tracked file checks passed.")
