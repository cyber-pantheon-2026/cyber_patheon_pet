import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import { PIXEL_ASSETS, PIXEL_CHARS, PIXEL_LAYOUT } from './generated_assets';

type ThemeKey = 'cozy_wood' | 'cyber_violet' | 'midnight_neon';
type DecoKey = 'plants' | 'coffee_bar' | 'cat_tree' | 'neon_sign' | 'bookshelves';
type FilterMode = 'workspace' | 'active' | 'all';

interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  totalTokens: number;
  turns: number;
  model: string | null;
}

interface SubagentInfo {
  id: string;
  shortId: string;
  label: string;
  runState: string;
  updateTime: string | null;
  stepCount?: number | null;
}

interface DepartmentInfo {
  key: string;
  name: string;
  zhName: string;
  zone: string;
  icon: string;
  accent: string;
  role: string;
  conversationId: string | null;
  projectId?: string;
  inWorkspace?: boolean;
  isCanonical?: boolean;
  runState: string;
  rawRunState?: string;
  updateTime: string | null;
  summary: string;
  stepCount?: number | null;
  usage?: TokenUsage | null;
  activeSubagents: number;
  totalSubagents: number;
  recent24hSubagents: number;
  subagents: SubagentInfo[];
}

interface OfficeSnapshot {
  generatedAt: string;
  projectId: string;
  connection: {
    connected: boolean;
    source?: 'conversation_service' | 'local_sqlite' | 'offline' | string;
    lsAddress: string;
    error: string | null;
  };
  kpis: {
    totalDepartments: number;
    runningDepartments: number;
    idleDepartments: number;
    offlineDepartments: number;
    onlineDepartments: number;
    activeSubagents: number;
    totalSubagents: number;
    recent24hSubagents: number;
    totalInputTokens?: number;
    totalOutputTokens?: number;
    totalCacheReadTokens?: number;
  };
  statusBreakdown: Record<string, number>;
  departments: DepartmentInfo[];
  subagentDistribution: Array<{
    key: string;
    name: string;
    zhName: string;
    accent: string;
    active: number;
    total: number;
    recent24h: number;
    runState: string;
    inWorkspace?: boolean;
  }>;
  activityTimeline: Array<{
    id: string;
    kind: string;
    departmentKey: string;
    departmentName: string;
    accent: string;
    label: string;
    runState: string;
    updateTime: string;
  }>;
}

interface RoomPrefs {
  theme: ThemeKey;
  deco: Record<DecoKey, boolean>;
}

const CAST = ['gemini', 'chatgpt', 'claude'] as const;
const THEMES: ThemeKey[] = ['cozy_wood', 'cyber_violet', 'midnight_neon'];
const DECOS: DecoKey[] = ['plants', 'coffee_bar', 'cat_tree', 'neon_sign', 'bookshelves'];
const DECO_LABEL: Record<DecoKey, string> = {
  plants: 'PLANT',
  coffee_bar: 'COFFEE',
  cat_tree: 'CAT',
  neon_sign: 'NEON',
  bookshelves: 'BOOKS',
};
const DEFAULT_THEME: Record<string, ThemeKey> = {
  orchestrator: 'cyber_violet',
  'video-dev': 'midnight_neon',
  'web-dev': 'cyber_violet',
  'game-dev': 'midnight_neon',
  'game-artist': 'cozy_wood',
  'tech-support': 'midnight_neon',
  'chat-handler': 'cozy_wood',
};
const DEFAULT_DECO: Record<ThemeKey, DecoKey[]> = {
  cozy_wood: ['plants', 'bookshelves', 'cat_tree'],
  cyber_violet: ['plants', 'neon_sign', 'coffee_bar'],
  midnight_neon: ['neon_sign', 'coffee_bar', 'plants'],
};

const WORKING_FRESH_MS = 120_000; // RUNNING + no update > 2m => thinking
const MAX_SEATS = 6; // 1 lead + up to 5 subagents
const SG = PIXEL_LAYOUT.seat_grid;
const SLOTS: Array<[number, number]> = Array.from({ length: MAX_SEATS }, (_, i) => [
  SG.col_x[i % 3],
  SG.first_row_y + Math.floor(i / 3) * SG.row_step_y,
]);
const [CX, CY] = PIXEL_LAYOUT.cell_offset;

let currentSnapshot: OfficeSnapshot | null = null;
let filterMode: FilterMode = 'workspace';
let openDeptKey: string | null = null;
let autoRefreshSec: 0 | 5 | 10 = 5;
let refreshTimer: number | null = null;
let isRefreshing = false;
let shellMounted = false;
let lastTriggerEl: HTMLElement | null = null;
let copyFeedback = '';

const roomNodes = new Map<string, HTMLElement>();
const roomSigs = new Map<string, string>();
const prefsMem: Record<string, RoomPrefs> = {};

const app = new App({ name: 'Cyber Pantheon Office', version: '2.0.0' }, {});

function esc(str: string | null | undefined): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function nowMs(): number {
  return currentSnapshot ? Math.max(Date.now(), Date.parse(currentSnapshot.generatedAt) || 0) : Date.now();
}

function relTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs() - t) / 1000));
  if (diffSec < 10) return 'now';
  if (diffSec < 60) return `${diffSec}s`;
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

