// Progression på forsiden: Graf (linjen) eller Sti (hver dag er et skridt op ad bjerget).
// Begge bygger på de daglige mål pr. dag. Tryk på en dag: se den. Tryk igen: åbn den i kalenderen.
import { esc, icon, key, cap, relDay, pct, today, addDays } from './util.js';
import { st, series, dayRate, daysSinceStart, setting, setSetting, hooks } from './store.js';
import { chart, bindChart, periodSeg } from './comp.js';
import { t, N_ } from './i18n.js';

export const VIEWS = [
  ['graf', N_('Graf'), 'chart'],
  ['ringe', N_('Ringe'), 'rings'],
  ['sti', N_('Sti'), 'mountain'],
];
const W = 320, H = 200;

let picks = [];   // det, man kan trykke på i den viste visning
let anim = false; // tegn visningen frem, når man skifter til den

function daysData(range) {
  const total = daysSinceStart();
  const n = range === 'alt' ? Math.max(total, 8) : range;
  const startK = st().user.start;
  const msDays = new Set(st().future.flatMap(f => f.milestones.filter(m => m.done && m.at).map(m => m.at)));
  return series(n).map((p, i, a) => {
    const k = key(p.d);
    return { ...p, k, i, today: i === a.length - 1, before: k < startK, ms: msDays.has(k), perfect: p.v === 1 };
  });
}
const f1 = n => n.toFixed(1);

// ── Stien op ad bjerget ───────────────────────────────────
// Du stiger med det, du faktisk gør. Toppen er en periode, hvor du klarer alt hver dag.
const TRAIL = [[20, 192], [170, 186], [110, 162], [200, 148], [140, 128], [222, 112], [168, 98], [230, 80], [196, 66], [232, 30]];
const SEGS = TRAIL.slice(1).map((p, i) => Math.hypot(p[0] - TRAIL[i][0], p[1] - TRAIL[i][1]));
const LEN = SEGS.reduce((a, b) => a + b, 0);
function at(f) {
  let d = Math.max(0, Math.min(1, f)) * LEN;
  for (let i = 0; i < SEGS.length; i++) {
    if (d <= SEGS[i] || i === SEGS.length - 1) {
      const t = SEGS[i] ? Math.min(1, d / SEGS[i]) : 0;
      return [TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * t, TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * t];
    }
    d -= SEGS[i];
  }
  return TRAIL.at(-1);
}
// Den del af stien, du har gået
function partPath(f) {
  let d = Math.max(0, Math.min(1, f)) * LEN;
  let s = `M${TRAIL[0][0]} ${TRAIL[0][1]}`;
  for (let i = 0; i < SEGS.length && d > 0; i++) {
    const [a, b] = [TRAIL[i], TRAIL[i + 1]];
    const t = Math.min(1, d / SEGS[i]);
    s += `L${f1(a[0] + (b[0] - a[0]) * t)} ${f1(a[1] + (b[1] - a[1]) * t)}`;
    d -= SEGS[i];
  }
  return s;
}
function trail(days) {
  const live = days.filter(d => !d.before);
  const goalDays = live.filter(d => d.v != null).length || 1;
  let c = 0;
  const pts = live.map(d => { c += d.v ?? 0; const f = c / goalDays; const [x, y] = at(f); return { ...d, f, x, y }; });
  const reached = pts.at(-1)?.f ?? 0;
  const full = `M${TRAIL.map(p => p.join(' ')).join('L')}`;
  const n = pts.length;
  const steps = pts.map((p, j) => {
    const dl = anim ? 0.3 + (j / Math.max(1, n)) * 0.9 : 0;
    if (p.v == null) return '';
    const flag = p.ms ? `<path class="pv-flag" d="M${f1(p.x)} ${f1(p.y)}v-11l7 3l-7 3"/>` : '';
    return `<g class="pv-step${p.perfect ? ' full' : p.v === 0 ? ' miss' : ''}" style="--dl:${dl.toFixed(2)}s">${flag}<circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="${p.perfect ? 2.8 : 2.2}"/></g>`;
  }).join('');
  const me = pts.at(-1);
  picks = pts.filter(p => p.v != null).map(p => ({ kind: 'day', ...p }));
  picks.push({ kind: 'peak', x: 232, y: 24 });
  return {
    svg: `<path class="pv-mtn" d="M0 200L30 166L60 176L232 22L272 70L292 62L320 92V200Z"/>
      <path class="pv-snow" d="M206 46L232 22L254 48L244 44L236 50L226 43L216 49Z"/>
      <path class="pv-trail" d="${full}"/>
      <path class="pv-done" d="${partPath(reached)}" pathLength="1" style="--dl:${anim ? 0.1 : 0}s"/>
      ${steps}
      <path class="pv-peak" d="M232 24v-16l10 4.5l-10 4.5"/>
      ${me ? `<g class="pv-me" style="--dl:${anim ? 1.25 : 0}s"><circle cx="${f1(me.x)}" cy="${f1(me.y)}" r="7" class="pv-halo"/><circle cx="${f1(me.x)}" cy="${f1(me.y)}" r="4.2"/></g>` : ''}`,
    foot: n < 3 ? t('Stien begynder, når du har brugt appen et par dage.') : t('Du er nået <b>{p} %</b> op · toppen er hver dag klaret', { p: pct(reached) }),
  };
}

