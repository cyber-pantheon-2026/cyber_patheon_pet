# Cyber Pantheon Office v2: Pixel Office Simulation Spec

**Owner:** web-art-director (vfx/ and this spec) · **Consumers:** Web Dev / Tech Support (program/office_plugin/ui)
**Built on:** characters/ (thumb-artist) · tiles/ and furniture/ (game-art-director) · manifest.json
**Live mock:** [preview/mock.html](preview/mock.html). It opens from disk and is self-contained (114 KB, all data URIs). It uses the real sprites and a **real** `refresh_office_state` snapshot captured from `collector.py` (local_sqlite source). Screenshots: `preview/mock_grid.png`, `preview/mock_sheet.png`, `preview/mock_sheet_charts.png`.
Rebuild: `python3 tools/gen_vfx.py && python3 tools/build_mock.py`. The mock accepts query params: `?filter=all|active|workspace&open=<deptKey>&scroll=<px>`.

---

## 1. Package map (this owner)

| Path | What |
|------|------|
| `vfx/*.png` + `*@4x.png` | 16 sprite sheets at 1x, with nearest-neighbour 4x previews (§6) |
| `vfx/vfx.json` | frame metadata: frameW/H, frames, fps, anchor, blend |
| `vfx/vfx.inline.css` | **auto-generated** `:root{--vfx-*: url(data:…)}` so the single-file bundle needs no asset loader |
| `vfx/vfx.css` | sprite player, seat/VFX classes, bottom-sheet keyframes, reduced-motion |
| `tools/gen_vfx.py` | deterministic generator (PIL; hard pixels, plum outline `#2b1d2e`, light from top-left) |
| `tools/build_mock.py`, `tools/mock_template.html` | mock builder and template (reference implementation of §3–§5) |
| `preview/snapshot.sample.json` | real snapshot used by the mock |

---

## 2. Data contract: what `server/` actually returns

Source: `collector.py::_assemble_snapshot` L261-466 (local_sqlite fallback L191-258, offline L562-618). The same `structuredContent` comes from `open_office` and `refresh_office_state` (`server.py` L100-119).

```ts
interface OfficeSnapshot {
  generatedAt: string;                         // ISO, server clock
  projectId: string;
  connection: { connected: boolean; source: 'conversation_service'|'local_sqlite'|'offline';  // ← `source` is missing from app.ts's interface: add it
                lsAddress: string; error: string|null };
  kpis: { totalDepartments; runningDepartments; idleDepartments; offlineDepartments; onlineDepartments;
          activeSubagents; totalSubagents; recent24hSubagents: number };
  statusBreakdown: { RUNNING; IDLE; CANCELLING; OFFLINE: number };
  departments: Array<{
    key; name; zhName; zone; icon; accent; role: string;      // static meta (CANONICAL_DEPARTMENTS L17-82; extras L416-428)
    conversationId: string|null;                               // null ⇒ OFFLINE room
    runState: 'RUNNING'|'IDLE'|'CANCELLING'|'OFFLINE'|string;  // _normalize_run_state L115
    rawRunState: string; updateTime: string|null; summary: string /* ≤240 chars */;
    activeSubagents; totalSubagents; recent24hSubagents: number;
    subagents: Array<{ id; shortId; label; runState; updateTime: string|null }>;   // ≤12, newest first
  }>;
  subagentDistribution: Array<{ key; name; zhName; accent; active; total; recent24h; runState }>;
  activityTimeline: Array<{ id; kind:'department'|'subagent'; departmentKey; departmentName; accent; label; runState; updateTime }>; // ≤15
}
```

**Not provided:**
- **Token usage.** Neither ConversationService `ListConversations` nor `conversation_summaries.db` exposes tokens. The DB schema only has `step_count`. The UI must show `—` with a "not reported" note (§5.3) and **never invent numbers**.
- **"Thinking"** is not a server state. It's derived in the UI (§3.3).
- **Per-department workspace/project id:** `metadata.projectId` is read (L285-300) but not emitted. The Workspace filter therefore uses `conversationId != null` (§3.6), and §5.3 proposes the field.

---

## 3. Office Simulation Grid Card (1 chat = 1 department room)