function fmtTokens(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function getPrefs(key: string): RoomPrefs {
  if (prefsMem[key]) return prefsMem[key];
  let saved: Partial<RoomPrefs> | null = null;
  try {
    const raw = localStorage.getItem('cp-office:room:' + key);
    if (raw) saved = JSON.parse(raw) as Partial<RoomPrefs>;
  } catch {
    // Sandboxed iframe may deny localStorage; fall back to in-memory map.
  }
  const theme: ThemeKey =
    saved?.theme && THEMES.includes(saved.theme) ? saved.theme : DEFAULT_THEME[key] || 'cozy_wood';
  const deco = Object.fromEntries(
    DECOS.map((d) => [d, saved?.deco ? Boolean(saved.deco[d]) : DEFAULT_DECO[theme].includes(d)])
  ) as Record<DecoKey, boolean>;
  prefsMem[key] = { theme, deco };
  return prefsMem[key];
}

function savePrefs(key: string): void {
  try {
    localStorage.setItem('cp-office:room:' + key, JSON.stringify(prefsMem[key]));
  } catch {
    // Ignore storage denial gracefully.
  }
}

function seatState(runState: string, updateTime: string | null | undefined): 'working' | 'thinking' | 'idle' {
  if (runState === 'RUNNING') {
    const t = Date.parse(updateTime || '');
    if (!Number.isNaN(t) && nowMs() - t >= WORKING_FRESH_MS) return 'thinking';
    return 'working';
  }
  if (runState === 'CANCELLING') return 'thinking';
  return 'idle';
}

const ANIM_FOR_STATE: Record<'working' | 'thinking' | 'idle', string> = {
  working: 'typing',
  thinking: 'thinking',
  idle: 'idle',
};

function seatsFor(d: DepartmentInfo) {
  if (d.runState === 'OFFLINE' || !d.conversationId) return [];
  const sortedSubs = [...d.subagents].sort(
    (a, b) => Number(b.runState === 'RUNNING') - Number(a.runState === 'RUNNING')
  );
  const shown = sortedSubs.slice(0, MAX_SEATS - 1);
  const seats = [
    {
      lead: true,
      label: d.name,
      id: d.conversationId.slice(0, 8),
      state: seatState(d.runState, d.updateTime),
      char: CAST[0] as (typeof CAST)[number],
    },
    ...shown.map((s, idx) => ({
      lead: false,
      label: s.label,
      id: s.shortId,
      state: seatState(s.runState, s.updateTime),
      char: CAST[(idx + 1) % CAST.length] as (typeof CAST)[number],
    })),
  ];
  return seats;
}

function layerImg(src: string, z: number): string {
  return `<img class="obj" alt="" src="${src}" style="left:0;top:0;width:224px;height:144px;z-index:${z}">`;
}

function atImg(src: string, x: number, y: number, w: number, h: number, z: number): string {
  return `<img class="obj" alt="" src="${src}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;z-index:${z}">`;
}

function stageHTML(d: DepartmentInfo): string {
  const p = getPrefs(d.key);
  const t = p.theme;
  const A = PIXEL_ASSETS[t];
  const seats = seatsFor(d);
  const hidden = Math.max(0, d.totalSubagents - Math.max(0, seats.length - 1));
  const isOffline = d.runState === 'OFFLINE' || !d.conversationId;

  let h = `<div class="stage ${isOffline ? 'offline' : ''}">`;
  h += layerImg(A.room_base, 1);
  if (p.deco.bookshelves) h += layerImg(A.layers.bookshelves, 2);
  if (p.deco.neon_sign) {
    h += `<i class="sprite neon" style="--sheet:url(${A.neon});left:${PIXEL_LAYOUT.neon[0]}px;top:${PIXEL_LAYOUT.neon[1]}px;z-index:3"></i>`;
  }
  if (p.deco.coffee_bar) h += layerImg(A.layers.coffee_bar, 4);
  if (p.deco.plants) h += layerImg(A.layers.plants, 5);

  seats.forEach((s, i) => {
    const [x, y] = SLOTS[i];
    const z = 10 + i;
    const on = s.state !== 'idle';
    const delay = (-(i * 0.23)).toFixed(2);
    const charUrl = PIXEL_CHARS[s.char];
    h += `<div class="seat" style="position:absolute;left:${x}px;top:${y}px;width:48px;height:48px;z-index:${z}">`;
    h += atImg(A.chair, 0, 0, 48, 48, 1);
    if (on) {
      h += `<i class="sprite vfx-glow ${t}" style="left:7px;top:20px;z-index:2;opacity:.85;animation-delay:${delay}s"></i>`;
      h += `<i class="sprite vfx-glow ${t}" style="left:41px;top:20px;z-index:2;opacity:.85;animation-delay:${(-0.5 - i * 0.23).toFixed(2)}s"></i>`;
    }
    if (charUrl) {
      h += `<i class="sprite char" data-anim="${ANIM_FOR_STATE[s.state]}" style="--sheet:url(${charUrl});left:${CX}px;top:${CY}px;z-index:3;animation-delay:${delay}s"></i>`;
    }
    h += atImg(A.desk, 0, 0, 48, 48, 4);
    h += `<i class="sprite mon ${on ? 'on' : ''}" style="--sheet:url(${A.monitors});left:0;top:0;z-index:5;animation-delay:${delay}s"></i>`;
    if (s.state === 'working') {
      h += `<i class="sprite vfx-sparkles ${t}" style="left:24px;top:27px;z-index:6;animation-delay:${delay}s"></i>`;
    }
    if (s.lead) {
      h += `<i class="nameplate" style="left:21px;top:34px;background:${d.accent};z-index:6"></i>`;
    }
    if (on || s.lead) {
      h += `<i class="sprite vfx-bubble ${s.lead ? '' : 'icon'} ${s.state}" style="left:${s.lead ? 12 : 30}px;top:2px;z-index:40"></i>`;
    }
    h += `</div>`;
  });

  if (p.deco.cat_tree) h += layerImg(A.layers.cat_tree, 30);
  h += `<i class="vfx-ambient ${t}" style="z-index:50"></i>`;
  if (hidden > 0) h += `<span class="plaque" style="z-index:60">+${hidden}</span>`;
  if (isOffline) h += `<span class="offline-sign" style="z-index:70">OFFLINE</span>`;
  return h + `</div>`;
}

function isRoomVisible(d: DepartmentInfo): boolean {
  if (filterMode === 'active') {
    return d.runState === 'RUNNING' || d.runState === 'CANCELLING' || d.activeSubagents > 0;
  }
  if (filterMode === 'workspace') {
    return Boolean(d.conversationId) && (d.inWorkspace !== false);
  }
  return true;
}

function roomSignature(d: DepartmentInfo): string {
  const p = getPrefs(d.key);
  const leadAnim = seatState(d.runState, d.updateTime);
  return JSON.stringify([
    d.runState,
    leadAnim,
    d.activeSubagents,
    d.totalSubagents,
    d.recent24hSubagents,
    d.usage?.totalTokens ?? null,
    p.theme,
    p.deco,
    openDeptKey === d.key,
    d.subagents.slice(0, 5).map((s) => [s.id, s.runState, seatState(s.runState, s.updateTime)]),
  ]);
}

function buildRoomInnerHTML(d: DepartmentInfo): string {
  const p = getPrefs(d.key);
  const tagText =
    d.runState === 'RUNNING'
      ? seatState(d.runState, d.updateTime) === 'thinking'
        ? 'THINKING'
        : 'WORKING'
      : d.runState;
  const tagClass = tagText === 'THINKING' ? 'CANCELLING' : d.runState;
  const tokBadge = d.usage ? ` · ${fmtTokens(d.usage.totalTokens)} TOK` : '';

  return `
    <span class="vfx-cursor" aria-hidden="true"><i class="sprite"></i><i class="sprite"></i><i class="sprite"></i><i class="sprite"></i></span>
    <div class="room-head">
      <div>
        <div class="room-name">${esc(d.name.toUpperCase())}</div>
        <div class="room-zh">${esc(d.zhName)} · ${esc(d.zone)}</div>
      </div>
      <span class="state-tag ${esc(tagClass)}" title="RUNNING with no update for 2 min => THINKING">${esc(tagText)}</span>
    </div>
    <button class="stage-btn" type="button" data-open="${esc(d.key)}" aria-label="Open ${esc(d.name)} details: ${esc(d.runState)}, ${d.activeSubagents} of ${d.totalSubagents} subagents active">
      <div class="stage-wrap" style="--letterbox:${PIXEL_LAYOUT.letterbox[p.theme]}">${stageHTML(d)}</div>
    </button>
    <p class="room-desc">${esc(d.role)}</p>
    <div class="room-ctrl">
      <div class="swatches" role="radiogroup" aria-label="Room theme">
        ${THEMES.map(
          (t) =>
            `<button type="button" role="radio" class="swatch ${t}" data-theme="${t}" data-key="${esc(d.key)}" aria-checked="${p.theme === t}" title="${t}"></button>`
        ).join('')}
      </div>
      <div class="decos">
        ${DECOS.map(
          (x) =>
            `<button type="button" class="deco" data-deco="${x}" data-key="${esc(d.key)}" aria-pressed="${!!p.deco[x]}">${DECO_LABEL[x]}</button>`
        ).join('')}
      </div>
    </div>
    <div class="room-foot">
      <span><b>${d.activeSubagents}</b> ACTIVE / <b>${d.totalSubagents}</b> TOTAL · +${d.recent24hSubagents} 24H${tokBadge}</span>
      <span data-upd="${esc(d.key)}">UPD ${relTime(d.updateTime)}</span>
    </div>`;
}

// Integer pixel scaling via ResizeObserver (rAF-deferred to avoid ResizeObserver loop warning)
const stageResizeObserver = new ResizeObserver((entries) => {
  requestAnimationFrame(() => {
    for (const e of entries) {
      const el = e.target as HTMLElement;
      const next = String(Math.max(1, Math.floor(e.contentRect.width / 224)));
      if (el.style.getPropertyValue('--s') !== next) {
        el.style.setProperty('--s', next);
      }
    }
  });
});

// Pause off-screen sprite animations for low CPU/GPU usage
const stageVisObserver = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const stage = e.target.querySelector('.stage');
      if (stage) stage.classList.toggle('paused', !e.isIntersecting || document.hidden);
    }
  },
  { threshold: 0.05 }
);

