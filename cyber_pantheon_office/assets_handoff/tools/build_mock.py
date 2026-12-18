#!/usr/bin/env python3
"""Build preview/mock.html: a self-contained Office Simulation mock using the real assets.

Owner: web-art-director.  Inputs:
  preview/snapshot.sample.json        real `refresh_office_state` structuredContent (collector.py, local_sqlite)
  vfx/vfx.inline.css + vfx/vfx.css    this package (web-art-director)
  characters/characters.json + strips thumb-artist
  furniture/<theme>/..., manifest.json["tiles_furniture"]   game-art-director

Everything is inlined as data URIs, so the HTML opens from disk and mirrors the
single-file MCP App bundle constraint (dist/app.html).

    python3 tools/build_mock.py            # -> preview/mock.html
"""
from __future__ import annotations

import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PREV = ROOT / "preview"


def uri(p: Path) -> str:
    return "data:image/png;base64," + base64.b64encode(p.read_bytes()).decode()


def main() -> None:
    manifest = json.loads((ROOT / "manifest.json").read_text())
    tf = manifest["tiles_furniture"]
    themes = tf["themes"]
    assets = {}
    for t in themes:
        f = ROOT / "furniture" / t
        assets[t] = {
            "room_base": uri(f / "room" / "room_base.png"),
            "layers": {k: uri(f / "room" / f"layer_{k}.png") for k in tf["room"]["decoration_layers"]},
            "chair": uri(f / "chair_back.png"),
            "desk": uri(f / "desk.png"),
            "monitors": uri(f / "monitors_strip.png"),
            "neon": uri(f / "neon_sign_strip.png"),
        }
    chars_meta = json.loads((ROOT / "characters" / "characters.json").read_text())
    chars = {k: uri(ROOT / v["file"]) for k, v in chars_meta["sprites"].items()}
    layout = {
        "size": tf["room"]["size_px"],
        "seat_grid": tf["room"]["seat_grid"],
        "neon": tf["room"]["layout_px"]["neon_sign"],
        "cell_offset": tf["workstation"]["character_cell_offset"],
        "accents": {t: tf["palettes"][t]["glow"] for t in themes},
        "letterbox": {t: tf["palettes"][t]["outline"] for t in themes},
    }
    snap = json.loads((PREV / "snapshot.sample.json").read_text())
    vfx_css = (ROOT / "vfx" / "vfx.inline.css").read_text() + "\n" + (ROOT / "vfx" / "vfx.css").read_text()
    tpl = (ROOT / "tools" / "mock_template.html").read_text()
    html = (tpl.replace("/*__VFX_CSS__*/", vfx_css)
               .replace("/*__SNAPSHOT__*/null", json.dumps(snap, ensure_ascii=False))
               .replace("/*__ASSETS__*/null", json.dumps(assets))
               .replace("/*__LAYOUT__*/null", json.dumps(layout))
               .replace("/*__CHARS__*/null", json.dumps(chars)))
    (PREV / "mock.html").write_text(html, encoding="utf-8")
    print(f"preview/mock.html written ({len(html) // 1024} KB); themes={themes}; chars={sorted(chars)}")


if __name__ == "__main__":
    main()
