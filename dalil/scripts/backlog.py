"""Shared backlog for local, explicitly selected projects. JSON in / JSON out."""
import argparse
import hashlib
import json
import os
import re
import secrets
import stat
import sys
from graphlib import CycleError, TopologicalSorter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from dalil_core.common import SECRET

LIMIT = 512 * 1024
PROJECT = "project.json"
BACKLOG = "backlog.json"
IDENTIFIER = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,39}")


def check(ok, message="Format du backlog invalide."):
    if not ok:
        raise ValueError(message)


def text(value, limit=1000):
    check(isinstance(value, str) and 0 < len(value.strip()) <= limit and
          not SECRET.search(value) and all(c.isprintable() or c in "\n\t" for c in value),
          "Texte vide, trop long ou potentiellement sensible.")
    return value.strip()


def strings(values, count, size):
    check(isinstance(values, list) and len(values) <= count)
    result = [text(x, size) for x in values]
    check(len(set(result)) == len(result), "Valeur en double.")
    return result


def validate(project, tickets):
    check(isinstance(project, dict) and project.get("schemaVersion") == 1 and
          set(project) == {"schemaVersion", "name", "description", "stack", "learningGoals"})
    text(project["name"], 100)
    text(project["description"], 2000)
    for field in ("stack", "learningGoals"):
        strings(project[field], 20, 160)
    check(isinstance(tickets, list) and 1 <= len(tickets) <= 200, "Prévois 1 à 200 tickets.")
    by_id = {}
    active = None
    for t in tickets:
        check(isinstance(t, dict) and set(t) == {"id", "title", "task", "criteria", "dependsOn", "status"})
        key = text(t["id"], 40)
        check(key == t["id"] and IDENTIFIER.fullmatch(key) and key not in by_id, "Identifiant invalide ou dupliqué.")
        text(t["title"], 160)
        text(t["task"], 2000)
        check(strings(t["criteria"], 12, 500), "Ajoute au moins un critère par ticket.")
        strings(t["dependsOn"], 30, 40)
        check(t["status"] in ("todo", "in_progress", "paused", "done"))
        if t["status"] == "in_progress":
            check(active is None, "Un seul ticket peut être en cours.")
            active = key
        by_id[key] = t
    graph = {k: t["dependsOn"] for k, t in by_id.items()}
    for deps in graph.values():
        check(set(deps) <= by_id.keys(), "Dépendance inconnue.")
    try:
        tuple(TopologicalSorter(graph).static_order())
    except CycleError as exc:
        raise ValueError("Dépendance circulaire entre tickets.") from exc
    blocked = {k: [d for d in deps if by_id[d]["status"] != "done"] for k, deps in graph.items()}
    for k, deps in blocked.items():
        check(not deps or by_id[k]["status"] not in ("in_progress", "done"),
              "Prérequis incomplets pour un ticket actif ou terminé.")
    return active, blocked


def encode(obj):
    raw = (json.dumps(obj, ensure_ascii=False, indent=2) + "\n").encode()
    check(len(raw) <= LIMIT, "Backlog trop volumineux.")
    return raw


def describe(project, tickets):
    active, blocked = validate(project, tickets) if project is not None else (None, {})
    revision = hashlib.sha256(encode([project, tickets])).hexdigest() if project else "empty"
    return dict(project=project, tickets=tickets, active=active, blocked=blocked, revision=revision)


def transition(board, action, payload):
    check(payload.get("revision") == board["revision"], "Backlog modifié. Actualise le projet.")
    project, tickets = board["project"], [dict(t) for t in board["tickets"]]
    if action == "propose":
        incoming = payload["tickets"]
        check(isinstance(incoming, list) and 1 <= len(incoming) <= 12, "Propose 1 à 12 tickets.")
        if not project:
            project = dict(payload["project"], schemaVersion=1)
        for t in incoming:
            check(isinstance(t, dict) and "status" not in t)
            tickets.append(dict(t, status="todo"))
        describe(project, tickets)
        if payload.get("start"):
            check(not board["active"] and payload["start"] in [t["id"] for t in incoming])
            next(t for t in tickets if t["id"] == payload["start"])["status"] = "in_progress"
    else:
        ticket = next((t for t in tickets if t["id"] == payload["id"]), None)
        check(ticket is not None, "Ticket introuvable.")
        if action == "start":
            check(ticket["status"] in ("paused", "todo"), "Ticket déjà démarré ou terminé.")
            check(not board["blocked"][ticket["id"]], "Termine les tickets prérequis.")
            for t in tickets:
                if t["status"] == "in_progress":
                    check(payload.get("pause") == t["id"], "Confirme la mise en pause du ticket actif.")
                    t["status"] = "paused"
            ticket["status"] = "in_progress"
        elif action == "reopen":
            check(ticket["status"] == "done", "Ce ticket n’est pas terminé.")
            ticket["status"] = "paused"
        else:
            check(ticket["status"] == "in_progress", "Ce ticket n’est pas actif.")
            if action == "finish":
                check(payload.get("checks") == ["ok"] * len(ticket["criteria"])
                      and payload.get("blocking") is False and payload.get("partial") is False,
                      "Une revue complète doit confirmer tous les critères et les corrections importantes.")
                ticket["status"] = "done"
            else:
                check(action == "pause")
                ticket["status"] = "paused"
    return describe(project, tickets)