function observeStageWrap(wrap: Element | null): void {
  if (!wrap) return;
  const rect = wrap.getBoundingClientRect();
  if (rect.width > 0) {
    const s = Math.max(1, Math.floor(rect.width / 224));
    (wrap as HTMLElement).style.setProperty('--s', String(s));
  }
  stageResizeObserver.observe(wrap);
  stageVisObserver.observe(wrap);
}

function mountShell(): void {
  const root = document.getElementById('app');
  if (!root || shellMounted) return;
  root.style.setProperty('--brand-sprite', PIXEL_CHARS.gemini ? `url(${PIXEL_CHARS.gemini})` : 'none');
  root.innerHTML = `
    <header class="topbar px-box">
      <div class="brand">
        <i class="brand-mark" aria-hidden="true"></i>
        <div>
          <div class="brand-title">CYBER PANTHEON OFFICE <span id="conn-badge" class="live">LIVE</span></div>
          <div id="brand-sub" class="brand-sub">星界萬神殿像素辦公室・Zero-Token Live Monitor</div>
        </div>
      </div>
      <div class="controls">
        <span id="upd-clock">UPD --:--:--</span>
        <button class="pbtn" type="button" data-interval="0">OFF</button>
        <button class="pbtn active" type="button" data-interval="5">5S</button>
        <button class="pbtn" type="button" data-interval="10">10S</button>
        <button class="pbtn" type="button" id="btn-refresh">REFRESH</button>
      </div>
    </header>
    <div id="err-slot"></div>
    <div class="filterbar">
      <div class="seg" role="group" aria-label="Room filter">
        <button type="button" data-f="workspace" aria-pressed="true">WORKSPACE<span class="n" id="cnt-workspace">0</span></button>
        <button type="button" data-f="active" aria-pressed="false">ACTIVE<span class="n" id="cnt-active">0</span></button>
        <button type="button" data-f="all" aria-pressed="false">ALL<span class="n" id="cnt-all">0</span></button>
      </div>
      <div id="summary-line" class="summary-line" aria-live="polite"></div>
    </div>
    <section id="room-grid" class="grid"></section>
  `;
  shellMounted = true;
}