### 3.1 Anatomy (top → bottom)
1. **Head:** accent pixel square + `name` (pixel font, uppercase) · `zhName · zone` (DotGothic16) · state tag (`WORKING` for RUNNING, otherwise the raw runState; colour **and** text, never colour-only).
2. **Stage:** the pixel room, a `<button>` that opens the bottom sheet. Its aria-label reads `Open {name} details: {runState}, {active} of {total} subagents active`.
3. **Description:** `role` (2-line clamp).
4. **Controls:** theme swatches (`role=radiogroup`, 3 radios: cozy_wood / cyber_violet / midnight_neon) + decoration toggles (`aria-pressed` buttons: PLANT, COFFEE, CAT, NEON, BOOKS).
5. **Foot:** `{active} ACTIVE / {total} TOTAL · +{recent24h} 24H` · `UPD {relTime(updateTime)}`.

### 3.2 Seats (dynamic = subagent count)
- **Seat 0 = department lead** (the department chat itself). Its state comes from `dept.runState`/`dept.updateTime`. It has a 6×2 px accent nameplate on the desk and always shows the **labelled** bubble.
- **Seats 1..n = subagents.** Sort `dept.subagents` RUNNING-first, then by the server order (newest). Show up to **5** (`MAX_SEATS = 6` fits the 224×144 room: 3 cols × 2 rows from `manifest.tiles_furniture.room.seat_grid`).
- **Overflow:** a `+N` plaque bottom-right, with `N = totalSubagents − shownSubagents` (e.g. Video Dev: 154 total → `+149`).
- **Character cycling:** `['gemini','chatgpt','claude'][seatIndex % 3]`. Seat 0 is Gemini, seat 1 ChatGPT, seat 2 Claude, and so on. The `subagent`, `subagent_mint` and `subagent_coral` palette swaps are reserved for an optional "beyond 6" dense mode. They're not used by default.
- **OFFLINE room** (`conversationId === null`): no seats, `filter: brightness(.45) saturate(.5)`, centred `OFFLINE` sign.

### 3.3 State → animation/VFX mapping (UI-derived)

| Source state | Rule | Character anim (strip frames) | Monitor (`monitors_strip`) | VFX | Bubble |
|---|---|---|---|---|---|
| `RUNNING`, `now − updateTime < 120 s` | **working** | `typing` f4-7 @8fps | active f1-3 @6fps | 2× `vfx-glow` backlight + `vfx-sparkles` on keyboard | `WORKING` (gear) |
| `RUNNING`, older than 120 s | **thinking** | `thinking` f8-9 @2fps | active | glow only | `THINKING` (dots fill) |
| `CANCELLING` | **thinking** (amber) | `thinking` | active | glow only | `THINKING` |
| `IDLE` | **idle** | `idle` f0-3 @4fps | idle f0 | none | lead seat only: `IDLE` (cup + steam) |

Lead seat uses the labelled bubble (`.vfx-bubble.{state}`). Subagent seats use icon bubbles (`.vfx-bubble.icon.{state}`) so 6 bubbles never collide. `WORKING_FRESH_MS = 120000` is a tunable constant. Document it in the UI tooltip ("RUNNING with no update for 2 min ⇒ thinking").

### 3.4 Render stack (per game-art-director manifest, back → front)
`room_base` → `layer_bookshelves` → neon (animated `neon_sign_strip` at `layout_px.neon_sign`, sequence 0,0,0,1,0,2 @8fps; replaces `layer_neon_sign` while animating) → `layer_coffee_bar` → `layer_plants` → **seats in row-major order (= y-sorted)** → `layer_cat_tree` → `vfx-ambient` → plaque/offline sign.

Each seat is a 48×48 workstation at `seat_grid` (`col_x = [44,92,140]`, `first_row_y = 60`, `row_step_y = 36`). Inside it, back → front:
`chair_back` → **`vfx-glow` ×2** at (7,20) and (41,20), sitting *behind* the character so the halo peeks around the monitor backs → character cell at `character_cell_offset (8,0)` → `desk` → `monitors_strip[frame]` → `vfx-sparkles` at (24,27) (the keyboard) → nameplate (21,34) → bubble (tail tip at about (12,2) for lead, (30,2) for icon).

### 3.5 Theme & decoration controls
- **Defaults per department:** orchestrator→cyber_violet, video-dev→midnight_neon, web-dev→cyber_violet, game-dev→midnight_neon, game-artist→cozy_wood, tech-support→midnight_neon, chat-handler→cozy_wood, `extra-*`→cozy_wood.
- **Default decor per theme:** cozy {plants, bookshelves, cat_tree} · violet {plants, neon_sign, coffee_bar} · neon {neon_sign, coffee_bar, plants}.
- **Persist** `{theme, deco}` per `dept.key` under `localStorage['cp-office:room:<key>']`, wrapped in try/catch because the MCP iframe may deny storage. Fall back to an in-memory map. Toggling must re-render **only that room** (§7.3).
- The letterbox (non-integer leftover width) is filled with the theme `outline` colour plus a 4px checker, so it reads as a frame rather than dead space.

