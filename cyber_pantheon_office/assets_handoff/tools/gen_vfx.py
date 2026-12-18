#!/usr/bin/env python3
"""Deterministic pixel-art VFX generator for the Cyber Pantheon Office plugin.

Owner: web-art-director. Writes to ../vfx/ (1x + @4x nearest-neighbour previews),
plus vfx.inline.css (base64 data-URI custom properties) and vfx.json (frame metadata).

Contract: 16px base unit, hard pixels (no AA), dark plum outline (never pure black),
light from top-left, <= 32 colours per theme.

    python3 tools/gen_vfx.py
"""
from __future__ import annotations

import base64
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "vfx"
OUT.mkdir(parents=True, exist_ok=True)

# ── Shared palette (plum outline family, warm cream paper) ─────────────────
OUTLINE = (43, 29, 46, 255)      # #2b1d2e dark plum
CREAM = (255, 244, 224, 255)     # bubble fill
CREAM_SH = (226, 203, 168, 255)  # bubble shade (bottom/right, light from top-left)
CREAM_HI = (255, 252, 244, 255)  # bubble highlight (top-left)
INK = (58, 38, 60, 255)          # label text
GREEN = (63, 191, 111, 255)
GREEN_DK = (34, 122, 74, 255)
AMBER = (245, 166, 35, 255)
AMBER_DK = (176, 106, 18, 255)
SLATE = (124, 134, 160, 255)
SLATE_DK = (78, 86, 112, 255)
WHITE = (255, 255, 255, 255)
STEAM = (196, 204, 222, 255)
T = (0, 0, 0, 0)

THEMES = {
    # accent_hi, accent, accent_dk : used for sparkles / glow / motes
    "cozy_wood":     {"hi": (255, 236, 170, 255), "mid": (255, 196, 92, 255),  "dk": (214, 128, 46, 255)},
    "cyber_violet":  {"hi": (236, 222, 255, 255), "mid": (178, 140, 255, 255), "dk": (112, 72, 214, 255)},
    "midnight_neon": {"hi": (214, 255, 255, 255), "mid": (88, 236, 255, 255),  "dk": (255, 79, 216, 255)},
}

BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

meta: dict = {"owner": "web-art-director", "unit": 16, "files": {}}


def save(img: Image.Image, name: str, frames: int, fw: int, fh: int, fps: int, loop: bool = True, extra: dict | None = None) -> None:
    img.save(OUT / f"{name}.png")
    img.resize((img.width * 4, img.height * 4), Image.NEAREST).save(OUT / f"{name}@4x.png")
    meta["files"][name] = {"file": f"vfx/{name}.png", "preview": f"vfx/{name}@4x.png", "frameW": fw, "frameH": fh,
                           "frames": frames, "fps": fps, "loop": loop, **(extra or {})}


def px(img, x, y, c):
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), c)


# ── 3x5 pixel font (caps only, the letters we need) ───────────────────────
FONT = {
    "W": ["10001", "10001", "10101", "10101", "01010"], "O": ["111", "101", "101", "101", "111"],
    "R": ["110", "101", "110", "101", "101"], "K": ["101", "101", "110", "101", "101"],
    "I": ["111", "010", "010", "010", "111"], "N": ["1001", "1101", "1011", "1001", "1001"],
    "G": ["011", "100", "101", "101", "011"], "D": ["110", "101", "101", "101", "110"],
    "L": ["100", "100", "100", "100", "111"], "E": ["111", "100", "110", "100", "111"],
    "T": ["111", "010", "010", "010", "010"], "H": ["101", "101", "111", "101", "101"],
}


def text_w(s: str) -> int:
    return sum(len(FONT[ch][0]) + 1 for ch in s) - 1


def draw_text(img, x, y, s, c):
    cx = x
    for ch in s:
        for r, row in enumerate(FONT[ch]):
            for k, bit in enumerate(row):
                if bit == "1":
                    px(img, cx + k, y + r, c)
        cx += len(FONT[ch][0]) + 1