function updateChrome(snap: OfficeSnapshot): void {
  const badge = document.getElementById('conn-badge');
  if (badge) {
    badge.textContent = snap.connection.connected ? 'LIVE' : 'OFFLINE';
    badge.classList.toggle('offline', !snap.connection.connected);
  }
  const sub = document.getElementById('brand-sub');
  if (sub) {
    sub.textContent = `星界萬神殿像素辦公室・${snap.connection.source || 'live'} (Zero Token Refresh)`;
  }
  const clock = document.getElementById('upd-clock');
  if (clock) {
    clock.textContent = `UPD ${new Date(snap.generatedAt).toLocaleTimeString([], { hour12: false })}`;
  }
  const errSlot = document.getElementById('err-slot');
  if (errSlot) {
    errSlot.innerHTML = !snap.connection.connected
      ? `<div class="error-banner">⚠️ 無法連線至 Antigravity（<code>${esc(snap.connection.lsAddress)}</code>）：${esc(snap.connection.error)}</div>`
      : '';
  }

  document.querySelectorAll<HTMLButtonElement>('[data-interval]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.interval) === autoRefreshSec);
  });
  const refBtn = document.getElementById('btn-refresh') as HTMLButtonElement | null;
  if (refBtn) {
    refBtn.disabled = isRefreshing;
    refBtn.textContent = isRefreshing ? 'SYNC…' : 'REFRESH';
  }

  const deps = snap.departments;
  const counts = {
    workspace: deps.filter((d) => Boolean(d.conversationId) && d.inWorkspace !== false).length,
    active: deps.filter((d) => d.runState === 'RUNNING' || d.runState === 'CANCELLING' || d.activeSubagents > 0).length,
    all: deps.length,
  };
  (['workspace', 'active', 'all'] as FilterMode[]).forEach((f) => {
    const c = document.getElementById(`cnt-${f}`);
    if (c) c.textContent = String(counts[f]);
    const btn = document.querySelector<HTMLButtonElement>(`[data-f="${f}"]`);
    if (btn) btn.setAttribute('aria-pressed', String(filterMode === f));
  });

  const summaryEl = document.getElementById('summary-line');
  if (summaryEl) {
    const tokTotal = (snap.kpis.totalInputTokens || 0) + (snap.kpis.totalOutputTokens || 0);
    const tokPart = tokTotal > 0 ? ` · <b>${fmtTokens(tokTotal)}</b> TOKENS` : '';
    summaryEl.innerHTML = `<b>${snap.kpis.runningDepartments}</b>/${snap.kpis.totalDepartments} ROOMS RUNNING · <b>${snap.kpis.activeSubagents}</b> ACTIVE / ${snap.kpis.totalSubagents} SUBAGENTS · +${snap.kpis.recent24hSubagents} 24H${tokPart}`;
  }
}

