// Lock in: vælg én ting og en tid, fokus, landing. Helt valgfrit – et flueben tæller lige så meget.
// Tre tilstande på samme side: vælg, kører (kun tingen og tiden) og landet.
import { esc, icon, today, key, pad, hm, localISO, fmtMins } from '../util.js';
import {
  st, ui, hooks, dailyActive, isDone, futureActive, findGoal,
  lockNow, lockLeft, lockStart, lockEnd, focusSince,
} from '../store.js';
import { phead, sh, checkRow, spiral, petals } from '../comp.js';
import { t, tn } from '../i18n.js';

const MIN = 1, MAX = 300; // du vælger selv: fra 1 minut til 5 timer
let opts = [];        // valgmuligheder på vælg-siden
let pick = null;      // { goal, ms, title } eller { custom: true }
let custom = '';
let mins = null;
let asking = false;   // "Vil du stoppe?" vises
let landed = null;    // den Lock in, der lige er landet
let tick = 0;
let wake = null;

export const cls = () => (lockNow() || landed ? 'is-lock' : 'is-editor');

// ── Hvad kan man låse sig inde med? ───────────────────────
function choices(q) {
  const T = today();
  const out = [];
  for (const g of dailyActive(T)) if (!isDone(g.id, T)) out.push({ goal: g.id, ms: null, title: g.title, meta: t('Dagligt mål') });
  for (const f of futureActive()) {
    const m = f.milestones.find(x => !x.done);
    out.push(m ? { goal: f.id, ms: m.id, title: m.text, meta: f.title } : { goal: f.id, ms: null, title: f.title, meta: t('Fremtidigt mål') });
  }
  // Kom man fra et bestemt mål, står det øverst (også hvis det allerede er klaret i dag)
  const g = q.get('g');
  if (g) {
    const ms = q.get('m') || null;
    const i = out.findIndex(o => o.goal === g && o.ms === ms);
    if (i > 0) out.unshift(...out.splice(i, 1));
    if (i < 0) {
      const goal = findGoal(g);
      const m = ms && goal?.milestones?.find(x => x.id === ms);
      if (goal) out.unshift({ goal: g, ms: m ? ms : null, title: m ? m.text : goal.title, meta: m ? goal.title : g.startsWith('f') ? t('Fremtidigt mål') : t('Dagligt mål') });
    }
  }
  return out;
}

// En kopi, så "vist"-mærket ikke havner i de gemte data
const endNow = () => { const s = lockEnd(); return s ? { ...s } : null; };
const same = (a, b) => a && b && !a.custom && !b.custom && a.goal === b.goal && a.ms === b.ms;
const lastMins = () => st().focus.at(-1)?.planned || 25;
const clamp = n => Math.min(MAX, Math.max(MIN, Math.round(n)));
// Minus og plus: 1 ad gangen under 10 min, ellers til nærmeste 5
const step = (n, d) => clamp(d > 0 ? (n < 10 ? n + 1 : Math.floor(n / 5) * 5 + 5) : (n <= 10 ? n - 1 : Math.ceil(n / 5) * 5 - 5));
const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
};
const endAt = l => hm(localISO(new Date(l.start + l.mins * 60000)));
const minWord = n => (n === 1 ? t('minut') : t('minutter'));

// ── Vælg ──────────────────────────────────────────────────
function setup(q, enter) {
  opts = choices(q);
  if (enter) {
    pick = opts[0] || { custom: true };
    if (mins == null) mins = lastMins();
  }
  const today1 = focusSince(1), week = focusSince(7);
  const back = q.get('g') && findGoal(q.get('g')) ? `#/maal/${q.get('g')}` : '#/';

  const row = (o, i) => `<button class="pick${same(o, pick) ? ' on' : ''}" data-act="lkpick" data-i="${i}">
    <span class="dot"></span>
    <span class="task-main"><span class="task-title">${esc(o.title)}</span><span class="task-meta">${esc(o.meta)}</span></span>
  </button>`;

  return `
${phead(t('Lock in'), back)}
<h1 class="title">${t('Lock <span class="dim">in</span>')}</h1>
<p class="sub">${t('Én ting. Ingen støj.')}</p>
${week ? `<p class="lk-sum"><span class="label">${t('I dag')} · ${fmtMins(today1)}</span><span class="label">${t('7 dage')} · ${fmtMins(week)}</span></p>` : ''}

${sh(t('Hvad vil du fokusere på?'))}
<div class="card list lk-list">
  ${opts.map(row).join('')}
  <label class="pick custom${pick?.custom ? ' on' : ''}">
    <span class="dot"></span>
    <input data-lk="custom" value="${esc(custom)}" placeholder="${t('Noget andet …')}" maxlength="80" autocomplete="off" enterkeyhint="go">
  </label>
</div>

${sh(t('Hvor længe?'))}
<div class="lk-dur">
  <button class="lk-step" data-act="lkstep" data-d="-1" aria-label="${t('Kortere')}">${icon('minus')}</button>
  <label class="lk-val"><input type="number" inputmode="numeric" data-lk="mins" min="${MIN}" max="${MAX}" value="${mins}" aria-label="${t('Minutter')}" enterkeyhint="go"><span class="label">${minWord(mins)}</span></label>
  <button class="lk-step" data-act="lkstep" data-d="1" aria-label="${t('Længere')}">${icon('plus')}</button>
</div>

<p class="lk-note">${t('Helt valgfrit. Et flueben tæller lige så meget.')}</p>
<div class="savebar"><button class="btn btn-dark btn-block" data-act="lkgo">${icon('lock')}${t('Lock in')}</button></div>`;
}