def read_json(folder, name):
    try:
        info = os.stat(name, dir_fd=folder, follow_symlinks=False)
    except FileNotFoundError:
        return None
    check(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size <= LIMIT,
          "Fichier de planification non pris en charge.")
    handle = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=folder)
    with os.fdopen(handle, "rb") as stream:
        opened = os.fstat(handle)
        check(os.path.samestat(info, opened) and stat.S_ISREG(opened.st_mode) and opened.st_nlink == 1,
              "Fichier de planification remplacé pendant la lecture.")
        raw = stream.read(LIMIT + 1)
    check(len(raw) <= LIMIT)
    parsed = json.loads(raw)
    check(isinstance(parsed, dict))
    return parsed


def load(folder):
    project, plan = read_json(folder, PROJECT), read_json(folder, BACKLOG)
    if project is None and plan is None:
        return describe(None, [])
    check(project is not None and plan and plan.get("schemaVersion") == 1 and
          set(plan) == {"schemaVersion", "tickets"}, "Les deux fichiers .dalil doivent être valides.")
    return describe(project, plan["tickets"])


def write_json(folder, name, data):
    tmp = ".tmp-" + secrets.token_hex(10)
    fd = os.open(tmp, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600, dir_fd=folder)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(encode(data))
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp, name, src_dir_fd=folder, dst_dir_fd=folder)
    finally:
        try:
            os.unlink(tmp, dir_fd=folder)
        except FileNotFoundError:
            pass


def execute(repo, action, payload, confirm):
    check(repo.is_absolute() and repo.is_dir() and not repo.is_symlink())
    path = repo / ".dalil"
    write = action not in ("show", "validate")
    check(not write or confirm, "Confirmation nécessaire.")
    supported = ({os.open, os.stat, os.unlink, os.rename} <= os.supports_dir_fd
                 and os.stat in os.supports_follow_symlinks
                 and all(hasattr(os, flag) for flag in ("O_DIRECTORY", "O_NOFOLLOW", "O_NONBLOCK")))
    try:
        info = path.lstat()
    except FileNotFoundError:
        info = None
    if not supported:
        check(action == "show", "Planification partagée disponible sous macOS et Linux.")
        return dict(describe(None, []), revision="unsupported", standalone=(
            "Planification partagée indisponible sur ce système."
            + (" Le dossier .dalil existant ne peut pas être vérifié." if info else "")))
    if info is None:
        empty = describe(None, [])
        if action == "show":
            return empty
        candidate = transition(empty, "propose" if action == "validate" else action, payload)
        if not write:
            return candidate
        path.mkdir(mode=0o700)
    folder = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        if info is not None:
            check(os.path.samestat(info, os.fstat(folder)), "Dossier .dalil remplacé.")
        if not write:
            board = load(folder)
            return board if action == "show" else transition(board, "propose", payload)
        try:
            lock = os.open(".lock", os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600, dir_fd=folder)
        except FileExistsError as exc:
            raise ValueError("Backlog verrouillé. Réessaie après l’écriture en cours.") from exc
        try:
            board = load(folder)
            result = transition(board, action, payload)
            if not board["project"]:
                write_json(folder, PROJECT, result["project"])
            try:
                write_json(folder, BACKLOG, dict(schemaVersion=1, tickets=result["tickets"]))
            except Exception:
                if not board["project"]:
                    os.unlink(PROJECT, dir_fd=folder)
                raise
            return result
        finally:
            os.close(lock)
            os.unlink(".lock", dir_fd=folder)
    finally:
        os.close(folder)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["show", "validate", "propose", "start", "pause", "finish", "reopen"])
    parser.add_argument("--repo", required=True, type=Path)
    parser.add_argument("--confirm", action="store_true")
    args = parser.parse_args()
    try:
        raw = sys.stdin.buffer.read(LIMIT + 1) if args.action != "show" else b"{}"
        check(len(raw) <= LIMIT)
        print(json.dumps(execute(args.repo, args.action, json.loads(raw), args.confirm)))
    except (OSError, ValueError, TypeError, KeyError, AttributeError, RecursionError) as error:
        print(json.dumps({"error": str(error) if type(error) is ValueError else
                          "Lecture ou écriture impossible. Vérifie les fichiers .dalil et leurs droits."}))
        sys.exit(2)