function patchSingleRoom(d: DepartmentInfo, force = false): HTMLElement {
  const sig = roomSignature(d);
  let node = roomNodes.get(d.key);
  if (!node) {
    node = document.createElement('article');
    node.className = 'room px-box';
    node.dataset.key = d.key;
    roomNodes.set(d.key, node);
    force = true;
  }
  node.style.setProperty('--accent', d.accent);
  node.classList.toggle('selected', openDeptKey === d.key);

  if (force || roomSigs.get(d.key) !== sig) {
    node.innerHTML = buildRoomInnerHTML(d);
    roomSigs.set(d.key, sig);
    observeStageWrap(node.querySelector('.stage-wrap'));
  } else {
    // Only refresh relative timestamp text without touching running sprite animations
    const upd = node.querySelector(`[data-upd="${CSS.escape(d.key)}"]`);
    if (upd) upd.textContent = `UPD ${relTime(d.updateTime)}`;
  }
  return node;
}

function diffGrid(snap: OfficeSnapshot): void {
  const grid = document.getElementById('room-grid');
  if (!grid) return;

  const visibleDeps = snap.departments.filter(isRoomVisible);
  const emptyEl = grid.querySelector('.empty-grid');
  if (visibleDeps.length === 0) {
    grid.innerHTML = `<div class="empty-grid">NO ROOMS MATCH "${esc(filterMode.toUpperCase())}" FILTER</div>`;
    return;
  }
  if (emptyEl) emptyEl.remove();

  const visibleKeys = new Set(visibleDeps.map((d) => d.key));
  for (const child of Array.from(grid.children)) {
    const k = (child as HTMLElement).dataset.key;
    if (!k || !visibleKeys.has(k)) child.remove();
  }

  visibleDeps.forEach((d, idx) => {
    const node = patchSingleRoom(d);
    const currentAtIdx = grid.children[idx];
    if (currentAtIdx !== node) {
      grid.insertBefore(node, currentAtIdx || null);
    }
  });
}

function renderAll(): void {
  if (!currentSnapshot) return;
  mountShell();
  updateChrome(currentSnapshot);
  diffGrid(currentSnapshot);
  if (openDeptKey) {
    const dlg = document.getElementById('sheet') as HTMLDialogElement | null;
    if (dlg?.open) {
      renderSheetContent(openDeptKey, false);
    }
  }
}

