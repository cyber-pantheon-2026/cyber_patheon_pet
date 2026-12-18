#!/usr/bin/env bash
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_DIR="${1:-$HOME/.gemini/config/plugins/cyber-pantheon-office}"

echo "▶ Building UI single-file bundle..."
(cd "$SRC_DIR/ui" && npm install --no-audit --no-fund && npm run build)

echo "▶ Syncing Python MCP server environment..."
uv sync --project "$SRC_DIR/server"

echo "▶ Installing plugin bundle into $DEST_DIR..."
mkdir -p "$DEST_DIR/bin" "$DEST_DIR/assets" "$DEST_DIR/dist" "$DEST_DIR/server"
cp "$SRC_DIR/plugin.json" "$DEST_DIR/plugin.json"
cp "$SRC_DIR/mcp_config.json" "$DEST_DIR/mcp_config.json"
cp "$SRC_DIR/README.md" "$DEST_DIR/README.md"
cp "$SRC_DIR/assets/logo.svg" "$DEST_DIR/assets/logo.svg"
cp "$SRC_DIR/dist/app.html" "$DEST_DIR/dist/app.html"
cp "$SRC_DIR/bin/office-server" "$DEST_DIR/bin/office-server"
chmod +x "$DEST_DIR/bin/office-server"

# Copy server source & lockfile (exclude .venv and caches) and sync isolated venv in plugin dir
rm -rf "$DEST_DIR/server/src"
cp -R "$SRC_DIR/server/src" "$DEST_DIR/server/src"
cp "$SRC_DIR/server/pyproject.toml" "$DEST_DIR/server/pyproject.toml"
cp "$SRC_DIR/server/uv.lock" "$DEST_DIR/server/uv.lock"
uv sync --frozen --no-dev --project "$DEST_DIR/server"

echo "✅ Installed Cyber Pantheon Office to $DEST_DIR"
