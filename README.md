# Cyber Pantheon Plugins Monorepo

This repository is the unified source of truth for **Cyber Pantheon** plugins (Antigravity MCP App UI plugins, desktop pets, and future extensions).

## Repository Layout

Each plugin lives in its own top-level directory following the `root/<plugin_name>/` convention:

```text
cyber_pantheon_plugin/
├── cyber_pantheon_pet/       # Cyber Pantheon Desktop Pet & VS Code / Antigravity persona extension
├── cyber_pantheon_office/    # Cyber Pantheon Office — Pixel Office Simulation v2 (Antigravity MCP App UI)
└── README.md
```

### Adding a New Plugin

1. Create a dedicated directory `<plugin_name>/` at the repository root.
2. Keep each plugin self-contained with its own `plugin.json`, `install.sh`, `README.md`, tests, and build tooling.
3. Never commit `node_modules/`, `.venv/`, `__pycache__/`, auto-generated build caches, or secrets.

## Installed Plugins

### `cyber_pantheon_pet/`
Bilibili AI gijinka desktop pet & persona plugin. See [cyber_pantheon_pet/README.md](cyber_pantheon_pet/README.md).

### `cyber_pantheon_office/`
Pixel Office Simulation v2 MCP App plugin for monitoring Cyber Pantheon's 7 departments, live subagent seats, room themes/decor, and real local token telemetry. See [cyber_pantheon_office/README.md](cyber_pantheon_office/README.md).

```bash
bash cyber_pantheon_office/install.sh
```