// ── Bottom-Sheet Modal ───────────────────────────────────────────────────────
function renderSheetContent(key: string, includeHero: boolean): void {
  if (!currentSnapshot) return;
  const snap = currentSnapshot;
  const d = snap.departments.find((x) => x.key === key);
  if (!d) return;

  const st: Record<string, number> = { RUNNING: 0, IDLE: 0, CANCELLING: 0 };
  d.subagents.forEach((s) => {
    st[s.runState] = (st[s.runState] || 0) + 1;
  });

  // 24h activity: 12 two-hour buckets
  const buckets = Array.from({ length: 12 }, () => ({ n: 0, run: 0 }));
  const stamp = (iso: string | null | undefined, run: boolean) => {
    if (!iso) return;
    const ageH = (nowMs() - Date.parse(iso)) / 3_600_000;
    if (Number.isNaN(ageH) || ageH < 0 || ageH >= 24) return;
    const b = buckets[11 - Math.floor(ageH / 2)];
    b.n++;
    if (run) b.run++;
  };
  d.subagents.forEach((s) => stamp(s.updateTime, s.runState === 'RUNNING'));
  stamp(d.updateTime, d.runState === 'RUNNING');
  const maxB = Math.max(1, ...buckets.map((b) => b.n));
  const unit = Math.max(1, Math.ceil(maxB / 8));

  const dist = snap.subagentDistribution.filter((x) => x.inWorkspace !== false || x.key === d.key);
  const maxT = Math.sqrt(Math.max(1, ...dist.map((x) => x.total)));
  const sq = (v: number) => ((Math.sqrt(v) / maxT) * 100).toFixed(1);
  const share = snap.kpis.totalSubagents ? Math.round((d.totalSubagents / snap.kpis.totalSubagents) * 100) : 0;
  const conv = d.conversationId ? `conversation://${d.conversationId}` : null;

  // Token telemetry tile + breakdown chart (100% real data, never fabricated)
  const u = d.usage;
  const tokenTileHtml = u
    ? `<div class="kpi px-box">
         <div class="l">TOKEN USAGE (${u.turns} TURNS)</div>
         <div class="v" style="color:var(--po-focus)">${fmtTokens(u.totalTokens)}</div>
         <div class="s">IN ${fmtTokens(u.inputTokens)} · OUT ${fmtTokens(u.outputTokens)} · CACHE ${fmtTokens(u.cacheReadTokens)}</div>
       </div>`
    : `<div class="kpi px-box">
         <div class="l">TOKEN USAGE</div>
         <div class="v" style="color:var(--po-text-3)">—</div>
         <div class="s">${d.stepCount != null ? `STEPS ${d.stepCount} · ` : ''}No transcript token records yet</div>
       </div>`;

  const tokenChartHtml = u
    ? (() => {
        const rows = [
          { label: 'INPUT', val: u.inputTokens, color: '#38bdf8' },
          { label: 'OUTPUT', val: u.outputTokens, color: '#fbbf24' },
          { label: 'CACHE READ', val: u.cacheReadTokens, color: '#a78bfa' },
        ];
        const maxTok = Math.sqrt(Math.max(1, ...rows.map((r) => r.val)));
        return `<div class="chart px-box">
          <h4>TOKEN BREAKDOWN <small>√ SCALE · ${u.turns} TURNS</small></h4>
          <div class="bars">
            ${rows
              .map(
                (r) => `<div class="bar me">
                  <span>${r.label}</span>
                  <span class="track"><span class="fill px-bar-fill" style="--c:${r.color};width:${((Math.sqrt(r.val) / maxTok) * 100).toFixed(1)}%"></span></span>
                  <span class="num">${fmtTokens(r.val)}</span>
                </div>`
              )
              .join('')}
          </div>
        </div>`;
      })()
    : '';

  const bodyHtml = `
    <section class="sheet-section">
      <h3>DETAILS</h3>
      <dl class="kv">
        <dt>ROLE</dt><dd>${esc(d.role)}</dd>
        <dt>SUMMARY</dt><dd>${esc(d.summary) || '—'}</dd>
        <dt>CHAT</dt><dd>${
          conv
            ? `<span class="code">${esc(conv)}</span><button type="button" class="copy-btn" data-copy="${esc(conv)}">${copyFeedback === conv ? 'COPIED!' : 'COPY'}</button>`
            : '—'
        }</dd>
        <dt>MODEL / STEPS</dt><dd>${u?.model ? `<span class="code">${esc(u.model)}</span> ` : ''}${d.stepCount != null ? `<span class="code">${d.stepCount} steps</span>` : '—'}</dd>
        <dt>UPDATED</dt><dd>${d.updateTime ? `${esc(new Date(d.updateTime).toLocaleString())} · ${relTime(d.updateTime)} ago` : '—'}</dd>
        <dt>SOURCE</dt><dd><span class="code">${esc(snap.connection.source || 'live')}</span> <span class="code">${esc(snap.connection.lsAddress)}</span></dd>
      </dl>
    </section>

    <section class="sheet-section">
      <h3>TELEMETRY</h3>
      <div class="kpis">
        <div class="kpi px-box"><div class="l">ACTIVE SUBAGENTS</div><div class="v" style="color:var(--po-working)">${d.activeSubagents}</div><div class="s">RUNNING + CANCELLING</div></div>
        <div class="kpi px-box"><div class="l">TOTAL SUBAGENTS</div><div class="v">${d.totalSubagents}</div><div class="s">${share}% OF ORG</div></div>
        <div class="kpi px-box"><div class="l">LAST 24H</div><div class="v">+${d.recent24hSubagents}</div><div class="s">UPDATED IN 24H</div></div>
        ${tokenTileHtml}
      </div>
    </section>

    <section class="sheet-section">
      <h3>CHARTS</h3>
      <div class="charts">
        <div class="chart px-box">
          <h4>SEAT STATES <small>${d.subagents.length} LISTED</small></h4>
          <div class="units">${
            d.subagents.map((s) => `<i class="unit ${esc(s.runState)}" title="${esc(s.label)} · ${esc(s.runState)}"></i>`).join('') ||
            '<span class="legend">NO SUBAGENTS</span>'
          }</div>
          <div class="legend">
            <span><i style="background:var(--po-working)"></i>RUN ${st.RUNNING}</span>
            <span><i style="background:var(--po-idle)"></i>IDLE ${st.IDLE}</span>
            <span><i style="background:var(--po-thinking)"></i>CANCEL ${st.CANCELLING || 0}</span>
          </div>
        </div>
        <div class="chart px-box">
          <h4>ACTIVITY 24H <small>1 BLOCK = ${unit}</small></h4>
          <div class="hist">${buckets
            .map(
              (b) =>
                `<div class="hcol">${Array.from(
                  { length: Math.ceil(b.n / unit) },
                  (_, i) => `<i class="px-col-fill ${i < Math.ceil(b.run / unit) ? 'run' : ''}"></i>`
                ).join('')}</div>`
            )
            .join('')}</div>
          <div class="haxis">${buckets.map((_, i) => `<span>${i % 3 === 0 ? `-${24 - i * 2}H` : ''}</span>`).join('')}</div>
        </div>
        <div class="chart px-box">
          <h4>ORG SUBAGENTS <small>√ SCALE · TOTAL / ACTIVE</small></h4>
          <div class="bars">
            ${dist
              .map(
                (x) => `<div class="bar ${x.key === d.key ? 'me' : ''}">
                  <span>${esc(x.name.toUpperCase().slice(0, 12))}</span>
                  <span class="track">
                    <span class="fill px-bar-fill" style="--c:${x.key === d.key ? x.accent : 'var(--po-line-hi)'};width:${sq(x.total)}%"></span>
                    <span class="fill act" style="width:${sq(x.active)}%"></span>
                  </span>
                  <span class="num">${x.total}</span>
                </div>`
              )
              .join('')}
          </div>
        </div>
        ${tokenChartHtml}
      </div>
    </section>

    <section class="sheet-section">
      <h3>SUBAGENTS <span style="color:var(--po-text-3)">(${d.subagents.length} OF ${d.totalSubagents})</span></h3>
      <div class="subs">
        ${
          d.subagents
            .map((s, i) => {
              const c = CAST[(i + 1) % CAST.length];
              const state = seatState(s.runState, s.updateTime);
              const charUrl = PIXEL_CHARS[c];
              return `<div class="sub">
                <i class="head" style="background-image:${charUrl ? `url(${charUrl})` : 'none'};background-position:${state === 'working' ? -96 : 0}px 0" aria-hidden="true"></i>
                <span class="lbl" title="${esc(s.id)}">${esc(s.label)} <span class="id">${esc(s.shortId)}</span></span>
                <span class="st"><i class="sprite vfx-bubble icon ${state}"></i></span>
                <span class="t">${relTime(s.updateTime)}</span>
              </div>`;
            })
            .join('') || '<p class="legend">NO SUBAGENTS</p>'
        }
      </div>
    </section>`;

  const panel = document.getElementById('sheet-panel');
  if (!panel) return;
  panel.style.setProperty('--accent', d.accent);

  if (includeHero || !panel.querySelector('#sheet-body')) {
    const p = getPrefs(d.key);
    panel.innerHTML = `
      <div class="sheet-grabber" id="grab" aria-hidden="true"></div>
      <div class="sh-head">
        <div>
          <div class="sh-title" id="sh-title">${esc(d.name.toUpperCase())}</div>
          <div class="sh-sub">${esc(d.zhName)} · ${esc(d.zone)}</div>
        </div>
        <span id="sh-state" class="state-tag ${esc(d.runState)}" style="margin-left:6px">${esc(d.runState)}</span>
        <button class="pbtn sh-close" type="button" id="sh-close" aria-label="Close">CLOSE ✕</button>
      </div>
      <div id="sheet-hero" class="stage-wrap sheet-stage" style="margin-top:12px;--letterbox:${PIXEL_LAYOUT.letterbox[p.theme]}">${stageHTML(d)}</div>
      <div id="sheet-body" class="sheet-body">${bodyHtml}</div>`;
    observeStageWrap(panel.querySelector('#sheet-hero'));
    const closeBtn = panel.querySelector<HTMLButtonElement>('#sh-close');
    if (closeBtn) closeBtn.onclick = closeSheet;
    bindDrag(panel.querySelector<HTMLElement>('#grab'), panel);
  } else {
    const stTag = panel.querySelector('#sh-state');
    if (stTag) {
      stTag.className = `state-tag ${d.runState}`;
      stTag.textContent = d.runState;
    }
    const body = panel.querySelector('#sheet-body');
    if (body) body.innerHTML = bodyHtml;
  }
}