// ── Tre ringe: i dag, denne uge og denne måned ────────────
// Hver ring fyldes med den andel af dine daglige mål, du har klaret i perioden.
function periodSum(from) {
  const T = today();
  const start = st().user.start;
  let done = 0, total = 0;
  for (let d = new Date(from); d <= T; d = addDays(d, 1)) {
    if (key(d) < start) continue;
    const r = dayRate(d);
    if (r) { done += r.done; total += r.total; }
  }
  return { done, total, rate: total ? done / total : 0 };
}
function ringsCard() {
  const T = today();
  const monday = addDays(T, -((T.getDay() + 6) % 7));
  const first = new Date(T.getFullYear(), T.getMonth(), 1);
  const rows = [
    ['dag', t('I dag'), periodSum(T), '#/daglige', 'var(--pink)'],
    ['uge', t('Denne uge'), periodSum(monday), `#/kalender?dag=${key(T)}`, 'var(--gold-2)'],
    ['maaned', t('Denne måned'), periodSum(first), `#/kalender?dag=${key(T)}`, 'var(--ink-2)'],
  ];
  const C = 80, R = [66, 49, 32], SW = 12;
  const rings = rows.map(([k, , s, , c], i) => {
    const v = Math.min(1, s.rate);
    const dl = anim ? 0.1 + i * 0.18 : 0;
    return `<circle class="rg-track" cx="${C}" cy="${C}" r="${R[i]}" stroke-width="${SW}" style="stroke:${c}"/>
      ${v > 0 ? `<circle class="rg-fill" cx="${C}" cy="${C}" r="${R[i]}" stroke-width="${SW}" pathLength="1" transform="rotate(-90 ${C} ${C})" style="stroke:${c};--v:${v.toFixed(3)};--dl:${dl.toFixed(2)}s"/>` : ''}`;
  }).join('');
  const legend = rows.map(([k, name, s, href, c]) => `<a class="rg-row" href="${href}">
      <i style="background:${c}"></i>
      <span class="rg-name">${name}</span>
      <b class="num">${s.total ? pct(s.rate) : '–'}<small>%</small></b>
      <span class="rg-sub">${s.total ? t('{a} af {b} mål', { a: s.done, b: s.total }) : t('Ingen mål endnu')}</span>
    </a>`).join('');
  const td = rows[0][2];
  const foot = !td.total ? t('Ringene fyldes, når du sætter flueben.')
    : td.rate === 1 ? t('<b>Dagens ring er lukket.</b> Alt klaret i dag.')
    : t('Klar {n} mål mere for at lukke dagens ring.', { n: td.total - td.done });
  return `<div class="rg${anim ? ' anim' : ''}">
    <svg class="rg-svg" viewBox="0 0 160 160" role="img" aria-label="${t('Tre ringe: i dag {a} %, denne uge {b} %, denne måned {c} %.', { a: pct(rows[0][2].rate), b: pct(rows[1][2].rate), c: pct(rows[2][2].rate) })}">${rings}</svg>
    <div class="rg-legend">${legend}</div>
  </div>
  <p class="ch-foot">${foot}</p>`;
}