### 3.6 Top Filter Bar
`[WORKSPACE n] [ACTIVE n] [ALL n]` are `aria-pressed` buttons with live counts. A summary line sits on the right: `{runningDepartments}/{totalDepartments} ROOMS RUNNING · {activeSubagents} ACTIVE / {totalSubagents} SUBAGENTS · +{recent24hSubagents} 24H`.

| Filter | Predicate (only real fields) |
|---|---|
| WORKSPACE (default) | `conversationId !== null`: the room has a live chat in the resolved project/workspace snapshot |
| ACTIVE | `runState ∈ {RUNNING, CANCELLING}` **or** `activeSubagents > 0` |
| ALL | everything, including OFFLINE placeholders |

Once the server emits `projectId` per department (§5.3), tighten WORKSPACE to `dept.projectId === snapshot.projectId`.

---

## 4. Pixel rendering rules
1. **Author and position at 1x.** The stage is a 224×144 div. All sprite coordinates are logical pixels.
2. **Integer scale only:** a `ResizeObserver` on `.stage-wrap` sets `--s = max(1, floor(width / 224))`. Then `.stage { transform: translateX(-50%) scale(var(--s)); image-rendering: pixelated; }`. Never use fractional scales on world art. Cards use `minmax(min(100%, 472px), 1fr)` so `--s ≥ 2` on desktop; the sheet hero gets `--s = 3` at 880px.
3. **Sprite player:** `.sprite` + `--sheet --fw --fh --f0 --n --fps` and `steps(var(--n))`. One keyframe (`sprite-play`) serves every strip. Neighbouring seats get negative `animation-delay`s so a room never breathes in lockstep.
4. **No AA anywhere in the world:** no `border-radius` and no `filter: blur` on stage elements. Glow comes from dithered pixels (`mix-blend-mode: screen`), not CSS shadows.
5. **UI chrome is allowed to be smooth** (sheet slide, fades). The world steps; the chrome glides.

---

## 5. Bottom-sheet modal (details · telemetry · charts · subagents)

### 5.1 Behaviour
- Native `<dialog class="sheet">` + `.sheet-panel` gives a free focus trap and Esc handling. Keep it **outside** `#root` so the 5s refresh `innerHTML` doesn't destroy it.
- **Open:** `showModal()`, focus the CLOSE button, animate `sheet-up` 380ms `cubic-bezier(.16,1,.3,1)`, backdrop fade 260ms, sections stagger 40ms (max 160ms).
- **Close:** CLOSE button / Esc (`cancel` event → `preventDefault` + animated close) / backdrop click / drag the grabber down > 90px. The close plays `sheet-down` 240ms, then `dialog.close()` on `animationend`. Return focus to the room's stage button.
- **Reduced motion:** instant open/close, no stagger, no chart growth.
- **Live refresh while open:** re-render only the sheet's dynamic text and charts in place (diff by `dept.key`). Never re-call `showModal()`.

### 5.2 Sections and exact fields

| Section | Content | Fields |
|---|---|---|
| Header | name (pixel), `zhName · zone`, state tag, CLOSE | `name, zhName, zone, runState` |
| Hero room | the same stage at integer scale (`--s` 3) | §3 |
| DETAILS | ROLE, SUMMARY, CHAT (`conversation://{conversationId}` + copy button, reusing app.ts `.copy-btn`), UPDATED (locale datetime + relative), SOURCE | `role, summary, conversationId, updateTime, connection.source, connection.lsAddress` |
| TELEMETRY | 4 pixel KPI tiles: ACTIVE SUBAGENTS · TOTAL SUBAGENTS (+ `% OF ORG` = total / kpis.totalSubagents) · LAST 24H · **TOKEN USAGE `—`** | `activeSubagents, totalSubagents, kpis.totalSubagents, recent24hSubagents` |
| CHARTS | three crisp pixel charts (§5.4) | see below |
| SUBAGENTS | rows: 24px character head (frame 0 or 4 of the strip, same cycling as seats) · label + shortId · icon bubble · relative time. Header `(listed OF total)` | `subagents[] {label, shortId, id (title), runState, updateTime}` |

### 5.3 Token usage: honest placeholder + server extension proposal
The current UI copy is: `TOKEN USAGE — Not in snapshot v1. Needs usage (spec §5.3).`

