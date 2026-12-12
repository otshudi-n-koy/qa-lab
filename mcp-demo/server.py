#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Serveur MCP minimal — démonstration.

MCP = Model Context Protocol : un standard pour exposer des outils à un agent.
Transport stdio : chaque message JSON-RPC 2.0 sur une ligne.

Trois choses seulement à retenir :
  1. initialize      -> négociation de version et de capacités
  2. tools/list      -> l'agent découvre ce qu'il peut faire
  3. tools/call      -> l'agent exécute un outil avec des arguments

Le serveur ne sait rien de l'agent ; l'agent ne sait rien du serveur.
C'est ça qui rend un outil réutilisable par n'importe quel client.
"""
import json
import subprocess
import sys

VERSION = "2025-06-18"


def log(*a):
    print(*a, file=sys.stderr, flush=True)


TOOLS = [
    {
        "name": "run_playwright_test",
        "description": "Exécute un test Playwright d'un projet et renvoie le statut.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "project": {"type": "string", "description": "Nom du projet Playwright"},
                "grep": {"type": "string", "description": "Filtre sur le titre du test"},
            },
            "required": ["project"],
        },
    },
    {
        "name": "create_ticket",
        "description": "Crée un ticket de suivi pour un test instable.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "severity": {"type": "string", "enum": ["low", "medium", "high"]},
            },
            "required": ["title"],
        },
    },
]


def run_playwright_test(args):
    """Version démonstration : on simule l'exécution, sans dépendre du réseau."""
    project = args.get("project", "chromium")
    grep = args.get("grep")
    cmd = ["node", "node_modules/@playwright/test/cli.js", "test",
           f"--project={project}", "--reporter=line"]
    if grep:
        cmd += ["--grep", grep]
    return (f"Commande préparée : {' '.join(cmd)}\n"
            f"Projet={project} filtre={grep or 'aucun'}\n"
            f"(démo : exécution non lancée)")


def create_ticket(args):
    title = args.get("title", "sans titre")
    severity = args.get("severity", "medium")
    return f"Ticket créé — [{severity}] {title}"


HANDLERS = {"run_playwright_test": run_playwright_test, "create_ticket": create_ticket}


def reply(mid, result):
    print(json.dumps({"jsonrpc": "2.0", "id": mid, "result": result}), flush=True)


def error(mid, code, message):
    print(json.dumps({"jsonrpc": "2.0", "id": mid,
                      "error": {"code": code, "message": message}}), flush=True)


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            continue
        method = msg.get("method")
        mid = msg.get("id")

        if method == "initialize":
            reply(mid, {
                "protocolVersion": VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": {"name": "demo-playwright-mcp", "version": "0.1.0"},
            })
        elif method == "tools/list":
            reply(mid, {"tools": TOOLS})
        elif method == "tools/call":
            params = msg.get("params") or {}
            name = params.get("name")
            args = params.get("arguments") or {}
            handler = HANDLERS.get(name)
            if not handler:
                error(mid, -32602, f"outil inconnu : {name}")
                continue
            log(f"appel outil: {name} {args}")
            reply(mid, {"content": [{"type": "text", "text": handler(args)}]})
        elif mid is not None:
            error(mid, -32601, f"méthode non supportée : {method}")


if __name__ == "__main__":
    main()