function openSheet(key: string, trigger?: HTMLElement | null): void {
  if (!currentSnapshot) return;
  const d = currentSnapshot.departments.find((x) => x.key === key);
  if (!d) return;
  const prevKey = openDeptKey;
  openDeptKey = key;
  lastTriggerEl = trigger || null;
  if (prevKey && prevKey !== key) {
    const prevDept = currentSnapshot.departments.find((x) => x.key === prevKey);
    if (prevDept) patchSingleRoom(prevDept);
  }
  patchSingleRoom(d);
  renderSheetContent(key, true);

  const dlg = document.getElementById('sheet') as HTMLDialogElement | null;
  if (!dlg) return;
  dlg.classList.remove('closing');
  if (!dlg.open) dlg.showModal();
  const closeBtn = document.getElementById('sh-close');
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}

function closeSheet(): void {
  const dlg = document.getElementById('sheet') as HTMLDialogElement | null;
  if (!dlg || !dlg.open) return;
  const closedKey = openDeptKey;
  openDeptKey = null;
  if (closedKey && currentSnapshot) {
    const d = currentSnapshot.departments.find((x) => x.key === closedKey);
    if (d) patchSingleRoom(d);
  }
  const finish = () => {
    dlg.close();
    dlg.classList.remove('closing');
    if (lastTriggerEl) lastTriggerEl.focus({ preventScroll: true });
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish();
    return;
  }
  dlg.classList.add('closing');
  const panel = dlg.querySelector('.sheet-panel');
  if (panel) {
    panel.addEventListener('animationend', finish, { once: true });
  } else {
    finish();
  }
}