// ── Kører ─────────────────────────────────────────────────
const R = 100;
function dial(l, left) {
  const f = Math.min(1, Math.max(0, 1 - left / (l.mins * 60000)));
  const a = f * Math.PI * 2;
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const t = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    const r1 = R + 9, r2 = R + (big ? 16 : 12);
    ticks += `<line class="${big ? 'big' : ''}" x1="${(110 + r1 * Math.cos(t)).toFixed(1)}" y1="${(110 + r1 * Math.sin(t)).toFixed(1)}" x2="${(110 + r2 * Math.cos(t)).toFixed(1)}" y2="${(110 + r2 * Math.sin(t)).toFixed(1)}"/>`;
  }
  return `<svg class="lk-ring" viewBox="-10 -10 240 240" aria-hidden="true">
    <g class="lk-ticks">${ticks}</g>
    <circle class="lk-track" cx="110" cy="110" r="${R}"/>
    <circle class="lk-on" cx="110" cy="110" r="${R}" pathLength="1" style="stroke-dashoffset:${(1 - f).toFixed(4)}"/>
    <circle class="lk-tip" cx="${(110 + R * Math.cos(a)).toFixed(2)}" cy="${(110 + R * Math.sin(a)).toFixed(2)}" r="4"/>
  </svg>`;
}

function running(l) {
  const left = lockLeft(l);
  const g = l.goal && findGoal(l.goal);
  const meta = l.ms ? `${t('Delmål')} · ${esc(g?.title || '')}` : g ? (l.goal.startsWith('f') ? t('Fremtidigt mål') : t('Dagligt mål')) : '';
  const foot = asking
    ? `<p class="lk-ask">${t('Der er {x} tilbage. Vil du stoppe?', { x: fmtMins(Math.max(1, Math.ceil(left / 60000))) })}</p>
       <div class="lk-row"><button class="btn btn-ghost" data-act="lkyes">${t('Stop')}</button><button class="btn btn-dark" data-act="lkno">${t('Fortsæt')}</button></div>`
    : `<button class="btn btn-ghost btn-block" data-act="lkstop">${t('Stop')}</button>`;
  return `<div class="lock run">
  ${spiral(560, 'lk-spiral')}
  <div class="lk-in">
    <span class="label gold">${t('Lock in')}</span>
    <h1 class="lk-title">${esc(l.title)}</h1>
    ${meta ? `<span class="label">${meta}</span>` : ''}
    <div class="lk-dial">${dial(l, left)}
      <div class="lk-time"><b class="num${l.mins >= 60 ? ' long' : ''}" data-lk="t">${clock(left)}</b><span class="label">${t('Slut kl. {x}', { x: endAt(l) })}</span></div>
    </div>
  </div>
  <div class="lk-foot">${foot}</div>
</div>`;
}

function paint(root, l, left) {
  const t = root.querySelector('[data-lk="t"]');
  if (t) t.textContent = clock(left);
  const f = Math.min(1, Math.max(0, 1 - left / (l.mins * 60000)));
  const on = root.querySelector('.lk-on');
  if (on) on.style.strokeDashoffset = (1 - f).toFixed(4);
  const tip = root.querySelector('.lk-tip');
  if (tip) {
    const a = f * Math.PI * 2;
    tip.setAttribute('cx', (110 + R * Math.cos(a)).toFixed(2));
    tip.setAttribute('cy', (110 + R * Math.sin(a)).toFixed(2));
  }
}

