#!/usr/bin/env python3
"""
Cyber Pantheon Office — pixel tiles + furniture generator (Game Art dept).

    python3 gen_office.py          -> writes ../tiles/<theme>/, ../furniture/<theme>/,
                                       ../preview/*, and merges our key into ../manifest.json

Contract (board #7/#8/#9):
  * base unit 16px, art authored at 1x, nearest-neighbour 4x previews
  * <=32 colours per theme, dark plum/umber outline (never #000), light from top-left
  * hard pixels only: every shape is a boolean mask -> no anti-aliasing anywhere
  * workstation layers are 48x48 canvases with a shared origin:
        chair_back  ->  character 32x32 cell @ (8,0)  ->  desk  ->  monitors strip frame
    desk top surface = rows 26..30 (== character cell row 26)

Everything is deterministic (fixed seeds).
"""
from __future__ import annotations

import json
import os
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
TILES = os.path.join(ROOT, "tiles")
FURN = os.path.join(ROOT, "furniture")
PREV = os.path.join(ROOT, "preview")
CHARS = os.path.join(ROOT, "characters")

ROOM_W, ROOM_H = 224, 144
WALL_H = 48


# ============================================================== palettes (<=32)
def hx(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


THEMES: dict[str, dict[str, str]] = {
    "cozy_wood": dict(
        outline="#2b1b17",
        wall_d="#b89a7a", wall="#d9c3a0", wall_l="#efe0c2",
        floor_d="#6b4528", floor="#8a5a34", floor_l="#a8733f",
        wood_d="#4a2e1e", wood="#6e4529", wood_l="#93603a",
        metal_d="#3a3436", metal="#5c5458", metal_l="#8a8286",
        glow_d="#c9862e", glow="#f0b44c", glow_l="#ffe39a",
        leaf_d="#2f5a33", leaf="#4c8a43", leaf_l="#7dbb5a",
        pot="#b5603c", pot_l="#d98a5a",
        fab_d="#6b2f2a", fab="#9c463a", fab_l="#c46a50",
        accA_d="#2f4f6e", accA="#44739a", accA_l="#8cc4e8",
        accB="#d8a23a", accC="#7a4a8a",
        sky="#a9d6f0", cream="#f7efdc", cat="#e08a3c",
    ),
    "cyber_violet": dict(
        outline="#1a0f24",
        wall_d="#2e1f4a", wall="#3f2c66", wall_l="#5a428a",
        floor_d="#1f1636", floor="#2b1f4a", floor_l="#3b2c63",
        wood_d="#3a2a5c", wood="#54407e", wood_l="#7a62a8",
        metal_d="#18141f", metal="#2a2433", metal_l="#4a4157",
        glow_d="#1f8aa8", glow="#38d0e8", glow_l="#a8f6ff",
        leaf_d="#1f5a52", leaf="#2f8a72", leaf_l="#5fc49a",
        pot="#c8c0e0", pot_l="#f0ecff",
        fab_d="#5a1f5a", fab="#8a2f80", fab_l="#c050b0",
        accA_d="#a0306a", accA="#e0509a", accA_l="#ff9ad0",
        accB="#f0c060", accC="#6a80ff",
        sky="#120c2a", cream="#e8e4ff", cat="#b0a8c8",
    ),
    "midnight_neon": dict(
        outline="#0e0a1a",
        wall_d="#1e1a2e", wall="#2c2640", wall_l="#3e3656",
        floor_d="#15182a", floor="#1f2338", floor_l="#2c3250",
        wood_d="#24202e", wood="#36303f", wood_l="#4c4458",
        metal_d="#2a3040", metal="#46506a", metal_l="#7c88a4",
        glow_d="#0f7a8a", glow="#22d6e0", glow_l="#b0fff8",
        leaf_d="#1c4a3a", leaf="#2c7a54", leaf_l="#58b070",
        pot="#3a3a48", pot_l="#5a5a6c",
        fab_d="#3a1838", fab="#5c2450", fab_l="#8a3a70",
        accA_d="#b0205a", accA="#ff3d8a", accA_l="#ffb0d0",
        accB="#ffb347", accC="#7b5cff",
        sky="#0a0d22", cream="#d8e0f0", cat="#2a2a34",
    ),
}
for _t, _p in THEMES.items():
    assert len(_p) <= 32, (_t, len(_p))
    assert len(set(_p.values())) == len(_p), f"duplicate colour in {_t}"


# ============================================================== pixel canvas
class Cv:
    """RGBA pixel canvas; every write is a hard pixel (no AA)."""

    def __init__(self, w: int, h: int, pal: dict[str, str]):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)
        self.pal = {k: hx(v) for k, v in pal.items()}

    # --- masks
    def rect(self, x, y, w, h) -> np.ndarray:
        m = np.zeros((self.h, self.w), bool)
        m[max(0, y):max(0, y + h), max(0, x):max(0, x + w)] = True
        return m

    def poly(self, pts) -> np.ndarray:
        im = Image.new("L", (self.w, self.h), 0)
        ImageDraw.Draw(im).polygon(pts, fill=255)
        return np.asarray(im) > 0

    def ellipse(self, x0, y0, x1, y1) -> np.ndarray:
        im = Image.new("L", (self.w, self.h), 0)
        ImageDraw.Draw(im).ellipse([x0, y0, x1, y1], fill=255)
        return np.asarray(im) > 0

    # --- painting
    def put(self, m: np.ndarray, key: str, alpha: int = 255):
        r, g, b = self.pal[key]
        self.a[m] = (r, g, b, alpha)

    def px(self, x, y, key, alpha=255):
        if 0 <= x < self.w and 0 <= y < self.h:
            r, g, b = self.pal[key]
            self.a[y, x] = (r, g, b, alpha)

    def hline(self, x0, x1, y, key):
        for x in range(x0, x1 + 1):
            self.px(x, y, key)

    def vline(self, x, y0, y1, key):
        for y in range(y0, y1 + 1):
            self.px(x, y, key)

    def shade(self, m: np.ndarray, d: str, b: str, l: str, rim=1):
        """Fill mask with base, light top/left edges, darken bottom/right edges."""
        self.put(m, b)
        if rim <= 0:
            return
        up = np.zeros_like(m); up[1:] = m[:-1]
        lf = np.zeros_like(m); lf[:, 1:] = m[:, :-1]
        dn = np.zeros_like(m); dn[:-1] = m[1:]
        rt = np.zeros_like(m); rt[:, :-1] = m[:, 1:]
        self.put(m & (~dn | ~rt), d)
        self.put(m & (~up | ~lf), l)

    def outline(self, key="outline"):
        """1px outline around everything opaque on this canvas (4-neighbour)."""
        op = self.a[..., 3] == 255
        d = np.zeros_like(op)
        d[1:] |= op[:-1]; d[:-1] |= op[1:]; d[:, 1:] |= op[:, :-1]; d[:, :-1] |= op[:, 1:]
        self.put(d & ~(self.a[..., 3] > 0), key)

    def paste(self, other: "Cv", x: int, y: int):
        """Alpha-over composite (hard for opaque, blended for overlays)."""
        h, w = other.h, other.w
        x0, y0 = max(0, x), max(0, y)
        x1, y1 = min(self.w, x + w), min(self.h, y + h)
        if x1 <= x0 or y1 <= y0:
            return
        src = other.a[y0 - y:y1 - y, x0 - x:x1 - x].astype(np.float32)
        dst = self.a[y0:y1, x0:x1].astype(np.float32)
        sa = src[..., 3:4] / 255.0
        da = dst[..., 3:4] / 255.0
        oa = sa + da * (1 - sa)
        rgb = (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6)
        out = np.concatenate([rgb, oa * 255], -1)
        self.a[y0:y1, x0:x1] = np.clip(out + 0.5, 0, 255).astype(np.uint8)

    def img(self) -> Image.Image:
        return Image.fromarray(self.a)


