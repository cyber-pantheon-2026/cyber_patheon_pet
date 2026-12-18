#!/usr/bin/env python3
"""Cyber Pantheon Office — seated Q-chibi pixel sprites (procedural, hard-edged).

Contract (see assets_handoff/manifest.json -> "characters"):
  * 32x32 cells, front view, seated behind a desk whose top edge is y=26.
  * Strip = 10 frames: idle 0-3, typing 4-7, thinking 8-9  -> 320x32 PNG.
  * Light from top-left, dark plum outline (no pure black), <=32 colours/sprite.
  * Author at 1x; previews are nearest-neighbour x4 only.

All shapes are drawn with PIL's aliased primitives into boolean masks, then
flat-filled with auto top-left highlight / bottom-right shadow and a final
silhouette outline -> zero anti-aliasing.

Usage: python3 gen_characters.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "characters"
PREV = HERE.parent / "preview"
S = 32
NF = 10
OUTLINE = (46, 26, 52)
DESK_Y = 26

# ------------------------------------------------------------------ masks
def mk(fn) -> np.ndarray:
    im = Image.new("L", (S, S), 0)
    fn(ImageDraw.Draw(im))
    return np.asarray(im) > 0


def ell(x0, y0, x1, y1):
    return mk(lambda d: d.ellipse((x0, y0, x1, y1), fill=255))


def rect(x0, y0, x1, y1):
    return mk(lambda d: d.rectangle((x0, y0, x1, y1), fill=255))


def poly(*pts):
    return mk(lambda d: d.polygon(list(pts), fill=255))


def px(*pts):
    m = np.zeros((S, S), bool)
    for x, y in pts:
        if 0 <= x < S and 0 <= y < S:
            m[y, x] = True
    return m


def shift(m, dx, dy):
    o = np.zeros_like(m)
    ys, yd = (slice(0, S - dy), slice(dy, S)) if dy >= 0 else (slice(-dy, S), slice(0, S + dy))
    xs, xd = (slice(0, S - dx), slice(dx, S)) if dx >= 0 else (slice(-dx, S), slice(0, S + dx))
    o[yd, xd] = m[ys, xs]
    return o


def dil4(m):
    return m | shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1)


def mirror(m):
    return m[:, ::-1]


# ---------------------------------------------------------------- canvas
class Canvas:
    def __init__(self):
        self.rgba = np.zeros((S, S, 4), np.uint8)
        self.post = []  # (mask, colour) painted after the silhouette outline (floating FX)

    @property
    def alpha(self):
        return self.rgba[..., 3] > 0

    def put(self, m, col):
        if m.any():
            self.rgba[m] = (*col, 255)

    def paint(self, m, base, hl=None, sh=None, sh2=None, edge=None, ramp=None):
        """Flat fill + auto shading. `ramp(y)->colour` overrides base per row."""
        if not m.any():
            return
        if edge is not None:
            ring = dil4(m) & ~m & self.alpha
            self.put(ring, edge)
        if ramp is not None:
            for y in range(S):
                row = np.zeros_like(m); row[y] = m[y]
                self.put(row, ramp(y))
        else:
            self.put(m, base)
        if hl is not None:
            self.put(m & ~shift(m, 1, 1) & shift(m, 0, 1) | (m & ~shift(m, 0, 1)), hl) if False else \
                self.put(m & ~shift(m, 1, 1), hl)
        if sh is not None:
            self.put(m & ~shift(m, -1, -1), sh)
        if sh2 is not None:
            self.put(m & ~shift(m, -2, -2) & shift(m, -1, -1), sh2)

    def outline(self, col=OUTLINE):
        ring = dil4(self.alpha) & ~self.alpha
        self.put(ring, col)


def mix(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def dk(c, f=0.72):
    return tuple(int(v * f) for v in c)


def lt(c, f=0.35):
    return mix(c, (255, 255, 255), f)


# ------------------------------------------------------------ shared body
SKIN = (255, 228, 212)
SKIN_SH = (238, 184, 170)
BLUSH = (246, 150, 160)
MOUTH = (176, 74, 92)
WHITE = (252, 250, 246)


def face_mask(dy):
    return ell(8, 7 + dy, 23, 20 + dy)


def draw_eyes(c: Canvas, dy, iris, iris_r=None, mode="open", lash=OUTLINE):
    """mode: open | blink | down | up.  iris = viewer-left eye colour."""
    iris_r = iris_r or iris
    for x0, col, outward in ((11, iris, -1), (18, iris_r, 1)):
        y = 13 + dy
        xo = x0 + (0 if outward < 0 else 2)
        if mode == "blink":
            c.put(rect(x0, y + 2, x0 + 2, y + 2), lash)
            c.put(px((x0 - 1 if outward < 0 else x0 + 3, y + 1)), lash)
            continue
        top = y + (1 if mode == "down" else 0)
        c.put(rect(x0, top, x0 + 2, top), lash)
        c.put(px((x0 - 1 if outward < 0 else x0 + 3, top)), lash)
        if mode == "down":
            c.put(rect(x0, top + 1, x0 + 2, top + 2), dk(col, 0.8))
            c.put(rect(x0, top + 2, x0 + 2, top + 2), col)
            continue
        if mode == "up":
            c.put(rect(x0, top + 1, x0 + 2, top + 2), dk(col, 0.75))
            c.put(px((x0 + (0 if outward < 0 else 2), top + 1)), WHITE)
            c.put(rect(x0, top + 3, x0 + 2, top + 3), lt(col, 0.25))
            continue
        c.put(rect(x0, top + 1, x0 + 2, top + 1), dk(col, 0.62))
        c.put(rect(x0, top + 2, x0 + 2, top + 2), col)
        c.put(rect(x0, top + 3, x0 + 2, top + 3), lt(col, 0.35))
        c.put(px((x0 + (0 if outward < 0 else 2), top + 1), (x0 + (0 if outward < 0 else 2), top + 2)), WHITE)


def draw_face(c: Canvas, dy, eyes, iris, iris_r=None, mouth="smile"):
    c.paint(rect(14, 19 + dy, 17, 21 + dy), SKIN, sh=SKIN_SH)          # neck
    c.put(rect(14, 20 + dy, 17, 20 + dy), SKIN_SH)
    c.paint(face_mask(dy), SKIN, sh=SKIN_SH)
    draw_eyes(c, dy, iris, iris_r, eyes)
    c.put(px((11, 18 + dy), (12, 18 + dy), (19, 18 + dy), (20, 18 + dy)), BLUSH)
    if mouth == "smile":
        c.put(px((15, 18 + dy), (16, 18 + dy)), MOUTH)
    elif mouth == "open":
        c.put(px((15, 18 + dy), (16, 18 + dy)), MOUTH)
        c.put(px((15, 19 + dy), (16, 19 + dy)), (226, 120, 130))
    elif mouth == "hmm":
        c.put(px((16, 18 + dy), (17, 18 + dy)), MOUTH)


def torso_mask(dy):
    return ell(9, 20 + dy, 22, 28 + dy) | rect(9, 24 + dy, 22, 31)


def arm_masks(pose, dy, frame):
    """Return list of (sleeve_mask, hand_mask) for viewer-left, viewer-right arms."""
    out = []
    for side in (0, 1):
        # build for viewer-left, mirror for right
        if pose == "idle":
            sl = poly((9, 22 + dy), (11, 22 + dy), (12, 25), (9, 25)) | ell(8, 21 + dy, 11, 24 + dy)
            hd = rect(11, 24, 13, 25)
        elif pose == "type":
            up = (frame + side) % 2 == 0
            hy = 23 if up else 24
            sl = poly((9, 22 + dy), (11, 22 + dy), (12, hy + 1), (9, hy + 1)) | ell(8, 21 + dy, 11, 24 + dy)
            hd = rect(11, hy, 13, hy + 1)
        else:  # think: viewer-left hand to chin, right stays
            if side == 0:
                sl = poly((8, 22 + dy), (11, 22 + dy), (13, 21 + dy), (12, 24 + dy), (9, 25)) | ell(8, 21 + dy, 11, 24 + dy)
                hd = rect(12, 19 + dy, 14, 21 + dy)
            else:
                sl = poly((9, 22 + dy), (11, 22 + dy), (12, 25), (9, 25)) | ell(8, 21 + dy, 11, 24 + dy)
                hd = rect(11, 24, 13, 25)
        if side == 1:
            sl, hd = mirror(sl), mirror(hd)
        out.append((sl, hd))
    return out


# --------------------------------------------------------------- frames
FRAMES = [
    # pose, dy, eyes, mouth
    ("idle", 0, "open", "smile"),
    ("idle", 0, "open", "smile"),
    ("idle", 1, "open", "smile"),
    ("idle", 1, "blink", "smile"),
    ("type", 0, "down", "smile"),
    ("type", 1, "down", "smile"),
    ("type", 0, "down", "smile"),
    ("type", 1, "down", "smile"),
    ("think", 0, "up", "hmm"),
    ("think", 1, "up", "hmm"),
]


def bangs_mask(dy, profile, x0=8, top=4):
    m = ell(7, top + dy, 24, 18 + top - 4 + dy) & rect(0, 0, 31, 10 + dy)
    for i, b in enumerate(profile):
        m |= rect(x0 + i, 8 + dy, x0 + i, b + dy)
    return m


def shine(c, dy, col):
    """Anime 'angel ring' hair gloss arc."""
    c.put(px((10, 7 + dy), (11, 6 + dy), (12, 6 + dy), (19, 6 + dy), (20, 6 + dy), (21, 7 + dy)), col)


def side_locks(dy, y1=21, wave=False):
    l = poly((7, 9 + dy), (9, 9 + dy), (9, 16 + dy), (8, y1 + dy), (7, y1 - 2 + dy))
    return l | mirror(l)


# ============================================================= characters
def gemini(c: Canvas, f, pal_override=None):
    pose, dy, eyes, mouth = FRAMES[f]
    P = dict(
        h_top=(150, 166, 240), h_mid=(186, 160, 236), h_low=(240, 168, 214),
        h_sh=(110, 108, 196), h_hl=(222, 226, 255),
        cloth=(50, 52, 112), cloth_sh=(34, 34, 80), cloth_hl=(84, 88, 160),
        frill=WHITE, frill_sh=(206, 202, 232), sash=(196, 168, 240),
        gold=(246, 214, 128), gold_sh=(196, 150, 72), star=WHITE,
        ear_in=(250, 182, 210), iris=(240, 104, 150), iris_r=(236, 170, 56),
    )
    if pal_override:
        P.update(pal_override)
    ramp = lambda y: P["h_top"] if y < 13 + dy else (P["h_mid"] if y < 21 + dy else P["h_low"])
    accessories = pal_override is None or pal_override.get("_accessories", False)
    # back hair (long, wide, wavy ends)
    back = ell(5, 5 + dy, 26, 20 + dy) | poly((5, 12 + dy), (26, 12 + dy), (28, 31), (3, 31))
    back &= ~(px(*[(3 + k, 31 - (k % 3 == 0)) for k in range(0)]))
    c.paint(back, None, ramp=ramp, sh=P["h_sh"])
    if accessories:
        # side buns
        for bx in (6, 22):
            c.paint(ell(bx, 4 + dy, bx + 3, 7 + dy), P["h_top"], hl=P["h_hl"], sh=P["h_sh"])
        # cat ears
        earL = poly((8, 7 + dy), (9, 1 + dy), (13, 5 + dy))
        c.paint(earL | mirror(earL), P["h_top"], sh=P["h_sh"])
        inL = poly((9, 6 + dy), (9, 3 + dy), (11, 5 + dy))
        c.put(inL | mirror(inL), P["ear_in"])
    # torso: navy halter top with white collar diamond, frilly white off-shoulder sleeves
    c.paint(torso_mask(dy), P["cloth"], hl=P["cloth_hl"], sh=P["cloth_sh"])
    c.put(poly((14, 21 + dy), (17, 21 + dy), (15, 25 + dy), (16, 25 + dy)) | rect(15, 21 + dy, 16, 25 + dy), P["frill"])
    if accessories:
        c.put(px((15, 23 + dy), (16, 23 + dy)), P["gold"])
        c.put(px((15, 24 + dy), (16, 24 + dy)), P["gold_sh"])
    for sl, hd in arm_masks(pose, dy, f):
        c.paint(sl, P["frill"], sh=P["frill_sh"])
        c.paint(hd, SKIN, sh=SKIN_SH, edge=None)
    c.put(rect(9, 26, 22, 27), P["sash"])
    draw_face(c, dy, eyes, P["iris"], P["iris_r"], mouth)
    # front hair
    c.paint(bangs_mask(dy, [12, 13, 11, 12, 13, 12, 11, 12, 11, 12, 13, 12, 11, 13, 12, 12], top=5), None,
            ramp=ramp, hl=P["h_hl"], sh=P["h_sh"], edge=P["h_sh"])
    shine(c, dy, P["h_hl"])
    c.paint(side_locks(dy), None, ramp=ramp, sh=P["h_sh"], edge=P["h_sh"])
    if accessories:
        # star hairpin (viewer-right) + FLOATING champagne-gold star tiara (1px gap above hair)
        c.put(px((22, 8 + dy), (21, 9 + dy), (22, 9 + dy), (23, 9 + dy), (22, 10 + dy)), P["star"])
        # FLOATING tiara: drawn after the outline pass so a clear row separates it from the hair
        ty = 1 + dy
        c.post += [(rect(12, ty + 1, 19, ty + 1), P["gold_sh"]),
                   (rect(13, ty + 1, 18, ty + 1), P["gold"]),
                   (px((12, ty), (14, ty), (15, ty - 1), (16, ty - 1), (15, ty), (16, ty), (17, ty), (19, ty)), P["gold"]),
                   (px((15, ty), (16, ty)), (255, 246, 214))]


def chatgpt(c: Canvas, f):
    pose, dy, eyes, mouth = FRAMES[f]
    hair, h_sh, h_hl = (246, 244, 252), (196, 192, 220), (255, 255, 255)
    wing, wing_sh, bone = (244, 242, 252), (210, 206, 232), (158, 152, 196)
    silver, silver_sh = (190, 196, 216), (124, 126, 160)
    ivory, ivory_sh, ivory_hl = (250, 244, 228), (214, 202, 178), (255, 252, 242)
    gold = (232, 196, 120)
    iris = (150, 128, 214)
    flap = 1 if f in (1, 2, 5, 6, 9) else 0
    # wings (behind everything): bat/dragon wing, top bone arm + scalloped membrane
    wy = dy - flap
    mem = poly((10, 19 + dy), (7, 12 + wy), (4, 6 + wy), (1, 2 + wy), (0, 10 + wy), (2, 12 + wy),
               (0, 17 + wy), (3, 17 + wy), (2, 22 + wy), (6, 21 + dy), (9, 24 + dy))
    c.paint(mem | mirror(mem), wing, sh=wing_sh)
    def bones(d):
        d.line((10, 19 + dy, 7, 12 + wy, 4, 6 + wy, 1, 2 + wy), fill=255, width=1)
        d.line((4, 6 + wy, 1, 10 + wy), fill=255)
        d.line((4, 7 + wy, 2, 16 + wy), fill=255)
        d.line((5, 9 + wy, 3, 21 + wy), fill=255)
    bl = mk(bones)
    c.put(bl | mirror(bl), bone)
    # back hair long straight
    back = ell(6, 4 + dy, 25, 20 + dy) | poly((6, 12 + dy), (25, 12 + dy), (26, 31), (5, 31))
    c.paint(back, hair, sh=h_sh, edge=(150, 144, 184))
    # torso: ivory dress, high collar, gold/pearl brooch
    c.paint(torso_mask(dy), ivory, hl=ivory_hl, sh=ivory_sh)
    c.put(rect(14, 21 + dy, 17, 21 + dy), ivory_sh)
    c.put(px((15, 23 + dy), (16, 23 + dy)), gold)
    c.put(px((15, 24 + dy), (16, 24 + dy)), (220, 226, 246))
    for sl, hd in arm_masks(pose, dy, f):
        c.paint(sl, ivory, sh=ivory_sh)
        c.paint(hd, SKIN, sh=SKIN_SH)
    # elf ears
    el = poly((8, 12 + dy), (5, 11 + dy), (8, 15 + dy))
    c.paint(el | mirror(el), SKIN, sh=SKIN_SH)
    draw_face(c, dy, eyes, iris, iris, mouth)
    # front hair: centre-parted
    c.paint(bangs_mask(dy, [13, 12, 11, 11, 10, 10, 9, 9, 9, 9, 10, 10, 11, 11, 12, 13]), hair,
            hl=h_hl, sh=h_sh, edge=h_sh)
    c.put(px((15, 5 + dy), (16, 6 + dy), (16, 7 + dy)), h_sh)  # centre parting
    c.paint(side_locks(dy, 22), hair, sh=h_sh, edge=h_sh)
    # silver ringed horns: 2px-thick, sweeping up/outward then hooking in at the tip
    horn = px((9, 6 + dy), (10, 6 + dy), (11, 6 + dy), (8, 5 + dy), (9, 5 + dy), (10, 5 + dy),
              (7, 4 + dy), (8, 4 + dy), (9, 4 + dy), (6, 3 + dy), (7, 3 + dy), (8, 3 + dy),
              (6, 2 + dy), (7, 2 + dy), (6, 1 + dy), (7, 1 + dy), (7, 0 + dy))
    c.paint(horn | mirror(horn), silver, sh=silver_sh, edge=(96, 92, 130))
    rings = px((9, 5 + dy), (10, 5 + dy), (7, 3 + dy), (8, 3 + dy), (6, 1 + dy))
    c.put(rings | mirror(rings), silver_sh)


def claude(c: Canvas, f):
    pose, dy, eyes, mouth = FRAMES[f]
    hair, h_sh, h_hl = (218, 110, 58), (166, 70, 40), (246, 156, 92)
    veil, veil_sh, lace = (246, 238, 220), (214, 200, 176), (226, 182, 92)
    ivory, ivory_sh = (250, 244, 230), (216, 204, 182)
    corset, corset_hl = (52, 40, 52), (88, 72, 86)
    ribbon = (40, 30, 42)
    gold, gold_sh = (240, 198, 92), (190, 136, 56)
    petal, petal_sh, seed = (252, 200, 56), (226, 150, 30), (122, 70, 34)
    iris = (226, 150, 52)
    # veil: sheer ivory behind hair, wider than shoulders, gold lace edge
    v = ell(5, 3 + dy, 26, 18 + dy) | poly((5, 10 + dy), (26, 10 + dy), (29, 31), (2, 31))
    c.paint(v, veil, sh=veil_sh)
    edge = v & ~shift(v, 1, 0) | v & ~shift(v, -1, 0)
    c.put(edge & (np.indices((S, S))[0] % 2 == 0) & (np.indices((S, S))[0] > 10 + dy), lace)
    # back hair: long wavy terracotta
    back = ell(6, 5 + dy, 25, 20 + dy) | poly((6, 12 + dy), (25, 12 + dy), (27, 31), (4, 31))
    c.paint(back, hair, sh=h_sh)
    wav = px(*[(5 + (y % 2), y) for y in range(16 + dy, 31, 3)]) | px(*[(26 - (y % 2), y) for y in range(16 + dy, 31, 3)])
    c.put(wav, h_sh)
    # torso: ivory blouse/capelet, black corset from y24, black ribbon bow at collar
    c.paint(torso_mask(dy), ivory, sh=ivory_sh)
    c.paint(rect(11, 24 + dy, 20, 31) & torso_mask(dy), corset, hl=corset_hl)
    c.put(px((15, 25 + dy), (16, 25 + dy)), gold)
    c.put(px((14, 21 + dy), (17, 21 + dy), (15, 22 + dy), (16, 22 + dy), (13, 21 + dy), (18, 21 + dy),
             (15, 23 + dy), (16, 23 + dy)), ribbon)
    c.put(px((15, 21 + dy), (16, 21 + dy)), gold)
    for sl, hd in arm_masks(pose, dy, f):
        c.paint(sl, ivory, sh=ivory_sh)
        c.paint(hd, SKIN, sh=SKIN_SH)
    draw_face(c, dy, eyes, iris, iris, mouth)
    c.paint(bangs_mask(dy, [13, 12, 12, 11, 12, 10, 11, 12, 11, 10, 12, 11, 12, 12, 13, 13]), hair,
            hl=h_hl, sh=h_sh, edge=h_sh)
    shine(c, dy, h_hl)
    c.paint(side_locks(dy, 22), hair, sh=h_sh, edge=h_sh)
    # gold-laced veil crown band
    c.put(px(*[(x, 5 + dy) for x in range(11, 21, 2)]), lace)
    # sunflower starburst hairpiece (viewer-right, top)
    cx, cy = 22, 6 + dy
    pet = px((cx, cy - 2), (cx - 2, cy), (cx + 2, cy), (cx, cy + 2), (cx - 1, cy - 1), (cx + 1, cy - 1),
             (cx - 1, cy + 1), (cx + 1, cy + 1), (cx - 2, cy - 2), (cx + 2, cy - 2), (cx - 2, cy + 2), (cx + 2, cy + 2))
    c.put(pet, petal)
    c.put(px((cx + 1, cy + 1), (cx + 2, cy + 2), (cx, cy + 2)), petal_sh)
    c.put(px((cx, cy), (cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)), seed)


SUBAGENT_SWAPS = {
    "slate": dict(h_top=(120, 140, 170), h_mid=(104, 124, 156), h_low=(90, 108, 140), h_sh=(66, 78, 110),
                  h_hl=(170, 188, 214), cloth=(60, 70, 92), cloth_sh=(42, 48, 66), cloth_hl=(90, 102, 130),
                  frill=(222, 226, 236), frill_sh=(168, 176, 196), sash=(92, 196, 200),
                  iris=(80, 180, 196), iris_r=(80, 180, 196)),
    "mint": dict(h_top=(122, 200, 170), h_mid=(104, 184, 160), h_low=(90, 166, 150), h_sh=(58, 120, 116),
                 h_hl=(190, 238, 214), cloth=(46, 84, 92), cloth_sh=(30, 58, 66), cloth_hl=(72, 118, 126),
                 frill=(236, 246, 240), frill_sh=(176, 204, 196), sash=(246, 206, 120),
                 iris=(70, 160, 130), iris_r=(70, 160, 130)),
    "coral": dict(h_top=(236, 140, 120), h_mid=(226, 124, 110), h_low=(214, 110, 104), h_sh=(160, 72, 76),
                  h_hl=(252, 196, 176), cloth=(86, 56, 74), cloth_sh=(60, 38, 54), cloth_hl=(120, 84, 104),
                  frill=(250, 240, 234), frill_sh=(214, 192, 190), sash=(120, 196, 210),
                  iris=(190, 90, 90), iris_r=(190, 90, 90)),
}


def subagent(variant):
    return lambda c, f: gemini(c, f, SUBAGENT_SWAPS[variant])


CHARS = {
    "gemini": gemini,
    "chatgpt": chatgpt,
    "claude": claude,
    "subagent": subagent("slate"),
    "subagent_mint": subagent("mint"),
    "subagent_coral": subagent("coral"),
}


# ------------------------------------------------------------------ build
def render_strip(fn) -> Image.Image:
    strip = Image.new("RGBA", (S * NF, S), (0, 0, 0, 0))
    for f in range(NF):
        c = Canvas()
        fn(c, f)
        c.outline()
        for m, col in c.post:
            c.put(m, col)
        strip.paste(Image.fromarray(c.rgba), (f * S, 0))
    return strip


def x4(im, k=4):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


def count_colours(im):
    a = np.asarray(im)
    op = a[a[..., 3] > 0][:, :3]
    return len({tuple(p) for p in op})


def preview_sheet(strips: dict[str, Image.Image]):
    k = 4
    pad = 8
    labels_h = 0
    bg_a, bg_b = (58, 48, 66), (66, 56, 76)
    Wd = S * NF * k + pad * 2
    Ht = (S * k + pad) * len(strips) + pad
    sheet = Image.new("RGBA", (Wd, Ht), bg_a)
    d = ImageDraw.Draw(sheet)
    # checker per cell + desk-line guide (desk front overlay to show occlusion)
    for r, (name, st) in enumerate(strips.items()):
        y0 = pad + r * (S * k + pad)
        for f in range(NF):
            x0 = pad + f * S * k
            d.rectangle((x0, y0, x0 + S * k - 1, y0 + S * k - 1), fill=bg_b if (f + r) % 2 else bg_a)
        sheet.alpha_composite(x4(st, k), (pad, y0))
        # desk front mock (rows >= DESK_Y) so QA sees the seated read
        for f in range(NF):
            x0 = pad + f * S * k
            d.rectangle((x0 + 2 * k, y0 + DESK_Y * k, x0 + 30 * k - 1, y0 + S * k - 1), fill=(150, 100, 66, 255))
            d.rectangle((x0 + 2 * k, y0 + DESK_Y * k, x0 + 30 * k - 1, y0 + (DESK_Y + 1) * k - 1), fill=(196, 140, 92, 255))
    return sheet


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    PREV.mkdir(parents=True, exist_ok=True)
    strips = {}
    meta = {
        "cell": [S, S], "frames": NF, "desk_top_y": DESK_Y, "anchor": "cell centre x=16; rows >= desk_top_y are hidden by desk front",
        "layering": ["chair", "character", "desk+monitor"],
        "animations": {
            "idle": {"from": 0, "to": 3, "fps": 4, "loop": True},
            "typing": {"from": 4, "to": 7, "fps": 8, "loop": True},
            "thinking": {"from": 8, "to": 9, "fps": 2, "loop": True},
        },
        "sprites": {},
    }
    for name, fn in CHARS.items():
        st = render_strip(fn)
        st.save(OUT / f"{name}_strip.png")
        x4(st).save(OUT / f"{name}_strip@4x.png")
        strips[name] = st
        meta["sprites"][name] = {
            "file": f"characters/{name}_strip.png", "file_4x": f"characters/{name}_strip@4x.png",
            "colours": count_colours(st),
            "role": "subagent" if name.startswith("subagent") else "lead",
        }
    (OUT / "characters.json").write_text(json.dumps(meta, indent=2))
    preview_sheet(strips).save(PREV / "characters_sheet@4x.png")
    zoom = Image.new("RGBA", (S * 4, S * 2), (58, 48, 66, 255))
    for i, n in enumerate(["gemini", "chatgpt", "claude", "subagent"]):
        zoom.alpha_composite(strips[n].crop((0, 0, S, S)), (i * S, 0))
        zoom.alpha_composite(strips[n].crop((S * 8, 0, S * 9, S)), (i * S, S))
    x4(zoom, 10).save(PREV / "characters_zoom@10x.png")
    for n, m in meta["sprites"].items():
        print(n, m["colours"], "colours")


if __name__ == "__main__":
    main()