# ── Icons (7x7) ───────────────────────────────────────────────────────────
GEAR_A = ["..#.#..", ".#####.", "##...##", ".#.o.#.", "##...##", ".#####.", "..#.#.."]
GEAR_B = ["#..#..#", ".#####.", ".#...#.", "##.o.##", ".#...#.", ".#####.", "#..#..#"]
CUP = [".......", ".......", "#####..", "#ccc###", "#ccc#.#", "#ccc###", ".###..."]


def draw_icon(img, x, y, pattern, main, dark, inner=CREAM):
    for r, row in enumerate(pattern):
        for k, ch in enumerate(row):
            if ch == "#":
                px(img, x + k, y + r, main if (r + k) < 6 else dark)  # top-left lit
            elif ch == "o":
                px(img, x + k, y + r, inner)
            elif ch == "c":
                px(img, x + k, y + r, dark)


def bubble_frame(w: int, h: int) -> Image.Image:
    """Speech bubble body h px tall + 3px tail, cut corners, 1px plum outline."""
    img = Image.new("RGBA", (w, h + 3), T)
    for y in range(h):
        for x in range(w):
            edge = x in (0, w - 1) or y in (0, h - 1)
            corner = (x in (0, w - 1)) and (y in (0, h - 1))
            if corner:
                continue
            if edge:
                img.putpixel((x, y), OUTLINE)
            else:
                c = CREAM
                if y == 1 or x == 1:
                    c = CREAM_HI
                if y == h - 2 or x == w - 2:
                    c = CREAM_SH
                img.putpixel((x, y), c)
    # restore corner-adjacent outline pixels for a rounded look
    for (x, y) in [(1, 1), (w - 2, 1), (1, h - 2), (w - 2, h - 2)]:
        img.putpixel((x, y), OUTLINE)
    # tail (bottom-left, pointing down toward the character's head)
    tx = 4
    for i, row in enumerate(["#cc#", "#c#", "##"]):
        for k, ch in enumerate(row):
            px(img, tx + k, h - 1 + i, OUTLINE if ch == "#" else CREAM_SH)
    return img


def make_bubbles():
    specs = {
        "WORKING": (GREEN, GREEN_DK),
        "IDLE": (SLATE, SLATE_DK),
        "THINKING": (AMBER, AMBER_DK),
    }
    for label, (main, dark) in specs.items():
        iw = 8 if label == "THINKING" else 7
        w = 3 + iw + 2 + text_w(label) + 3
        h = 11
        frames = 4
        sheet = Image.new("RGBA", (w * frames, h + 3), T)
        for f in range(frames):
            fr = bubble_frame(w, h)
            ix, iy = 3, 2
            if label == "WORKING":
                draw_icon(fr, ix, iy, GEAR_A if f % 2 == 0 else GEAR_B, main, dark)
            elif label == "IDLE":
                draw_icon(fr, ix, iy + 1, CUP, main, dark)
                # 1px steam wisp rising (3 positions + gap)
                sx = [ix + 1, ix + 2, ix + 1, ix + 2][f]
                sy = [iy + 1, iy, iy + 1, iy][f]
                if f != 3:
                    px(fr, sx, sy, STEAM)
                    px(fr, sx + 2, sy + (1 if f % 2 else 0), STEAM)
            else:  # THINKING: 2x2 dots fill 0..3
                for d in range(3):
                    on = d < f
                    for (ox, oy) in [(0, 0), (1, 0), (0, 1), (1, 1)]:
                        c = (main if (ox + oy) < 2 else dark) if on else CREAM_SH
                        px(fr, ix + d * 3 + ox, iy + 2 + oy, c)
            tx = 3 + iw + 2
            draw_text(fr, tx, 3, label, INK)
            sheet.paste(fr, (f * w, 0))
        name = f"bubble_{label.lower()}"
        save(sheet, name, frames, w, h + 3, 4 if label != "THINKING" else 3,
             extra={"anchor": {"x": 5, "y": h + 2, "note": "tail tip; place over character head (cell x≈16,y≈2)"}})

    # Compact icon-only bubbles (13x11 + tail) for crowded rooms
    for label, (main, dark) in specs.items():
        w, h, frames = 14, 11, 4
        sheet = Image.new("RGBA", (w * frames, h + 3), T)
        for f in range(frames):
            fr = bubble_frame(w, h)
            if label == "WORKING":
                draw_icon(fr, 3, 2, GEAR_A if f % 2 == 0 else GEAR_B, main, dark)
            elif label == "IDLE":
                draw_icon(fr, 3, 3, CUP, main, dark)
                if f != 3:
                    px(fr, 4 + f % 2, 2, STEAM)
            else:
                for d in range(3):
                    on = d < f
                    for (ox, oy) in [(0, 0), (1, 0), (0, 1), (1, 1)]:
                        c = (main if (ox + oy) < 2 else dark) if on else CREAM_SH
                        px(fr, 3 + d * 3 + ox, 4 + oy, c)
            sheet.paste(fr, (f * w, 0))
        save(sheet, f"bubble_icon_{label.lower()}", frames, w, h + 3, 4 if label != "THINKING" else 3,
             extra={"anchor": {"x": 5, "y": h + 2}})