def save(img: Image.Image, path: str, preview4x=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, optimize=True)
    if preview4x:
        img.resize((img.width * 4, img.height * 4), Image.NEAREST).save(path.replace(".png", "@4x.png"), optimize=True)


def strip(frames: list[Cv]) -> Image.Image:
    w, h = frames[0].w, frames[0].h
    out = Image.new("RGBA", (w * len(frames), h))
    for i, f in enumerate(frames):
        out.paste(f.img(), (i * w, 0))
    return out


# ============================================================== tiles
def floor_tiles(P, theme) -> list[Cv]:
    rng = np.random.default_rng(11)
    out = []
    for v in range(4):
        c = Cv(16, 16, P)
        if theme == "cozy_wood":
            # 4 plank rows (4px), staggered seams, grain, occasional knot
            for r in range(4):
                y = r * 4
                tone = ["floor", "floor_l", "floor", "floor_d"][(r + v) % 4]
                c.put(c.rect(0, y, 16, 4), tone)
                c.hline(0, 15, y + 3, "floor_d" if tone != "floor_d" else "wood")
                c.hline(0, 15, y, "floor_l" if tone != "floor_l" else "floor")
                seam = (r * 7 + v * 5) % 16
                c.vline(seam, y, y + 3, "wood")
                gx = (seam + 4 + r * 3) % 16
                c.hline(gx, min(15, gx + 3), y + 1 + (r % 2), "floor_d")
            if v == 3:
                c.px(5, 9, "wood"); c.px(6, 9, "wood_d"); c.px(5, 10, "floor_d")
        elif theme == "cyber_violet":
            c.put(c.rect(0, 0, 16, 16), "floor")
            c.hline(0, 15, 0, "floor_l"); c.vline(0, 0, 15, "floor_l")
            c.hline(0, 15, 15, "floor_d"); c.vline(15, 0, 15, "floor_d")
            if v == 1:
                c.hline(3, 9, 8, "floor_l"); c.vline(9, 8, 12, "floor_l"); c.px(9, 12, "glow_d")
            if v == 2:
                c.px(2, 2, "glow_d"); c.px(13, 13, "floor_l")
            if v == 3:
                c.put(c.rect(5, 5, 6, 6), "floor_d"); c.put(c.rect(6, 6, 4, 4), "floor_l"); c.px(7, 7, "glow_d")
        else:  # midnight_neon: polished concrete slabs with speckle + neon reflection streaks
            c.put(c.rect(0, 0, 16, 16), "floor")
            c.hline(0, 15, 15, "floor_d"); c.vline(15, 0, 15, "floor_d")
            for _ in range(5 + v):
                x, y = rng.integers(0, 15, 2)
                c.px(int(x), int(y), "floor_d" if rng.random() < 0.6 else "floor_l")
            if v == 2:
                c.vline(4, 2, 6, "floor_l"); c.vline(5, 7, 9, "floor_l")
            if v == 3:
                c.px(9, 4, "floor_d"); c.px(10, 5, "floor_d"); c.px(10, 6, "floor_d"); c.px(11, 7, "floor_d")
        out.append(c)
    return out