// ── Landet ────────────────────────────────────────────────
function landing(s) {
  s.shown = true;
  const T = today();
  const g = s.goal && findGoal(s.goal);
  let check = '';
  if (g && s.ms) {
    const m = g.milestones?.find(x => x.id === s.ms);
    if (m) check = checkRow({ done: m.done, just: ui.just === m.id, act: 'ms', data: { goal: g.id, id: m.id }, title: m.done ? t('Delmålet er klaret') : t('Sæt flueben ved delmålet'), cls: 'bigtask nostrike' });
  } else if (g && !g.milestones && g.days.includes(T.getDay())) {
    const done = isDone(g.id, T);
    check = checkRow({ done, just: ui.just === g.id, act: 'toggle', data: { id: g.id, day: key(T) }, title: done ? t('Klaret i dag') : t('Markér som klaret i dag'), cls: 'bigtask nostrike' });
  }
  return `<div class="lock land">
  ${petals(7, 5)}
  <div class="lk-in">
    <span class="label gold">${s.full ? t('Landet') : t('Stoppet')}</span>
    <b class="num xxl">${s.mins}<small>${t('min')}</small></b>
    <h1 class="lk-title">${esc(s.title)}</h1>
    <p class="sub">${s.full ? t('Hele vejen. Godt gået.') : t('Stoppet før tid. Det tæller stadig.')}</p>
    ${check ? `<div class="lk-check">${check}</div>` : ''}
  </div>
  <div class="lk-foot">
    <a class="btn btn-dark btn-block" href="#/">${t('Til forsiden')}</a>
    <button class="linkbtn" data-act="lkagain">${t('Ny lock in')}</button>
  </div>
</div>`;
}

// ── Side ──────────────────────────────────────────────────
export function render({ q, enter }) {
  if (lockNow() && lockLeft() <= 0) { landed = endNow(); asking = false; } // tiden gik, mens du var væk
  if (enter && landed?.shown) landed = null;
  const l = lockNow();
  if (l) return running(l);
  if (landed && landed.mins >= 1) return landing(landed);
  landed = null;
  return setup(q, enter);
}

export function bind(root) {
  clearInterval(tick);
  const l = lockNow();
  if (l) {
    keepAwake();
    tick = setInterval(() => {
      if (!root.querySelector('.lock.run') || !lockNow()) { clearInterval(tick); releaseWake(); return; }
      const left = lockLeft();
      if (left <= 0) { clearInterval(tick); finish(); return; }
      paint(root, l, left);
    }, 500);
    return;
  }
  releaseWake();
  root.oninput = e => {
    const k = e.target.dataset?.lk;
    if (k === 'mins') {
      const n = parseInt(e.target.value, 10);
      if (n >= MIN) mins = Math.min(MAX, n);
      const lbl = e.target.nextElementSibling;
      if (lbl) lbl.textContent = minWord(n);
      return;
    }
    if (k !== 'custom') return;
    custom = e.target.value;
    pick = { custom: true };
    root.querySelectorAll('.pick').forEach(p => p.classList.toggle('on', p.classList.contains('custom')));
  };
  root.querySelectorAll('[data-lk="custom"], [data-lk="mins"]').forEach(el => {
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); acts.lkgo(); } });
  });
  const mi = root.querySelector('[data-lk="mins"]');
  if (mi) {
    mi.addEventListener('focus', () => mi.select());
    mi.addEventListener('blur', () => { mi.value = mins; }); // ryd op i fx tomt felt eller 999
  }
}

function finish() {
  landed = endNow();
  asking = false;
  releaseWake();
  hooks.enter();
}

// Hold skærmen tændt, mens den kører (hvor telefonen tillader det)
async function keepAwake() {
  try {
    if (!wake && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wake = await navigator.wakeLock.request('screen');
      wake.addEventListener('release', () => { wake = null; });
    }
  } catch { wake = null; }
}
function releaseWake() { try { wake?.release(); } catch { /* ingen */ } wake = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && document.querySelector('.lock.run')) keepAwake();
});

function shake(el) {
  el?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
}

export const acts = {
  lkpick(el) { pick = opts[+el.dataset.i] || null; hooks.refresh(); },
  lkstep(el) {
    mins = step(mins, +el.dataset.d);
    const mi = document.querySelector('[data-lk="mins"]');
    if (mi) { mi.value = mins; mi.nextElementSibling.textContent = minWord(mins); }
  },
  lkgo() {
    const title = pick?.custom ? custom.trim() : pick?.title;
    if (!title) {
      const input = document.querySelector('[data-lk="custom"]');
      shake(input?.closest('.pick')); input?.focus();
      return;
    }
    const mi = document.querySelector('[data-lk="mins"]');
    const n = parseInt(mi?.value ?? mins, 10);
    if (!(n >= MIN)) { shake(mi?.closest('.lk-dur')); mi?.focus(); return; }
    mins = clamp(n);
    lockStart(pick.custom ? { title, mins } : { title, goal: pick.goal, ms: pick.ms, mins });
    asking = false;
    hooks.enter();
  },
  lkstop() { asking = true; hooks.refresh(); },
  lkno() { asking = false; hooks.refresh(); },
  lkyes() { finish(); },
  lkagain() { landed = null; hooks.enter(); },
};