def star(img, x, y, size, pal):
    """size 1: dot, 2: plus, 3: long-arm star with white core."""
    hi, mid, dk = pal["hi"], pal["mid"], pal["dk"]
    if size == 1:
        px(img, x, y, mid)
    elif size == 2:
        px(img, x, y, hi)
        for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
            px(img, x + dx, y + dy, mid)
    elif size == 3:
        px(img, x, y, WHITE)
        for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
            px(img, x + dx, y + dy, hi)
        for dx, dy in [(2, 0), (-2, 0), (0, 2), (0, -2)]:
            px(img, x + dx, y + dy, mid)
        for dx, dy in [(1, 1), (-1, -1), (1, -1), (-1, 1)]:
            px(img, x + dx, y + dy, dk)


def make_sparkles():
    """16x16 x 6 frames: key-tap sparks burst from keyboard (bottom) and rise."""
    # (frame, x, y, size)
    script = [
        (0, 5, 13, 1), (0, 10, 14, 1),
        (1, 5, 11, 2), (1, 10, 12, 1), (1, 8, 14, 1),
        (2, 4, 8, 3), (2, 11, 10, 2), (2, 8, 12, 1),
        (3, 4, 6, 2), (3, 11, 7, 3), (3, 7, 10, 1),
        (4, 3, 4, 1), (4, 12, 5, 2), (4, 7, 7, 2),
        (5, 12, 3, 1), (5, 7, 4, 1),
    ]
    for theme, pal in THEMES.items():
        fw = fh = 16
        sheet = Image.new("RGBA", (fw * 6, fh), T)
        for f, x, y, s in script:
            fr = Image.new("RGBA", (fw, fh), T)
            star(fr, x, y, s, pal)
            sheet.alpha_composite(fr, (f * fw, 0))
        save(sheet, f"typing_sparkles_{theme}", 6, fw, fh, 10,
             extra={"anchor": {"x": 8, "y": 15, "note": "bottom-centre on keyboard (seat cell x=16,y≈24)"}})