function bindDrag(handle: HTMLElement | null, panel: HTMLElement): void {
  if (!handle) return;
  let y0: number | null = null;
  handle.onpointerdown = (e) => {
    y0 = e.clientY;
    handle.setPointerCapture(e.pointerId);
    panel.style.transition = 'none';
  };
  handle.onpointermove = (e) => {
    if (y0 === null) return;
    panel.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`;
  };
  handle.onpointerup = (e) => {
    if (y0 === null) return;
    const dy = e.clientY - y0;
    y0 = null;
    panel.style.transition = 'transform 200ms cubic-bezier(.16,1,.3,1)';
    panel.style.transform = '';
    if (dy > 90) closeSheet();
  };
}

// ── Event Delegation (wired once!) ───────────────────────────────────────────
const sheetDialog = document.getElementById('sheet') as HTMLDialogElement | null;
if (sheetDialog) {
  sheetDialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSheet();
  });
  sheetDialog.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).id === 'sheet') closeSheet();
  });
}

document.addEventListener('visibilitychange', () => {
  document.querySelectorAll('.stage').forEach((s) => s.classList.toggle('paused', document.hidden));
});

document.addEventListener('click', async (e) => {
  const target = e.target as HTMLElement;

  const fBtn = target.closest<HTMLButtonElement>('[data-f]');
  if (fBtn && fBtn.dataset.f) {
    filterMode = fBtn.dataset.f as FilterMode;
    renderAll();
    return;
  }

  const intBtn = target.closest<HTMLButtonElement>('[data-interval]');
  if (intBtn && intBtn.dataset.interval !== undefined) {
    autoRefreshSec = Number(intBtn.dataset.interval) as 0 | 5 | 10;
    scheduleAutoRefresh();
    if (currentSnapshot) updateChrome(currentSnapshot);
    return;
  }

  if (target.closest('#btn-refresh')) {
    void triggerRefresh();
    return;
  }

  const openBtn = target.closest<HTMLElement>('[data-open]');
  if (openBtn && openBtn.dataset.open) {
    openSheet(openBtn.dataset.open, openBtn);
    return;
  }

  const themeBtn = target.closest<HTMLElement>('[data-theme]');
  if (themeBtn && themeBtn.dataset.key && themeBtn.dataset.theme) {
    const key = themeBtn.dataset.key;
    const p = getPrefs(key);
    p.theme = themeBtn.dataset.theme as ThemeKey;
    savePrefs(key);
    const d = currentSnapshot?.departments.find((x) => x.key === key);
    if (d) patchSingleRoom(d, true);
    if (openDeptKey === key) renderSheetContent(key, true);
    return;
  }

  const decoBtn = target.closest<HTMLElement>('[data-deco]');
  if (decoBtn && decoBtn.dataset.key && decoBtn.dataset.deco) {
    const key = decoBtn.dataset.key;
    const deco = decoBtn.dataset.deco as DecoKey;
    const p = getPrefs(key);
    p.deco[deco] = !p.deco[deco];
    savePrefs(key);
    const d = currentSnapshot?.departments.find((x) => x.key === key);
    if (d) patchSingleRoom(d, true);
    if (openDeptKey === key) renderSheetContent(key, true);
    return;
  }

  const copyBtn = target.closest<HTMLElement>('[data-copy]');
  if (copyBtn && copyBtn.dataset.copy) {
    const text = copyBtn.dataset.copy;
    try {
      await navigator.clipboard.writeText(text);
      copyFeedback = text;
      if (openDeptKey) renderSheetContent(openDeptKey, false);
      window.setTimeout(() => {
        copyFeedback = '';
        if (openDeptKey) renderSheetContent(openDeptKey, false);
      }, 1500);
    } catch {
      // Clipboard may be restricted in sandboxed iframe.
    }
  }
});

// ── Zero-Token Live Polling via App-Only MCP Tool ────────────────────────────
async function triggerRefresh(): Promise<void> {
  if (isRefreshing) return;
  isRefreshing = true;
  if (currentSnapshot) updateChrome(currentSnapshot);
  try {
    const res = await app.callServerTool({
      name: 'refresh_office_state',
      arguments: {},
    });
    if (res?.structuredContent) {
      currentSnapshot = res.structuredContent as unknown as OfficeSnapshot;
    }
  } catch {
    // Keep last good snapshot on transient abort.
  } finally {
    isRefreshing = false;
    renderAll();
  }
}

function scheduleAutoRefresh(): void {
  if (refreshTimer !== null) {
    window.clearInterval(refreshTimer);
    refreshTimer = null;
  }
  if (autoRefreshSec > 0) {
    refreshTimer = window.setInterval(() => {
      if (!document.hidden) void triggerRefresh();
    }, autoRefreshSec * 1000);
  }
}

function applyHostContext(ctx: ReturnType<App['getHostContext']>): void {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

// Register handlers BEFORE connect() so no host notification is missed.
app.ontoolinput = () => {
  if (!currentSnapshot && !shellMounted) {
    const root = document.getElementById('app');
    if (root) {
      root.innerHTML = `<div class="loading-screen"><div class="loading-orb"></div><div class="loading-title">CYBER PANTHEON OFFICE</div><div class="loading-sub">Loading pixel office telemetry…</div></div>`;
    }
  }
};

app.ontoolresult = (result) => {
  if (result?.structuredContent) {
    currentSnapshot = result.structuredContent as unknown as OfficeSnapshot;
    renderAll();
    scheduleAutoRefresh();
  }
};

app.onhostcontextchanged = (ctx) => {
  applyHostContext(ctx);
};

async function bootstrap(): Promise<void> {
  const w = window as unknown as { __PREVIEW_SNAPSHOT__?: OfficeSnapshot };
  if (w.__PREVIEW_SNAPSHOT__) {
    currentSnapshot = w.__PREVIEW_SNAPSHOT__;
    renderAll();
    const q = new URLSearchParams(location.search);
    if (q.get('filter')) {
      filterMode = q.get('filter') as FilterMode;
      renderAll();
    }
    if (q.get('open')) {
      openSheet(q.get('open')!);
    }
    return;
  }
  try {
    await app.connect();
    applyHostContext(app.getHostContext());
    if (!currentSnapshot) {
      await triggerRefresh();
      scheduleAutoRefresh();
    }
  } catch (err) {
    const root = document.getElementById('app');
    if (root) {
      root.innerHTML = `<div class="error-banner">Failed to connect MCP App host: ${esc(String(err))}</div>`;
    }
  }
}

void bootstrap();
