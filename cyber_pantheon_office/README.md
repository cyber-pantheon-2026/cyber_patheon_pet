# Cyber Pantheon Office (`cyber-pantheon-office`)

Antigravity MCP App UI plugin providing a live **Virtual Office Floorplan**, **Subagent / Worker Counters**, and **Department Analytics** in both the **Side Panel** (`aux_pane`) and **Full-Page Sidebar** (`global`) views.

## Features
- **Zero AI Token Burn Refresh**: Live polling (Off / 5s / 10s) and manual Refresh call the app-only `refresh_office_state` MCP tool, querying Antigravity's local `ConversationService` HTTP+JSON API directly.
- **Virtual Office Floorplan**: Dedicated rooms for `Orchestrator`, `Video Dev`, `Web Dev`, `Game Dev`, `Game Artist`, `Tech Support`, and `Chat Handler` (plus extra active workspace conversations), with animated working indicators, subagent desk avatars, and click-to-inspect drawer.
- **Data Visualizations**: KPI summary cards, Department Run-State donut chart, per-department Subagent distribution bar chart, and Recent Activity timeline.

## Build & Install
```bash
bash program/office_plugin/install.sh
```
This builds `dist/app.html` via `esbuild` + `@modelcontextprotocol/ext-apps`, syncs the Python `uv` MCP server, and installs the self-contained plugin into `~/.gemini/config/plugins/cyber-pantheon-office/`.