def make_monitor_glow():
    """32x24 x 4 frames: dithered halo for an active monitor (screen ~ centred 14x9)."""
    fw, fh = 32, 24
    cx, cy = 15.5, 10.5
    levels = [0.55, 0.8, 1.0, 0.8]
    for theme, pal in THEMES.items():
        sheet = Image.new("RGBA", (fw * 4, fh), T)
        for f, lv in enumerate(levels):
            fr = Image.new("RGBA", (fw, fh), T)
            for y in range(fh):
                for x in range(fw):
                    # rounded-rect distance from screen box (14x9)
                    dx = max(abs(x - cx) - 7, 0)
                    dy = max(abs(y - cy) - 4.5, 0)
                    d = (dx * dx + dy * dy) ** 0.5
                    if d <= 0:
                        continue  # screen itself stays clean (furniture art shows through)
                    if d <= 1.0:  # solid 1px bloom ring hugging the bezel
                        c = pal["hi"] if lv >= 1.0 else pal["mid"]
                        fr.putpixel((x, y), (c[0], c[1], c[2], int(120 + 100 * lv)))
                        continue
                    intensity = max(0.0, 1.0 - (d - 1) / (6.5 * lv)) * lv * 0.85
                    thr = (BAYER4[y % 4][x % 4] + 0.5) / 16
                    if intensity > thr:
                        c = pal["hi"] if intensity > 0.75 else pal["mid"] if intensity > 0.4 else pal["dk"]
                        a = 200 if intensity > 0.75 else 150 if intensity > 0.4 else 110
                        fr.putpixel((x, y), (c[0], c[1], c[2], a))
            sheet.alpha_composite(fr, (f * fw, 0))
        save(sheet, f"monitor_glow_{theme}", 4, fw, fh, 4,
             extra={"blend": "screen", "anchor": {"x": 16, "y": 11, "note": "centre on monitor screen centre"}})


def make_ambient():
    """64x64 tileable x 4 frames: slow twinkle of dust (cozy) / starlight (cyber, neon)."""
    import random
    fw = fh = 64
    for theme, pal in THEMES.items():
        rnd = random.Random(hash(theme) & 0xFFFF if False else {"cozy_wood": 11, "cyber_violet": 23, "midnight_neon": 37}[theme])
        motes = []
        for _ in range(14):
            motes.append((rnd.randrange(2, fw - 2), rnd.randrange(2, fh - 2), rnd.randrange(4), rnd.random() < 0.22))
        sheet = Image.new("RGBA", (fw * 4, fh), T)
        for f in range(4):
            fr = Image.new("RGBA", (fw, fh), T)
            for (x, y, phase, big) in motes:
                p = (f + phase) % 4  # 0 off, 1 dim, 2 bright, 3 dim
                if p == 0:
                    continue
                if big and p == 2 and theme != "cozy_wood":
                    star(fr, x, y, 2, pal)
                else:
                    c = pal["hi"] if p == 2 else pal["dk"]
                    a = 230 if p == 2 else 140
                    fr.putpixel((x, y), (c[0], c[1], c[2], a))
            sheet.alpha_composite(fr, (f * fw, 0))
        save(sheet, f"ambient_motes_{theme}", 4, fw, fh, 2, extra={"tileable": True, "blend": "screen"})


def make_select_cursor():
    """8x8 corner bracket, 2 frames (in/out bob). CSS places 4 rotated copies."""
    fw = fh = 8
    sheet = Image.new("RGBA", (fw * 2, fh), T)
    for f in range(2):
        fr = Image.new("RGBA", (fw, fh), T)
        o = f  # offset 0/1
        for i in range(6):
            px(fr, o + i, o, OUTLINE); px(fr, o, o + i, OUTLINE)
        for i in range(1, 5):
            px(fr, o + i, o + 1, (255, 214, 102, 255)); px(fr, o + 1, o + i, (255, 214, 102, 255))
        px(fr, o + 1, o + 1, WHITE)
        sheet.alpha_composite(fr, (f * fw, 0))
    save(sheet, "select_cursor", 2, fw, fh, 3, extra={"note": "top-left corner; rotate 90/180/270 for others"})


def make_inline_css():
    lines = ["/* AUTO-GENERATED by tools/gen_vfx.py: data-URI sprite sheets for the single-file MCP App bundle. */", ":root {"]
    for name, m in meta["files"].items():
        b64 = base64.b64encode((OUT / f"{name}.png").read_bytes()).decode()
        lines.append(f"  --vfx-{name.replace('_', '-')}: url(data:image/png;base64,{b64});")
    lines.append("}")
    (OUT / "vfx.inline.css").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    make_bubbles()
    make_sparkles()
    make_monitor_glow()
    make_ambient()
    make_select_cursor()
    make_inline_css()
    (OUT / "vfx.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"wrote {len(meta['files'])} sprite sheets to {OUT}")
