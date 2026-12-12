#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Client minimal : ce que fait un agent quand il se connecte à un serveur MCP."""
import json
import subprocess
import sys


class McpClient:
    def __init__(self, cmd):
        self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  text=True, bufsize=1)
        self.n = 0

    def call(self, method, params=None):
        self.n += 1
        msg = {"jsonrpc": "2.0", "id": self.n, "method": method}
        if params is not None:
            msg["params"] = params
        self.p.stdin.write(json.dumps(msg) + "\n")
        self.p.stdin.flush()
        return json.loads(self.p.stdout.readline())

    def close(self):
        self.p.terminate()


if __name__ == "__main__":
    c = McpClient([sys.executable, "server.py"])

    init = c.call("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                 "clientInfo": {"name": "demo", "version": "0"}})
    print("1. initialize ->", init["result"]["serverInfo"])

    tools = c.call("tools/list")
    print("2. tools/list ->", [t["name"] for t in tools["result"]["tools"]])

    res = c.call("tools/call", {"name": "create_ticket",
                                "arguments": {"title": "test instable sur le filtre",
                                              "severity": "high"}})
    print("3. tools/call ->", res["result"]["content"][0]["text"])

    res = c.call("tools/call", {"name": "run_playwright_test",
                                "arguments": {"project": "chromium", "grep": "filtre"}})
    print("4. tools/call ->", res["result"]["content"][0]["text"].splitlines()[0])

    c.close()