def wall_tiles(P, theme) -> list[Cv]:
    """16x48 wall column variants (top 0..43 wall, 44..47 baseboard)."""
    out = []
    for v in range(2):
        c = Cv(16, WALL_H, P)
        if theme == "cozy_wood":
            c.put(c.rect(0, 0, 16, 26), "wall")
            for (x, y) in [(3, 5), (11, 13), (6, 19), (13, 3), (1, 22)][v::2]:
                c.px(x, y, "wall_l"); c.px(x + 1, y, "wall_d")
            c.hline(0, 15, 26, "wood_l"); c.hline(0, 15, 27, "wood")     # chair rail
            c.put(c.rect(0, 28, 16, 16), "wood")                          # wainscot
            c.put(c.rect(2, 30, 12, 12), "wood_d")
            c.put(c.rect(3, 31, 10, 10), "wood")
            c.hline(3, 12, 31, "wood_l"); c.vline(3, 31, 40, "wood_l")
            c.put(c.rect(0, 44, 16, 4), "wood_d"); c.hline(0, 15, 44, "wood")
        elif theme == "cyber_violet":
            c.put(c.rect(0, 0, 16, 44), "wall")
            c.vline(0, 0, 43, "wall_l"); c.vline(15, 0, 43, "wall_d")
            c.hline(0, 15, 12, "wall_d"); c.hline(0, 15, 13, "wall_l")
            c.put(c.rect(0, 30, 16, 2), "accA"); c.hline(0, 15, 30, "accA_l")  # glow strip
            if v == 1:
                c.put(c.rect(5, 17, 6, 8), "wall_d"); c.put(c.rect(6, 18, 4, 6), "metal")
                c.px(7, 19, "glow"); c.px(8, 21, "glow_d")
            c.put(c.rect(0, 44, 16, 4), "metal_d"); c.hline(0, 15, 44, "metal")
        else:  # midnight brick
            c.put(c.rect(0, 0, 16, 44), "wall_d")
            for row in range(11):
                y = row * 4
                off = 0 if row % 2 == 0 else 4
                for bx in range(-8, 16, 8):
                    x = bx + off
                    m = c.rect(x, y, 7, 3)
                    tone = ("wall", "wall_l", "wall")[(row + bx // 8 + v) % 3]
                    c.put(m, tone)
                    c.px(max(0, x), y, "wall_l") if tone == "wall" and x >= 0 else None
            c.put(c.rect(0, 44, 16, 4), "wood_d"); c.hline(0, 15, 44, "wood")
        out.append(c)
    return out


def window_tile(P, theme) -> Cv:
    c = Cv(32, 32, P)
    frame_d, frame, frame_l = ("wood_d", "wood", "wood_l") if theme == "cozy_wood" else ("metal_d", "metal", "metal_l")
    c.shade(c.rect(1, 1, 30, 28), frame_d, frame, frame_l)
    c.put(c.rect(4, 4, 24, 22), "sky")
    if theme == "cozy_wood":
        c.put(c.rect(4, 18, 24, 8), "accA_l")
        c.hline(7, 12, 9, "cream"); c.hline(6, 14, 10, "cream"); c.hline(18, 22, 14, "cream")
        c.put(c.rect(4, 21, 7, 5), "leaf"); c.put(c.rect(21, 20, 7, 6), "leaf_d")   # tree tops
    elif theme == "cyber_violet":
        for (x, y) in [(7, 7), (20, 6), (13, 11), (24, 14), (9, 16)]:
            c.px(x, y, "cream")
        c.put(c.rect(19, 8, 4, 4), "accB"); c.px(19, 8, "sky"); c.px(20, 9, "accB")  # moon
        c.put(c.rect(4, 20, 24, 6), "wall_d")
        for x in range(5, 27, 4):
            c.px(x, 22, "accA_l" if x % 8 else "glow")
    else:
        c.put(c.rect(4, 14, 5, 12), "wall_d"); c.put(c.rect(10, 10, 6, 16), "wall")
        c.put(c.rect(17, 16, 4, 10), "wall_d"); c.put(c.rect(22, 12, 6, 14), "wall")
        for (x, y) in [(11, 12), (13, 15), (23, 14), (25, 18), (6, 17), (18, 19), (11, 20), (26, 22)]:
            c.px(x, y, "accB" if (x + y) % 3 else "glow")
        c.px(7, 6, "cream"); c.px(20, 7, "cream")
    c.vline(16, 4, 25, frame); c.hline(4, 27, 15, frame)                # mullions
    c.hline(4, 27, 4, "cream"); c.px(5, 5, "cream")                    # glass glint top-left
    c.shade(c.rect(0, 27, 32, 4), frame_d, frame, frame_l)              # sill
    c.outline()
    return c


def window_light(P, theme) -> Cv:
    """Floor light pool cast down-right from the window (overlay, alpha)."""
    c = Cv(64, 48, P)
    key = {"cozy_wood": "glow_l", "cyber_violet": "accC", "midnight_neon": "glow"}[theme]
    a = {"cozy_wood": 70, "cyber_violet": 46, "midnight_neon": 34}[theme]
    m = c.poly([(4, 0), (30, 0), (60, 47), (30, 47)])
    c.put(m, key, a)
    c.put(m & ~c.poly([(10, 0), (14, 0), (40, 47), (36, 47)]) & ~c.poly([(20, 0), (24, 0), (52, 47), (48, 47)]), key, a)
    # mullion shadows inside the pool
    c.put(c.poly([(16, 0), (18, 0), (46, 47), (44, 47)]) & m, key, max(0, a - 40))
    c.put(c.poly([(4, 22), (30, 22), (43, 25), (17, 25)]) & m, key, max(0, a - 40))
    return c


# ============================================================== furniture
def desk(P, theme) -> Cv:
    c = Cv(48, 48, P)
    sd, s, sl = ("wood_d", "wood", "wood_l")
    # floor shadow
    c.put(c.rect(2, 45, 44, 2), "outline", 90)
    # legs / drawer pedestal
    c.shade(c.rect(3, 40, 3, 6), "wood_d", "wood_d", "wood")
    c.shade(c.rect(42, 40, 3, 6), "wood_d", "wood_d", "wood")
    # front panel
    c.shade(c.rect(1, 31, 46, 11), sd, s, sl)
    if theme == "cozy_wood":
        c.put(c.rect(30, 33, 14, 7), "wood_d"); c.put(c.rect(31, 34, 12, 2), "wood_l")
        c.put(c.rect(31, 37, 12, 2), "wood_l"); c.px(36, 34, "accB"); c.px(36, 37, "accB")
    elif theme == "cyber_violet":
        c.hline(3, 44, 39, "accA"); c.hline(3, 44, 40, "accA_d")
        c.put(c.rect(20, 33, 8, 3), "metal"); c.hline(21, 26, 34, "glow")
    else:
        c.hline(3, 44, 40, "glow_d"); c.put(c.rect(6, 33, 10, 5), "wood_d"); c.hline(7, 14, 34, "wood_l")
    # top surface (3/4 view, 5 rows)
    c.shade(c.rect(0, 26, 48, 5), sd, sl, "cream" if theme == "cozy_wood" else sl)
    c.hline(1, 46, 30, s)
    # keyboard right under the hands (cell x 8..39 -> centred)
    c.put(c.rect(17, 26, 14, 3), "metal_d")
    for x in range(18, 30, 2):
        c.px(x, 27, "metal_l")
    c.hline(18, 29, 26, "metal")
    # mouse + mug / props
    c.put(c.rect(33, 27, 2, 2), "metal_l")
    if theme == "cozy_wood":
        c.put(c.rect(13, 25, 3, 4), "cream"); c.px(16, 26, "cream"); c.px(13, 25, "fab_l")
    elif theme == "cyber_violet":
        c.put(c.rect(12, 25, 3, 4), "accC"); c.px(12, 25, "glow_l")
    else:
        c.put(c.rect(12, 25, 3, 4), "accA_d"); c.px(13, 25, "accB")
    c.outline()
    return c


def chair_back(P, theme) -> Cv:
    c = Cv(48, 48, P)
    fd, f, fl = ("fab_d", "fab", "fab_l") if theme != "midnight_neon" else ("metal_d", "metal", "metal_l")
    # backrest (peeks out left/right of the torso and above the shoulders)
    m = c.rect(12, 12, 24, 16) & ~c.rect(12, 12, 2, 2) & ~c.rect(34, 12, 2, 2)
    c.shade(m, fd, f, fl)
    c.put(c.rect(15, 15, 18, 1), fl if theme == "cozy_wood" else fd)
    if theme == "midnight_neon":
        c.hline(14, 33, 13, "accA")       # neon piping
    if theme == "cyber_violet":
        c.hline(14, 33, 26, "glow_d")
    # armrests visible either side at desk height
    c.shade(c.rect(8, 22, 5, 4), "metal_d", "metal", "metal_l")
    c.shade(c.rect(35, 22, 5, 4), "metal_d", "metal", "metal_l")
    c.outline()
    return c


def monitors(P, theme) -> list[Cv]:
    """4 frames: idle, active0..2. The character faces the viewer, so the two monitors sit
    at the desk ends angled toward her: we see each monitor's back shell plus the lit
    bezel edge on the side facing her. Active = lit edge + alpha light spill (tints the
    character/desk underneath because this layer is drawn last)."""
    frames = []
    for fi in range(4):
        c = Cv(48, 48, P)
        active = fi > 0
        for side in (0, 1):
            if side == 0:
                shell = c.poly([(0, 14), (7, 15), (7, 24), (0, 23)])
                bezel = c.poly([(8, 15), (10, 14), (10, 25), (8, 24)])
                screen_x, neck_x, foot_x = 9, 3, 1
            else:
                shell = c.poly([(40, 15), (47, 14), (47, 23), (40, 24)])
                bezel = c.poly([(37, 14), (39, 15), (39, 24), (37, 25)])
                screen_x, neck_x, foot_x = 38, 43, 41
            c.put(c.rect(foot_x, 27, 6, 2), "metal_d"); c.hline(foot_x, foot_x + 5, 27, "metal")
            c.put(c.rect(neck_x, 24, 2, 3), "metal_d")
            c.shade(shell, "metal_d", "metal", "metal_l")
            c.put(bezel, "metal_d")
            # logo dot on the back
            c.px(3 if side == 0 else 44, 18, "metal_l")
            if active:
                c.vline(screen_x, 16, 23, "glow")
                for k in range(2):
                    yy = 16 + ((fi * 3 + k * 4 + side * 2) % 8)
                    c.px(screen_x, yy, "glow_l")
            else:
                c.vline(screen_x, 16, 23, "glow_d" if theme != "cozy_wood" else "accA_d")
        c.outline()
        if active:
            spill = [26, 40, 32][fi - 1]
            for side in (0, 1):
                cone = c.poly([(11, 14), (19, 11), (19, 29), (11, 26)]) if side == 0 else c.poly([(36, 14), (28, 11), (28, 29), (36, 26)])
                c.a[cone & (c.a[..., 3] == 0)] = (*c.pal["glow_l"], spill)
            pool = c.rect(11, 26, 26, 2)
            c.a[pool & (c.a[..., 3] < 255)] = (*c.pal["glow_l"], spill + 18)
        frames.append(c)
    return frames


def bookshelf(P, theme) -> Cv:
    c = Cv(32, 48, P)
    rng = np.random.default_rng(31)
    c.put(c.rect(1, 45, 30, 2), "outline", 90)
    c.shade(c.rect(0, 2, 32, 44), "wood_d", "wood", "wood_l")
    c.put(c.rect(3, 5, 26, 38), "wood_d")
    books = ["accA", "accA_d", "accB", "accC", "fab", "fab_l", "leaf", "cream", "accA_l"]
    for sy in (5, 18, 31):
        x = 3
        while x < 28:
            bw = int(rng.integers(2, 4))
            bh = int(rng.integers(8, 12))
            col = books[int(rng.integers(len(books)))]
            if rng.random() < 0.12 and x < 24:      # leaning book / gap
                x += 2
                continue
            m = c.rect(x, sy + 12 - bh, min(bw, 29 - x), bh)
            c.put(m, col)
            c.vline(x, sy + 12 - bh, sy + 11, "outline")
            c.px(x + 1, sy + 13 - bh, "cream" if col != "cream" else "wall_l")
            x += bw
        c.shade(c.rect(2, sy + 12, 28, 2), "wood_d", "wood", "wood_l")   # shelf plank
    # crown: small globe / plant
    if theme == "cozy_wood":
        c.put(c.ellipse(4, -2, 11, 5) & c.rect(0, 0, 32, 2), "accA")
        c.put(c.rect(22, 0, 6, 2), "leaf"); c.px(24, 0, "leaf_l")
    elif theme == "cyber_violet":
        c.put(c.rect(5, 0, 6, 2), "glow"); c.px(6, 0, "glow_l")
    else:
        c.put(c.rect(20, 0, 8, 2), "accA"); c.px(21, 0, "accA_l")
    c.outline()
    return c


def plant(P, theme, tall=True) -> Cv:
    h = 32 if tall else 24
    c = Cv(16, h, P)
    c.put(c.rect(2, h - 2, 12, 2), "outline", 90)
    # pot
    pot = c.poly([(3, h - 10), (12, h - 10), (11, h - 2), (4, h - 2)])
    c.shade(pot, "wood_d" if theme == "cozy_wood" else "metal_d", "pot", "pot_l")
    c.shade(c.rect(2, h - 11, 12, 2), "wood_d" if theme == "cozy_wood" else "metal_d", "pot", "pot_l")
    if theme == "midnight_neon":
        c.hline(4, 11, h - 6, "glow_d")
    # leaves (monstera / snake-plant blades), top-left lit
    if tall:
        blades = [((7, 22), (2, 5)), ((8, 22), (12, 3)), ((7, 22), (5, 1)), ((8, 22), (14, 10)), ((7, 22), (0, 13))]
        for (bx, by), (tx, ty) in blades:
            m = c.poly([(bx - 1, by), (tx, ty), (tx + 2, ty + 1), (bx + 1, by)])
            c.shade(m, "leaf_d", "leaf", "leaf_l")
        c.vline(7, 13, 21, "leaf_d")
    else:
        for (x0, y0, x1, y1) in [(2, 3, 9, 10), (6, 1, 13, 8), (4, 7, 12, 14)]:
            c.shade(c.ellipse(x0, y0, x1, y1), "leaf_d", "leaf", "leaf_l")
        c.px(8, 4, "leaf_l"); c.px(5, 6, "leaf_l")
    c.outline()
    return c


def coffee_bar(P, theme) -> Cv:
    c = Cv(32, 40, P)
    c.put(c.rect(1, 37, 30, 2), "outline", 90)
    # cabinet
    c.shade(c.rect(0, 22, 32, 16), "wood_d", "wood", "wood_l")
    c.put(c.rect(2, 25, 13, 11), "wood_d"); c.put(c.rect(17, 25, 13, 11), "wood_d")
    c.px(13, 30, "accB"); c.px(18, 30, "accB")
    # counter top
    c.shade(c.rect(0, 19, 32, 4), "metal_d", "metal_l", "cream")
    # espresso machine
    c.shade(c.rect(4, 6, 14, 13), "metal_d", "metal", "metal_l")
    c.shade(c.rect(5, 3, 12, 3), "metal_d", "metal_l", "cream")          # cup-warmer tray
    c.put(c.rect(7, 1, 3, 2), "cream"); c.put(c.rect(12, 1, 3, 2), "cream")   # cups on top
    c.put(c.rect(1, 12, 6, 2), "outline"); c.px(1, 12, "wood")            # portafilter handle
    c.put(c.rect(6, 7, 10, 3), "metal_d")
    c.px(7, 8, "accA" if theme != "cozy_wood" else "fab_l"); c.px(9, 8, "glow")
    c.put(c.rect(8, 12, 6, 2), "metal_d"); c.put(c.rect(10, 14, 2, 2), "metal_d")
    c.put(c.rect(9, 16, 4, 3), "cream"); c.px(9, 16, "fab_l" if theme == "cozy_wood" else "accA_l")
    # cups + jar
    c.put(c.rect(21, 15, 3, 4), "cream"); c.px(24, 16, "cream")
    c.put(c.rect(26, 12, 4, 7), "accA_l" if theme == "cozy_wood" else "glow_d"); c.hline(26, 29, 12, "metal")
    c.put(c.rect(27, 15, 2, 3), "wood")       # beans
    c.outline()
    return c


def neon_sign(P, theme) -> list[Cv]:
    """3 frames: on, flicker-dim, on. Star-and-orbit emblem (cozy: coffee cup)."""
    frames = []
    on_key, hi_key = {"cozy_wood": ("glow", "glow_l"), "cyber_violet": ("accA", "accA_l"), "midnight_neon": ("accA", "accA_l")}[theme]
    sec_key = {"cozy_wood": "accB", "cyber_violet": "glow", "midnight_neon": "glow"}[theme]
    for fi in range(3):
        c = Cv(32, 16, P)
        # backing plate
        c.shade(c.rect(0, 0, 32, 16), "wood_d", "wood_d", "wood") if theme == "cozy_wood" else c.put(c.rect(0, 0, 32, 16), "outline")
        dim = fi == 1
        k1 = "metal_l" if dim else on_key
        k2 = "metal_l" if dim else sec_key
        if theme == "cozy_wood":
            # coffee cup + steam
            c.put(c.rect(9, 7, 9, 6) & ~c.rect(10, 8, 7, 4), k1)
            c.vline(18, 8, 10, k1); c.px(19, 8, k1); c.px(19, 10, k1); c.vline(20, 9, 9, k1)
            c.hline(8, 19, 13, k1)
            for x in (11, 14):
                c.px(x, 5, k2); c.px(x + 1, 4, k2); c.px(x, 3, k2)
        else:
            # Cyber Pantheon emblem: 4-point star wrapped by a tilted orbit ring
            cx, cy = 16, 8
            ring = c.ellipse(5, 4, 27, 12) & ~c.ellipse(6, 5, 26, 11)
            behind = ring & c.rect(0, 0, 32, 8)
            front = ring & ~c.rect(0, 0, 32, 8)
            c.put(behind, k2)
            for d in range(1, 7):
                c.px(cx, cy - d, k1)
                if d < 6:
                    c.px(cx, cy + d, k1)
            for d in range(1, 5):
                c.px(cx + d, cy, k1); c.px(cx - d, cy, k1)
            c.px(cx + 1, cy + 1, k1); c.px(cx - 1, cy - 1, k1); c.px(cx + 1, cy - 1, k1); c.px(cx - 1, cy + 1, k1)
            c.put(front & ~c.rect(cx - 1, 0, 3, 16), k2)   # ring passes in front, gap where star crosses
            c.px(cx, cy, "cream" if not dim else "metal_l")
            c.px(26, 7, "cream" if not dim else "metal_l")
        if not dim:
            # 1px halo on the plate around lit tubes (still hard pixels, palette only)
            lit = np.zeros((16, 32), bool)
            for key in (on_key, sec_key):
                lit |= np.all(c.a[..., :3] == c.pal[key], -1) & (c.a[..., 3] == 255)
            halo = np.zeros_like(lit)
            halo[1:] |= lit[:-1]; halo[:-1] |= lit[1:]; halo[:, 1:] |= lit[:, :-1]; halo[:, :-1] |= lit[:, 1:]
            halo &= ~lit
            c.a[halo] = (*c.pal[on_key + "_d" if on_key + "_d" in c.pal else "glow_d"], 255)
            for key in (on_key,):
                hi = np.all(c.a[..., :3] == c.pal[key], -1)
                ys, xs = np.nonzero(hi)
                for y, x in list(zip(ys, xs))[::3]:
                    c.a[y, x] = (*c.pal[hi_key], 255)
        c.outline()
        frames.append(c)
    return frames


def cat_tree(P, theme) -> Cv:
    c = Cv(24, 48, P)
    c.put(c.rect(1, 45, 22, 2), "outline", 90)
    # base
    c.shade(c.rect(1, 40, 22, 6), "fab_d", "fab", "fab_l")
    # sisal posts
    for (x, y0, y1) in [(5, 18, 40), (16, 6, 40)]:
        c.put(c.rect(x, y0, 4, y1 - y0), "accB" if theme == "cozy_wood" else "wood_l")
        for yy in range(y0, y1, 2):
            c.hline(x, x + 3, yy, "wood" if theme == "cozy_wood" else "wood")
        c.vline(x, y0, y1 - 1, "cream" if theme == "cozy_wood" else "wood_l")
    # platforms
    c.shade(c.rect(0, 15, 13, 4), "fab_d", "fab", "fab_l")
    c.shade(c.rect(11, 3, 13, 4), "fab_d", "fab", "fab_l")
    c.shade(c.rect(2, 28, 10, 3), "fab_d", "fab", "fab_l")
    # dangling toy
    c.vline(10, 19, 23, "metal_l"); c.put(c.rect(9, 24, 3, 3), "accA"); c.px(9, 24, "accA_l")
    # sleeping cat on top platform (loaf), ears + tail
    cat_d = "wood_d" if theme != "midnight_neon" else "outline"
    cm = c.ellipse(12, -1, 22, 5) & c.rect(0, 0, 24, 4)
    c.put(cm, "cat")
    c.px(13, 0, cat_d); c.px(15, 0, cat_d)              # ears
    c.px(14, 2, cat_d); c.px(16, 2, cat_d)              # closed eyes
    c.hline(21, 23, 3, "cat"); c.px(23, 4, "cat")       # tail over the edge
    if theme == "midnight_neon":
        c.px(14, 2, "glow"); c.px(16, 2, "glow")        # black cat, one eye peeking
        c.px(16, 2, cat_d)
    c.outline()
    return c


def rug(P, theme) -> Cv:
    """48x48 9-slice rug (slice 16). Center tile repeats."""
    c = Cv(48, 48, P)
    base, border, motif = {"cozy_wood": ("fab", "accB", "cream"), "cyber_violet": ("wall_d", "accA", "glow"), "midnight_neon": ("fab_d", "accC", "accA")}[theme]
    c.put(c.rect(0, 0, 48, 48), base)
    c.put(c.rect(2, 2, 44, 44) & ~c.rect(4, 4, 40, 40), border)
    c.put(c.rect(6, 6, 36, 36) & ~c.rect(7, 7, 34, 34), motif)
    # centre tile (16..31) = seamless diamond lattice + medallion dot (repeats under 9-slice)
    for k in range(8):
        for (x, y) in [(24 - k, 16 + k), (24 + k, 16 + k), (16 + k, 24 + k), (31 - k, 24 + k)]:
            if 16 <= x < 32 and 16 <= y < 32:
                c.px(x, y, border)
    c.px(24, 24, motif); c.px(23, 24, motif); c.px(24, 23, motif); c.px(25, 24, motif); c.px(24, 25, motif)
    c.px(16, 16, motif)
    # edge tiles get a running motif so stretched edges are not blank
    for x in range(16, 32, 4):
        c.px(x + 1, 9, motif); c.px(x + 1, 38, motif); c.px(9, x + 1, motif); c.px(38, x + 1, motif)
    # fringe top/bottom
    for x in range(1, 47, 2):
        c.px(x, 0, "cream" if theme == "cozy_wood" else motif)
        c.px(x, 47, "cream" if theme == "cozy_wood" else motif)
    return c


def nine_slice(src: Cv, w: int, h: int, s=16) -> Cv:
    out = Cv(w, h, {})
    out.pal = src.pal
    S = src.a
    for oy in range(0, h, s):
        for ox in range(0, w, s):
            sy = 0 if oy == 0 else (2 * s if oy + s >= h else s)
            sx = 0 if ox == 0 else (2 * s if ox + s >= w else s)
            ch = min(s, h - oy); cw = min(s, w - ox)
            out.a[oy:oy + ch, ox:ox + cw] = S[sy:sy + ch, sx:sx + cw]
    return out


def clock(P, theme) -> Cv:
    c = Cv(16, 16, P)
    ring = c.ellipse(1, 1, 14, 14)
    c.shade(ring, "wood_d" if theme == "cozy_wood" else "metal_d", "wood" if theme == "cozy_wood" else "metal", "wood_l" if theme == "cozy_wood" else "metal_l")
    c.put(c.ellipse(3, 3, 12, 12), "cream")
    c.vline(8, 5, 8, "outline"); c.hline(8, 10, 8, "outline")
    for (x, y) in [(8, 3), (12, 8), (8, 12), (3, 8)]:
        c.px(x, y, "metal")
    c.outline()
    return c


# ============================================================== placeholder chars
PLACEHOLDER = {
    "gemini": dict(hair="#9fb0f0", hair2="#f0a8d0", top="#22305a", acc="#f0d890"),
    "chatgpt": dict(hair="#f4f4f8", hair2="#d8dce8", top="#efe6d2", acc="#c8ccd8"),
    "claude": dict(hair="#c8643a", hair2="#e08a50", top="#1e1a22", acc="#f2c23a"),
}


def placeholder_char(name: str) -> Image.Image:
    """32x32 grey-ish chibi silhouette in the character's key colours (until thumb-artist's strips land)."""
    p = PLACEHOLDER[name]
    pal = {"o": "#1a0f24", "skin": "#f6dccb", **p}
    c = Cv(32, 32, pal)
    c.put(c.ellipse(8, 4, 23, 19), "hair")             # head mass
    c.put(c.ellipse(10, 8, 21, 19), "skin")            # face
    c.put(c.rect(8, 8, 16, 4), "hair")                 # bangs
    c.put(c.rect(7, 10, 3, 14), "hair2"); c.put(c.rect(22, 10, 3, 14), "hair2")
    c.put(c.rect(10, 19, 12, 13), "top")
    c.px(13, 14, "o"); c.px(18, 14, "o")
    c.put(c.rect(9, 23, 4, 2), "skin"); c.put(c.rect(19, 23, 4, 2), "skin")   # hands on keyboard
    if name == "gemini":
        c.hline(12, 19, 1, "acc"); c.px(15, 0, "acc"); c.px(12, 0, "acc"); c.px(19, 0, "acc")
    if name == "chatgpt":
        c.px(9, 3, "acc"); c.px(22, 3, "acc"); c.put(c.rect(3, 14, 4, 6), "hair2"); c.put(c.rect(25, 14, 4, 6), "hair2")
    if name == "claude":
        c.put(c.rect(20, 5, 4, 4), "acc")
    c.outline("o")
    return c.img()


def load_char_frame(name: str, frame: int) -> Image.Image | None:
    path = os.path.join(CHARS, f"{name}_strip.png")
    if not os.path.exists(path):
        return None
    im = Image.open(path).convert("RGBA")
    if im.width < (frame + 1) * 32:
        return None
    return im.crop((frame * 32, 0, frame * 32 + 32, 32))


# ============================================================== room composer
@dataclass
class Placed:
    key: str
    x: int
    y: int
    layer: str  # 'base' or a decoration id


LAYOUT = dict(
    window=(52, 6), window_light=(56, 48), clock=(150, 14), neon_sign=(98, 12),
    coffee_bar=(4, 28), bookshelves=(188, 18), plant_tall=(168, 36), plant_small=(6, 112),
    cat_tree=(196, 90), rug=(40, 92, 152, 48),
    seats=[(44, 60), (92, 60), (140, 60)],
)
DECOR_LAYERS = ["plants", "coffee_bar", "cat_tree", "neon_sign", "bookshelves"]


def build_theme(theme: str):
    P = THEMES[theme]
    tdir = os.path.join(TILES, theme)
    fdir = os.path.join(FURN, theme)
    os.makedirs(tdir, exist_ok=True)
    os.makedirs(fdir, exist_ok=True)

    floors = floor_tiles(P, theme)
    walls = wall_tiles(P, theme)
    win = window_tile(P, theme)
    wlight = window_light(P, theme)
    save(strip(floors), os.path.join(tdir, "floor_strip.png"))
    save(strip(walls), os.path.join(tdir, "wall_strip.png"))
    save(win.img(), os.path.join(tdir, "window.png"))
    save(wlight.img(), os.path.join(tdir, "window_light.png"))

    parts = {
        "desk": desk(P, theme),
        "chair_back": chair_back(P, theme),
        "bookshelf": bookshelf(P, theme),
        "plant_tall": plant(P, theme, True),
        "plant_small": plant(P, theme, False),
        "coffee_bar": coffee_bar(P, theme),
        "cat_tree": cat_tree(P, theme),
        "rug_9slice": rug(P, theme),
        "clock": clock(P, theme),
    }
    for k, cv in parts.items():
        save(cv.img(), os.path.join(fdir, f"{k}.png"))
    mons = monitors(P, theme)
    save(strip(mons), os.path.join(fdir, "monitors_strip.png"))
    neon = neon_sign(P, theme)
    save(strip(neon), os.path.join(fdir, "neon_sign_strip.png"))

    # ---------------- compose room: base + independent decoration layers
    def blank() -> Cv:
        b = Cv(ROOM_W, ROOM_H, P)
        return b

    base = blank()
    rng = np.random.default_rng(5)
    for y in range(WALL_H, ROOM_H, 16):
        for x in range(0, ROOM_W, 16):
            v = int(rng.choice(4, p=[0.55, 0.2, 0.15, 0.1]))
            base.paste(floors[v], x, y)
    for x in range(0, ROOM_W, 16):
        base.paste(walls[(x // 16) % 3 == 2 and 1 or 0], x, 0)
    # contact shadow line where wall meets floor
    sh = blank(); sh.put(sh.rect(0, WALL_H, ROOM_W, 2), "outline", 70)
    base.paste(sh, 0, 0)   # blend (put() would overwrite the floor with a translucent pixel)
    base.paste(win, *LAYOUT["window"])
    base.paste(wlight, *LAYOUT["window_light"])
    base.paste(parts["clock"], *LAYOUT["clock"])
    rx, ry, rw, rh = LAYOUT["rug"]
    base.paste(nine_slice(parts["rug_9slice"], rw, rh), rx, ry)

    layers: dict[str, Cv] = {}
    L = blank(); L.paste(parts["plant_tall"], *LAYOUT["plant_tall"]); L.paste(parts["plant_small"], *LAYOUT["plant_small"]); layers["plants"] = L
    L = blank(); L.paste(parts["coffee_bar"], *LAYOUT["coffee_bar"]); layers["coffee_bar"] = L
    L = blank(); L.paste(parts["cat_tree"], *LAYOUT["cat_tree"]); layers["cat_tree"] = L
    L = blank(); L.paste(neon[0], *LAYOUT["neon_sign"]); layers["neon_sign"] = L
    L = blank(); L.paste(parts["bookshelf"], *LAYOUT["bookshelves"]); layers["bookshelves"] = L

    # workstations (3 preview seats: gemini / chatgpt / claude), active monitor frame 1
    names = ["gemini", "chatgpt", "claude"]
    seats = blank()
    char_sources = {}
    for i, (sx, sy) in enumerate(LAYOUT["seats"]):
        ws = Cv(48, 48, P)
        ws.paste(parts["chair_back"], 0, 0)
        ch = load_char_frame(names[i], 4)  # typing f4
        char_sources[names[i]] = "characters/" + names[i] + "_strip.png" if ch is not None else "placeholder"
        if ch is None:
            ch = placeholder_char(names[i])
        chcv = Cv(32, 32, P); chcv.a = np.asarray(ch).copy()
        ws.paste(chcv, 8, 0)
        ws.paste(parts["desk"], 0, 0)
        ws.paste(mons[1 + i % 3], 0, 0)
        seats.paste(ws, sx, sy)

    # ---- dynamic-seat check: 6 seats (2 rows, cyclic Gemini/ChatGPT/Claude), all decor ON
    def seat_layer(n: int, frame_of=lambda i: 4 + (i % 4)) -> Cv:
        lay = blank()
        cols = LAYOUT["seats"]
        order = []
        for i in range(n):
            row, col = divmod(i, 3)
            order.append((cols[col][0], cols[col][1] + row * 36, i))
        for sx, sy, i in sorted(order, key=lambda t: t[1]):   # y-sort back-to-front
            nm = names[i % 3]
            w2 = Cv(48, 48, P)
            w2.paste(parts["chair_back"], 0, 0)
            chi = load_char_frame(nm, frame_of(i)) or placeholder_char(nm)
            cc = Cv(32, 32, P); cc.a = np.asarray(chi).copy()
            w2.paste(cc, 8, 0)
            w2.paste(parts["desk"], 0, 0)
            w2.paste(mons[0 if i % 4 == 3 else 1 + i % 3], 0, 0)
            lay.paste(w2, sx, sy)
        return lay
    six = blank(); six.paste(base, 0, 0)
    for k in ("bookshelves", "neon_sign", "coffee_bar"):
        six.paste(layers[k], 0, 0)
    pb = blank(); pb.paste(parts["plant_tall"], *LAYOUT["plant_tall"]); six.paste(pb, 0, 0)
    six.paste(seat_layer(6), 0, 0)
    fr = blank(); fr.paste(parts["plant_small"], *LAYOUT["plant_small"]); fr.paste(parts["cat_tree"], *LAYOUT["cat_tree"]); six.paste(fr, 0, 0)
    os.makedirs(PREV, exist_ok=True)
    six.img().resize((ROOM_W * 4, ROOM_H * 4), Image.NEAREST).save(os.path.join(PREV, f"room_{theme}_6seats@4x.png"))

    room_dir = os.path.join(fdir, "room")
    save(base.img(), os.path.join(room_dir, "room_base.png"), preview4x=False)
    for k, L in layers.items():
        save(L.img(), os.path.join(room_dir, f"layer_{k}.png"), preview4x=False)
    save(seats.img(), os.path.join(room_dir, "layer_seats_preview.png"), preview4x=False)

    # full composite in depth order (back-wall decor -> seats -> floor decor in front)
    full = blank()
    full.paste(base, 0, 0)
    for k in ("bookshelves", "neon_sign", "coffee_bar"):
        full.paste(layers[k], 0, 0)
    plants_back = blank(); plants_back.paste(parts["plant_tall"], *LAYOUT["plant_tall"])
    full.paste(plants_back, 0, 0)
    full.paste(seats, 0, 0)
    front = blank(); front.paste(parts["plant_small"], *LAYOUT["plant_small"]); front.paste(parts["cat_tree"], *LAYOUT["cat_tree"])
    full.paste(front, 0, 0)
    os.makedirs(PREV, exist_ok=True)
    full.img().save(os.path.join(PREV, f"room_{theme}.png"))
    full.img().resize((ROOM_W * 4, ROOM_H * 4), Image.NEAREST).save(os.path.join(PREV, f"room_{theme}@4x.png"))
    # bare room (all decorations OFF) to prove layer independence
    bare = blank(); bare.paste(base, 0, 0); bare.paste(seats, 0, 0)
    bare.img().resize((ROOM_W * 4, ROOM_H * 4), Image.NEAREST).save(os.path.join(PREV, f"room_{theme}_bare@4x.png"))

    # ---------------- palette audit (opaque RGB + overlay RGB) per theme
    allowed = {hx(v) for v in P.values()}
    used = set()
    files = [os.path.join(dp, f) for d in (tdir, fdir) for dp, _, fs in os.walk(d) for f in fs if f.endswith(".png") and "@4x" not in f and not f.startswith("room")]
    files = [f for f in files if "/room/" not in f]
    for f in files:
        a = np.asarray(Image.open(f).convert("RGBA")).reshape(-1, 4)
        a = a[a[:, 3] > 0]
        used |= {tuple(int(v) for v in px[:3]) for px in np.unique(a, axis=0)}
    stray = used - allowed
    assert not stray, f"{theme}: off-palette colours {sorted(stray)[:8]}"
    return dict(colours=len(used), char_sources=char_sources, files=sorted(os.path.relpath(f, ROOT) for f in files))


def write_manifest(results: dict):
    mpath = os.path.join(ROOT, "manifest.json")
    man = {}
    if os.path.exists(mpath):
        try:
            with open(mpath) as fh:
                man = json.load(fh)
        except json.JSONDecodeError:
            man = {}
    man["tiles_furniture"] = {
        "owner": "game-art-director",
        "unit_px": 16,
        "scale_authored": 1,
        "preview_scale": 4,
        "themes": list(THEMES.keys()),
        "palettes": THEMES,
        "palette_colours_used": {t: r["colours"] for t, r in results.items()},
        "room": {
            "size_px": [ROOM_W, ROOM_H],
            "wall_height_px": WALL_H,
            "files": "furniture/<theme>/room/room_base.png + layer_<decor>.png (same size, stack in order)",
            "stack_order_back_to_front": ["room_base", "layer_bookshelves", "layer_neon_sign", "layer_coffee_bar",
                                          "layer_plants (plant_tall)", "SEATS (y-sorted)", "layer_plants (plant_small)", "layer_cat_tree"],
            "decoration_layers": DECOR_LAYERS,
            "layout_px": {k: v for k, v in LAYOUT.items()},
            "seat_grid": {"first_row_y": 60, "row_step_y": 36, "col_x": [44, 92, 140], "note": "seats beyond 3 continue at y+36; y-sort rows back-to-front"},
        },
        "tiles": {
            "floor_strip.png": {"frame": [16, 16], "frames": 4, "note": "variants; weight ~[.55,.2,.15,.1]"},
            "wall_strip.png": {"frame": [16, 48], "frames": 2, "note": "wall column incl. baseboard rows 44-47"},
            "window.png": {"size": [32, 32]},
            "window_light.png": {"size": [64, 48], "alpha_overlay": True, "anchor": "window.x+4, y=48 (floor line)"},
        },
        "workstation": {
            "canvas": [48, 48],
            "layers_back_to_front": ["chair_back.png", "character cell 32x32 @ (8,0)", "desk.png", "monitors_strip.png[frame]"],
            "desk_top_rows": [26, 30],
            "character_cell_offset": [8, 0],
            "monitors_strip.png": {"frame": [48, 48], "frames": {"idle": [0], "active": [1, 2, 3]}, "fps_active": 6,
                                   "note": "monitor backs face viewer; active frames carry alpha light-spill onto the character/desk"},
        },
        "sprites": {
            "bookshelf.png": [32, 48], "plant_tall.png": [16, 32], "plant_small.png": [16, 24],
            "coffee_bar.png": [32, 40], "cat_tree.png": [24, 48], "clock.png": [16, 16],
            "rug_9slice.png": {"size": [48, 48], "slice": 16},
            "neon_sign_strip.png": {"frame": [32, 16], "frames": 3, "anim": "0,0,0,1,0,2 @ 8fps (flicker)"},
        },
        "previews": [f"preview/room_{t}@4x.png" for t in THEMES] + [f"preview/room_{t}_bare@4x.png" for t in THEMES],
        "character_sources_in_previews": {t: r["char_sources"] for t, r in results.items()},
        "generator": "tools/gen_office.py",
    }
    with open(mpath, "w") as fh:
        json.dump(man, fh, indent=2)


if __name__ == "__main__":
    res = {t: build_theme(t) for t in THEMES}
    write_manifest(res)
    for t, r in res.items():
        print(f"{t}: {r['colours']} colours, chars={r['char_sources']}")