// ── Kortet på forsiden ────────────────────────────────────
export function progressCard(range) {
  const saved = setting('layout.progress');
  const view = VIEWS.some(v => v[0] === saved) ? saved : 'graf';
  const tabs = `<div class="pv-tabs" role="tablist">${VIEWS.map(([k, l, ic]) => `<button class="${view === k ? 'on' : ''}" data-act="pview" data-v="${k}" role="tab" aria-selected="${view === k}">${pvIcon(ic)}<span>${t(l)}</span></button>`).join('')}</div>`;
  if (view === 'graf') { picks = []; anim = false; return chart(range) + tabs; }
  if (view === 'ringe') { picks = []; const h = ringsCard() + tabs; anim = false; return h; }

  const days = daysData(range);
  const past = days.filter(d => !d.today && !d.before && d.v != null);
  const avg = past.length ? past.reduce((s, d) => s + d.v, 0) / past.length : null;
  const seg = periodSeg(range, 'range', 'n');
  const out = trail(days);
  const html = `<div class="ch-head"><div><b class="num">${pct(avg)}<small>%</small></b><span class="label">${t('Snit pr. dag')}</span></div><div class="seg">${seg}</div></div>
  <svg class="pv pv-${view}${anim ? ' anim' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('Hver dag er et skridt op ad bjerget. Tryk på et for at se dagen.')}">${out.svg}<circle class="pv-sel" r="0"/></svg>
  <p class="ch-foot" data-foot data-def="${esc(out.foot)}">${out.foot}</p>${tabs}`;
  anim = false;
  return html;
}

const pvIcon = n => ({
  chart: icon('chart'),
  rings: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2.5"/></svg>',
  mountain: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 19 10 8l3.5 5L16 10l5 9z"/><path d="M10 8V4l3 1.2L10 6.4"/></svg>',
}[n]);

// Tryk: se dagen. Tryk igen: åbn den i kalenderen.
export function bindProgress(root) {
  if (root.querySelector('svg.chart')) { bindChart(root); return; }
  const svg = root.querySelector('svg.pv');
  if (!svg) return;
  const foot = root.querySelector('[data-foot]');
  const sel = svg.querySelector('.pv-sel');
  let cur = null;
  const find = e => {
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let best = null, bd = Infinity;
    for (const p of picks) { const d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; best = p; } }
    return bd < 16 ? best : null;
  };
  svg.addEventListener('click', e => {
    const p = find(e);
    if (!p) { cur = null; sel.setAttribute('r', 0); foot.innerHTML = foot.dataset.def; return; }
    if (cur === p) { if (p.k) location.hash = `#/kalender?dag=${p.k}`; return; } // anden gang: åbn
    cur = p;
    sel.setAttribute('cx', p.x); sel.setAttribute('cy', p.y); sel.setAttribute('r', 6.5);
    if (p.kind === 'peak') { foot.innerHTML = t('Toppen: hver eneste dag i perioden klaret'); return; }
    const r = dayRate(p.d);
    const when = cap(relDay(p.d));
    foot.innerHTML = r ? `<b>${when}</b> · ${t('{a} af {b}', { a: r.done, b: r.total })} · <b>${pct(r.rate)} %</b>${p.ms ? ' · ' + t('delmål nået') : ''} <span class="arrow">→</span>` : `<b>${when}</b> · ${t('Ingen mål den dag')}`;
  });
  foot.addEventListener('click', () => { if (cur?.k) location.hash = `#/kalender?dag=${cur.k}`; });
}

export function setView(v) {
  if (!VIEWS.some(x => x[0] === v)) return;
  setSetting('layout.progress', v);
  anim = true;
  hooks.refresh();
}
export const animateNext = () => { anim = true; };
