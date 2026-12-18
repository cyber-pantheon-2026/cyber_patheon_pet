"""MCP App server for Cyber Pantheon Office (Side Pane + Full-Page Sidebar)."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from mcp.server.mcpserver import MCPServer
from mcp.types import CallToolResult, TextContent

from office_plugin.collector import collect_office_snapshot

APP_URI = "ui://cyber-pantheon-office/app.html"
STATE_URI = "ui://cyber-pantheon-office/state.json"

PANE_META: dict[str, Any] = {
    "ui": {"resourceUri": APP_URI},
    "com.google.antigravity/ui": {
        "entrypoints": [
            {
                "type": "aux_pane",
                "title": "Cyber Pantheon Office",
                "hideFloatingComposer": True,
            },
            {
                "type": "global",
                "title": "Cyber Pantheon Office",
            },
        ]
    },
}

APP_ONLY_META: dict[str, Any] = {
    "ui": {"visibility": ["app"]},
}

mcp = MCPServer("Cyber Pantheon Office")


def _resolve_app_html_path() -> Path:
    env_path = os.environ.get("OFFICE_APP_HTML")
    if env_path:
        p = Path(env_path)
        if p.is_file():
            return p
    # Relative to program/office_plugin/server/src/office_plugin/server.py
    repo_dist = Path(__file__).resolve().parents[3] / "dist" / "app.html"
    if repo_dist.is_file():
        return repo_dist
    raise FileNotFoundError(
        f"Office UI bundle not found (checked OFFICE_APP_HTML and {repo_dist}). "
        "Run build in program/office_plugin/ui/ first."
    )


def _format_summary_text(snapshot: dict[str, Any]) -> str:
    conn = snapshot.get("connection") or {}
    kpis = snapshot.get("kpis") or {}
    if not conn.get("connected"):
        return (
            f"Cyber Pantheon Office (offline — cannot reach {conn.get('lsAddress')}: "
            f"{conn.get('error')})"
        )
    lines = [
        (
            f"Cyber Pantheon Office — "
            f"{kpis.get('runningDepartments', 0)}/{kpis.get('totalDepartments', 0)} departments running | "
            f"{kpis.get('activeSubagents', 0)} active / {kpis.get('totalSubagents', 0)} total subagents"
        )
    ]
    for dept in snapshot.get("departments") or []:
        lines.append(
            f"- {dept['name']} ({dept['zhName']}): {dept['runState']} "
            f"[subagents: {dept['activeSubagents']} active / {dept['totalSubagents']} total]"
        )
    return "\n".join(lines)


@mcp.resource(
    APP_URI,
    name="Cyber Pantheon Office UI",
    description="Interactive virtual office floorplan and analytics dashboard for Cyber Pantheon departments.",
    mime_type="text/html;profile=mcp-app",
    meta={"ui": {"prefersBorder": False}},
)
def office_app_html() -> str:
    return _resolve_app_html_path().read_text(encoding="utf-8")


@mcp.resource(
    STATE_URI,
    name="Cyber Pantheon Office Live State",
    description="Zero-token JSON snapshot fallback for Cyber Pantheon Office live telemetry.",
    mime_type="application/json",
)
def office_state_json() -> str:
    return json.dumps(collect_office_snapshot(), separators=(",", ":"))


@mcp.tool(
    name="open_office",
    title="Cyber Pantheon Office",
    description=(
        "Open the Cyber Pantheon Office dashboard showing all 8 departments "
        "(Orchestrator, Video Dev, Web Dev, Game Dev, Game Artist, Tech Support, Chat Handler, Plugin Dev), "
        "live run states, active/total subagent counts, and activity analytics."
    ),
    meta=PANE_META,
)
def open_office(project_id: str | None = None) -> CallToolResult:
    snapshot = collect_office_snapshot(project_id=project_id)
    return CallToolResult(
        content=[TextContent(type="text", text=_format_summary_text(snapshot))],
        structured_content=snapshot,
    )


@mcp.tool(
    name="refresh_office_state",
    title="Refresh Office Telemetry",
    description="App-only live refresh endpoint for Cyber Pantheon Office (zero AI token burn).",
    meta=APP_ONLY_META,
)
def refresh_office_state(project_id: str | None = None) -> CallToolResult:
    snapshot = collect_office_snapshot(project_id=project_id)
    return CallToolResult(
        content=[
            TextContent(
                type="text",
                text=json.dumps(snapshot, separators=(",", ":")),
            )
        ],
        structured_content=snapshot,
    )


def main() -> None:
    mcp.run(transport="stdio")


if __name__ == "__main__":
    main()