Proposed additive fields (backward-compatible; owned by Tech Support):
```py
# collector.py _load_from_local_sqlite: SELECT … step_count, workspace_uris … (both exist in conversation_summaries)
"stepCount": int,              # per department + per subagent  (available NOW from local_sqlite)
"projectId": str,              # per department (already read at L285; just emit it) → strict WORKSPACE filter
"usage": {"inputTokens": int|None, "outputTokens": int|None, "cachedTokens": int|None} | None
                               # ONLY if a sanctioned ConversationService field exists; otherwise keep None
```
When `stepCount` lands, the TOKEN tile becomes `STEPS {stepCount}` with a "tokens not reported" footnote. Render `usage` only when non-null.

### 5.4 Pixel charts (all derived from real fields)
1. **SEAT STATES (unit chart):** one 10×10 block per listed subagent, coloured by `runState` (RUN green `#3fbf6f`, IDLE slate `#7c86a0`, CANCEL amber `#f5a623`), with a legend showing counts. Header: `{subagents.length} LISTED`. It's honest about the ≤12 cap.
2. **ACTIVITY 24H (stacked-block histogram):** 12 two-hour buckets relative to `generatedAt`. Each `subagents[].updateTime` and `dept.updateTime` within 24h adds a 6px block (RUNNING ones are green, others the room accent). `1 BLOCK = ceil(max/8)`. Axis labels at −24H, −18H, −12H, −6H.
3. **ORG SUBAGENTS (√-scale bars):** `subagentDistribution` total per department on a **√ scale** (Video Dev's 154 would flatten everything else on a linear scale; the scale is labelled). The current department is filled with its `accent`, others with `--po-line-hi`. `active` is overlaid as a 2px dither stripe. Numbers are right-aligned and tabular.

All bars and columns are `div`s with integer px heights and hard edges (`shape-rendering: crispEdges` if you port to SVG). Growth animation is `steps(8)` (pixel feel) and disabled under reduced motion.

---

## 6. VFX catalog (`vfx/`)

| Sheet | Frame | Frames @fps | Anchor (in frame) | Blend | Use |
|---|---|---|---|---|---|
| `typing_sparkles_<theme>` | 16×16 | 6 @10 | bottom-centre (8,15) → keyboard | normal | working seats |
| `monitor_glow_<theme>` | 32×24 | 4 @4 (pulse .55→.8→1→.8) | centre (16,11) → monitor centre | screen | working + thinking |
| `bubble_working` / `_idle` / `_thinking` | 45/30/49 × 14 | 4 @4 / 4 @4 / 4 @3 | tail tip (5,13) | normal | lead seat, hover labels |
| `bubble_icon_working` / `_idle` / `_thinking` | 14×14 | 4 @4 / 4 @4 / 4 @3 | tail tip (5,13) | normal | subagent seats, sheet list |
| `ambient_motes_<theme>` | 64×64 tileable | 4 @2 | n/a | screen | whole-stage dust (cozy) / starlight (violet, neon) |
| `select_cursor` | 8×8 | 2 @3 | corner | normal | selected/focused room (4 rotated copies) |

Theme accent ramps (hi / mid / dark): cozy `#ffecaa / #ffc45c / #d6802e` · violet `#ecdeff / #b28cff / #7048d6` · neon `#d6ffff / #58ecff / #ff4fd8`. Bubble paper is cream `#fff4e0` with plum outline `#2b1d2e` and ink `#3a263c`. Status hues: working `#3fbf6f`, idle `#7c86a0`, thinking `#f5a623`. Every sheet uses ≤ 12 colours, and labels use a hand-drawn 3×5/5×5 pixel font baked into the PNG, so no font is needed in-world.

---

## 7. Integration into `program/office_plugin/ui`

### 7.1 Build and tokens
1. Copy `vfx/vfx.inline.css` + `vfx/vfx.css` → `ui/src/` and concatenate them before `styles.css` in `build.mjs`: `const css = [vfxInline, vfxCss, styles].join('\n')`. For character/furniture PNGs, either extend `gen_vfx.py`'s `make_inline_css()` pattern to emit `--px-<name>` vars, or use esbuild `loader: { '.png': 'dataurl' }` and import them in `app.ts`. **The bundle must stay single-file** (`server.py` L86 serves it as one resource).
2. Map chrome tokens to host variables first: `--po-bg: var(--color-background-primary, #17111f)`, and so on (see the mock `:root`). `applyHostStyleVariables` (app.ts) keeps working. World art ignores host theme by design; only the chrome adapts.
3. Budget: the mock is 114 KB with 3 themes × 9 furniture PNGs + 6 character strips + 16 VFX sheets inlined. Target ≤ 250 KB for `dist/app.html`.

### 7.2 Fonts
Silkscreen (Latin pixel) and DotGothic16 (CJK pixel) are both OFL. Iframe CSP may block Google Fonts, so **subset and inline** as base64 `@font-face` (e.g. `pyftsubset --unicodes` over the zh/ja strings in `collector.py` + UI labels; about 20–60 KB). Fallback is `ui-monospace`. Pixel fonts are only for labels/numbers ≥ 9px. Body text (summaries, roles) stays in the host sans for readability.

### 7.3 app.ts refactor (keep zero-token polling)
- Replace `deskSvg()` (L201-211), the `.room-card` template (L436-455) and `renderInspector()` (L282-335) with `roomCard(d)`, `stageHTML(d)` and `openSheet(key)` from `tools/mock_template.html`. Those are drop-in vanilla TS-compatible functions; add types from §2.
- **Stop full-page `innerHTML` on every refresh** (`render()` L337+). It restarts every sprite animation each 5s and would kill an open sheet. Instead:
  - Render the shell once.
  - Keep `Map<deptKey, HTMLElement>` and re-render a room only when `runState | updateTime | activeSubagents | totalSubagents | subagents[].runState` changed (cheap JSON signature per room).
  - Update counts and text nodes in place.
- **Event delegation** on `#root` (as in the mock) instead of re-binding per render.
- **Pause off-screen and hidden work:** `IntersectionObserver` toggles `.stage { animation-play-state: paused }` (cascade via `.paused .sprite { animation-play-state: paused }`), and `document.visibilitychange` pauses everything. Polling (`scheduleAutoRefresh`) is unchanged.
- Keep the KPI cards, donut, bars and timeline as a collapsible "Analytics" panel below the grid, or move them into a global sheet. They are not part of this pixel spec.

---

## 8. Accessibility & motion
- **States are never colour-only:** tag text (`WORKING/IDLE/THINKING/OFFLINE`) + bubble icon + aria-label.
- **Contrast** (computed WCAG): chrome text `#f4ead8` on `#2a1f35` is 13.1:1; secondary `#b9a9c4` is 7.1:1; tertiary `#8a7a98` is 3.95:1, so use it only for decorative/duplicated meta (or lighten it to `#9a8aa8` for 4.5:1 if it carries meaning). Status tags use `#1a1220` text: working 7.7:1, idle 5.0:1, thinking 9.0:1. OFFLINE uses white on `#c2504a` (4.6:1).
- **Focus:** global `:focus-visible { outline: 2px solid #ffd666; outline-offset: 2px }`. The stage button shows the ring 3px outside the frame, and the selected room also shows `select_cursor` brackets.
- **Keyboard:** Tab reaches filter → each room (stage button, swatches, toggles) → sheet. Enter/Space opens; Esc closes; focus returns to the trigger.
- **`prefers-reduced-motion`:** all sprite loops stop on a *meaningful* frame (typing f4 hands-on-keys, thinking f8, sparkles f2, glow f2, thinking bubble "…" full); the sheet opens instantly; chart growth is off; the LIVE blink stays as a 1Hz step, which is allowed. Verified with headless `--force-prefers-reduced-motion`.
- The live region for refresh results is the summary line (`aria-live="polite"` when wired). Don't announce every 5s poll; only announce when counts change.

---

## 9. QA record (web-art-director)
- All 16 VFX sheets were viewed at 4x on a plum contact sheet. Fixes along the way: the 3×5 `N`/`W` glyphs were unreadable and were redrawn (`N` 4px, `W` 5px); thinking dots read as dashes and became 2×2 dots; the glow was a dotted rectangle and got a solid 1px bloom ring plus Bayer fade.
- The mock was rendered in headless Chromium 1259 and checked: grid (`filter=all`, 7 rooms), ACTIVE filter (2 rooms), and the sheet top and charts (`open=game-artist`, real data: 3 RUNNING subagents = web-art-director, thumb-artist, game-art-director). Reduced-motion was also checked.
  - Pixel crispness holds at `--s` 2 (cards) and 3 (sheet).
  - The y-sort is correct: row-2 characters overlap row-1 desks.
  - Bubbles don't collide; the +149 overflow plaque shows on Video Dev.
- **Known limits:**
  - The `RUNNING→thinking` split is a heuristic (§3.3).
  - Token usage isn't available from the server (§5.3).
  - Plant layers share one PNG (`layer_plants` = tall + small), so `plant_small` can't sit in front of the seats as the manifest order suggests. It doesn't overlap any seat in the current layout.
