// Fælles byggeklodser, som flere sider bruger.
import { esc, icon, CHK, today, key, fromKey, shortDate, longDate, dayName, cap, hm, relDay, wdShort, pct } from './util.js';
import { ui, setting, streak, isDone, series, dayRate, daysSinceStart, futureCount, taskOf, daysLeft, notesFor, moodSeries } from './store.js';
import { MOODS, principlesShare } from './lists.js';
import { tilt } from './photos.js';
import { t, tn } from './i18n.js';

export const phead = (crumb, back = '#/', right = '<span></span>') =>
  `<header class="phead"><a class="iconbtn" href="${back}" aria-label="${t('Tilbage')}">${icon('back')}</a><span class="label">${crumb}</span>${right}</header>`;

export const sh = (label, href, more = t('Se alle')) =>
  `<div class="sh"><span class="label">${label}</span><i class="rule"></i>${href ? `<a class="more" href="${href}">${more}</a>` : ''}</div>`;

export function daysLabel(days) {
  const s = [...days].sort().join('');
  if (s === '0123456') return t('Hver dag');
  if (s === '12345') return t('Hverdage');
  if (s === '06') return t('Weekend');
  return [1, 2, 3, 4, 5, 6, 0].filter(d => days.includes(d)).map(wdShort).join(' · ');
}

export const dagN = n => tn(n, '{n} dag', '{n} dage');
export const dlText = n => (n < 0 ? tn(-n, '{n} dag over', '{n} dage over') : n === 0 ? t('I dag') : n === 1 ? t('I morgen') : t('{n} dage tilbage', { n }));

// En række med flueben. Bruges til daglige mål, delmål og regler.
export function checkRow({ done, just, act, data, title, meta = '', href = '', cls = '' }) {
  const attrs = Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  const body = `<span class="task-main"><span class="task-text"><span class="task-title">${esc(title)}</span></span>${meta ? `<span class="task-meta">${meta}</span>` : ''}</span>`;
  return `<div class="task${done ? ' done' : ''}${just ? ' just' : ''}${cls ? ' ' + cls : ''}">
    <button class="chk" data-act="${act}" ${attrs} aria-pressed="${done}" aria-label="${esc(title)}">${CHK}</button>
    ${href ? `<a class="task-link" href="${href}">${body}${icon('chev')}</a>` : body}
  </div>`;
}

export function taskRow(g, date) {
  const n = streak(g);
  return checkRow({
    done: isDone(g.id, date), just: ui.just === g.id, act: 'toggle',
    data: { id: g.id, day: key(date) }, title: g.title, href: `#/maal/${g.id}`,
    meta: (n >= 2 ? t('{n} dage i træk', { n }) : daysLabel(g.days)) + (taskOf(g) ? `<span class="for-tag">${icon('target')}${esc(taskOf(g).title)}</span>` : ''),
  });
}

// ── Gyldent snit-spiral (pynt) ────────────────────────────
export function spiral(size, cls = '', turns = 9) {
  const phi = (1 + Math.sqrt(5)) / 2;
  const f = v => Math.round(v * 10) / 10;
  let x = 0, y = 0, w = size, h = size / phi;
  let d = `M0,${f(h)}`, rects = '';
  for (let i = 0; i < turns; i++) {
    let s, sx, sy, ex, ey;
    switch (i % 4) {
      case 0: s = h; sx = x; sy = y; ex = x + s; ey = y; x += s; w -= s; break;
      case 1: s = w; sx = x; sy = y; ex = x + s; ey = y + s; y += s; h -= s; break;
      case 2: s = h; sx = x + w - s; sy = y; ex = x + w - s; ey = y + s; w -= s; break;
      default: s = w; sx = x; sy = y + h - s; ex = x; ey = y + h - s; h -= s; break;
    }
    d += ` A${f(s)},${f(s)} 0 0 1 ${f(ex)},${f(ey)}`;
    rects += `<rect x="${f(sx)}" y="${f(sy)}" width="${f(s)}" height="${f(s)}"/>`;
  }
  return `<svg class="spiral ${cls}" viewBox="0 0 ${size} ${f(size / phi)}" aria-hidden="true"><g class="sp-rects">${rects}</g><path class="sp-path" pathLength="1" d="${d}"/></svg>`;
}

export function petals(n, seed = 1) {
  if (!setting('petals')) return '';
  let out = '';
  for (let i = 0; i < n; i++) {
    const k = (i + 1) * 9301 * seed;
    const left = (k * 7) % 100;
    const dur = 9 + (k % 5) * 1.6;
    const delay = -((k * 3) % 90) / 10;
    const size = 7 + (k % 3) * 3;
    const dx = 30 + (k % 6) * 16;
    const rot = 160 + (k % 4) * 90;
    const y = Math.min(0.95, -delay / dur).toFixed(2); // hvor langt nede (til stille visning)
    out += `<i class="petal" style="left:${left}%;--d:${dur}s;--dl:${delay}s;--s:${size}px;--dx:${dx}px;--rot:${rot}deg;--y:${y}"></i>`;
  }
  return `<div class="petals" aria-hidden="true">${out}</div>`;
}

// ── Progressionsgraf ──────────────────────────────────────
function smooth(p) {
  if (!p.length) return '';
  const r = v => Math.round(v * 10) / 10;
  if (p.length < 3) return 'M' + p.map(q => `${r(q[0])},${r(q[1])}`).join(' L');
  let d = `M${r(p[0][0])},${r(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    d += ` C${r(p1[0] + (p2[0] - p0[0]) / 6)},${r(p1[1] + (p2[1] - p0[1]) / 6)} ${r(p2[0] - (p3[0] - p1[0]) / 6)},${r(p2[1] - (p3[1] - p1[1]) / 6)} ${r(p2[0])},${r(p2[1])}`;
  }
  return d;
}
const avgOf = a => { const v = a.filter(p => p.v != null); return v.length ? v.reduce((s, p) => s + p.v, 0) / v.length : null; };

// Knapperne 1 uge · 1 måned · Alt (graf, sti, statistik og journal)
export const periodSeg = (val, act, attr = 'v') => [[7, t('1 uge')], [30, t('1 måned')], ['alt', t('Alt')]]
  .map(([v, l]) => `<button class="${String(val) === String(v) ? 'on' : ''}" data-act="${act}" data-${attr}="${v}">${l}</button>`).join('');

export function chart(range) {
  const total = daysSinceStart();
  const n = range === 'alt' ? Math.max(total, 8) : range;
  const ser = series(n);
  const past = ser.slice(0, -1);
  const W = 320, H = 132, pl = 4, pr = 28, pt = 10, pb = 22;
  const X = i => pl + (i * (W - pl - pr)) / (n - 1);
  const Y = v => pt + (1 - v) * (H - pt - pb);
  const win = n <= 10 ? 1 : n <= 31 ? 5 : 7;
  const sm = [];
  past.forEach((p, i) => {
    const a = avgOf(past.slice(Math.max(0, i - win + 1), i + 1));
    if (a != null && p.v != null) sm.push([X(i), Y(a)]);
  });
  const line = smooth(sm);
  const area = sm.length ? `${line} L${sm.at(-1)[0]},${Y(0)} L${sm[0][0]},${Y(0)} Z` : '';
  const dots = past.map((p, i) => (p.v == null ? '' : `<circle class="ch-dot" cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="1.6"/>`)).join('');
  const tv = ser.at(-1).v;
  const last = sm.at(-1);
  const todayMark = tv == null || !last ? '' :
    `<path class="ch-dash" d="M${last[0]},${last[1]} L${X(n - 1)},${Y(tv)}"/><circle class="ch-today" cx="${X(n - 1)}" cy="${Y(tv)}" r="3.4"/>`;
  const grid = [1, 0.5, 0].map(v => `<line class="ch-grid" x1="${pl}" x2="${W - pr + 4}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ch-lbl" x="${W}" y="${Y(v) + 3}" text-anchor="end">${v * 100}</text>`).join('');
  const xl = `<text class="ch-lbl" x="${pl}" y="${H - 4}">${shortDate(ser[0].d)}</text><text class="ch-lbl" x="${X(n - 1)}" y="${H - 4}" text-anchor="end">${t('I dag')}</text>`;

  const avg = avgOf(past);
  let foot = '';
  if (total < 3) {
    foot = t('Grafen tegner sig, når du har brugt appen et par dage.');
  } else if (total - 1 >= 2 * (n - 1)) {
    const prev = avgOf(series(2 * n - 1).slice(0, n - 1));
    const dlt = Math.round(((avg || 0) - (prev || 0)) * 100);
    foot = `<b class="${dlt >= 0 ? 'up' : 'down'}">${t('{s}{n} point', { s: dlt >= 0 ? '+' : '−', n: Math.abs(dlt) })}</b> ${t('mod de {n} dage før', { n: n - 1 })}`;
  } else {
    const all = series(total).slice(0, -1);
    const a = avgOf(all.slice(0, 7)), b = avgOf(all.slice(-7));
    foot = `${t('Første uge')} <b>${pct(a)} %</b> <span class="arrow">→</span> ${t('sidste uge')} <b>${pct(b)} %</b>`;
  }
  const seg = periodSeg(range, 'range', 'n');

  return `<div class="ch-head"><div><b class="num">${pct(avg)}<small>%</small></b><span class="label">${t('Snit pr. dag')}</span></div><div class="seg">${seg}</div></div>
  <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('Andel af daglige mål klaret pr. dag. Træk hen over grafen for at se hver dag.')}" data-n="${n}">
    <defs><linearGradient id="chg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--pink)" stop-opacity=".22"/><stop offset="1" style="stop-color:var(--pink)" stop-opacity="0"/></linearGradient></defs>
    ${grid}<path class="ch-area" d="${area}"/>${dots}<path class="ch-line" pathLength="1" d="${line}"/>${todayMark}${xl}
    <g class="ch-cur"><line x1="0" x2="0" y1="${pt - 4}" y2="${Y(0)}"/><circle r="4.2"/></g>
  </svg>
  <p class="ch-foot" data-foot>${foot}</p>`;
}

// Træk eller tryk på grafen: se dagen. Tryk igen på samme dag: åbn den under Daglige mål.
export function bindChart(root) {
  const svg = root.querySelector('svg.chart');
  if (!svg) return;
  const n = +svg.dataset.n;
  const ser = series(n);
  const W = 320, H = 132, pl = 4, pr = 28, pt = 10, pb = 22;
  const X = i => pl + (i * (W - pl - pr)) / (n - 1);
  const Y = v => pt + (1 - v) * (H - pt - pb);
  const cur = svg.querySelector('.ch-cur');
  const foot = root.querySelector('[data-foot]');
  let idx = -1, last = -1, moved = false;

  const pick = e => {
    const r = svg.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    return Math.max(0, Math.min(n - 1, Math.round(((x - pl) * (n - 1)) / (W - pl - pr))));
  };
  const show = i => {
    idx = i;
    const p = ser[i];
    const r = dayRate(p.d);
    cur.classList.add('on');
    cur.querySelector('line').setAttribute('x1', X(i));
    cur.querySelector('line').setAttribute('x2', X(i));
    const c = cur.querySelector('circle');
    c.style.display = r ? '' : 'none';
    if (r) { c.setAttribute('cx', X(i)); c.setAttribute('cy', Y(r.rate)); }
    const when = cap(relDay(p.d));
    foot.innerHTML = r
      ? `<b>${when}</b> · ${t('{a} af {b}', { a: r.done, b: r.total })} · <b>${pct(r.rate)} %</b> <span class="arrow">→</span>`
      : `<b>${when}</b> · ${t('Ingen mål den dag')}`;
  };

  svg.addEventListener('pointerdown', e => { moved = false; last = idx; show(pick(e)); });
  svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.buttons) { const i = pick(e); if (i !== idx) { moved = moved || e.buttons > 0; show(i); } } });
  svg.addEventListener('click', () => {
    if (idx < 0 || moved || last !== idx || !dayRate(ser[idx].d)) return;
    location.hash = `#/kalender?dag=${key(ser[idx].d)}`; // anden gang på samme dag åbner den
  });
  foot.addEventListener('click', () => { if (idx >= 0 && dayRate(ser[idx].d)) location.hash = `#/kalender?dag=${key(ser[idx].d)}`; });
}

// Humørkurve til journalen (1 = tung, 5 = stærk)
export function moodCurve(days) {
  const vals = moodSeries(days);
  const n = vals.length;
  const W = 320, H = 70, pl = 4, pr = 40, pt = 8, pb = 8;
  const X = i => pl + (i * (W - pl - pr)) / Math.max(1, n - 1);
  const Y = v => pt + (1 - (v - 1) / 4) * (H - pt - pb);
  const pts = vals.map((v, i) => (v == null ? null : [X(i), Y(v)])).filter(Boolean);
  if (pts.length < 2) return `<p class="empty mc-empty">${t('Skriv et par refleksioner, så tegner humørkurven sig her.')}</p>`;
  const line = smooth(pts);
  const dots = pts.map(([x, y]) => `<circle class="mc-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2"/>`).join('');
  const lbl = [[5, MOODS[4]], [3, MOODS[2]], [1, MOODS[0]]].map(([v, l]) => `<line class="ch-grid" x1="${pl}" x2="${W - pr + 6}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ch-lbl" x="${W}" y="${Y(v) + 3}" text-anchor="end">${t(l)}</text>`).join('');
  return `<svg class="mcurve" viewBox="0 0 ${W} ${H}" aria-label="${t('Humør pr. dag')}">${lbl}<path class="mc-line" pathLength="1" d="${line}"/>${dots}</svg>`;
}

const moodDots = m => `<span class="moodots">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= m ? 'on' : ''}"></i>`).join('')}</span>`;

// ── Fremtidige mål ────────────────────────────────────────
export function futureRow(f) {
  const c = futureCount(f);
  const p = pct(c.rate);
  const line = c.task
    ? `${t('Daglig opgave')}: ${esc(c.task.title)} · ${t('{a} af {b}', { a: c.done, b: dagN(c.total) })}${isDone(c.task.id, today()) ? ' · ' + t('klaret i dag') : ''}`
    : t('Mangler en daglig opgave');
  return `<a class="frow" href="#/maal/${f.id}">
    <div class="frow-top"><span class="label gold">${esc(t(f.area))}</span><span class="label">${dlText(daysLeft(f))}</span></div>
    <div class="frow-title">${esc(f.title)}</div>
    <div class="frow-bar"><div class="bar"><i style="width:${p}%"></i></div><b>${p} %</b></div>
    <div class="frow-next${c.task ? '' : ' need'}">${line}</div>
  </a>`;
}

// ── Journal ───────────────────────────────────────────────
// Små prints af billederne, lagt let skævt oven på hinanden
const phStrip = e => (e.photos?.length
  ? `<span class="jr-phs">${e.photos.slice(0, 3).map((p, i) => `<span class="jr-ph" style="--r:${tilt(i)}deg"><img data-photo="${esc(p.id)}" data-thumb alt=""></span>`).join('')}${e.photos.length > 3 ? `<span class="jr-more">+${e.photos.length - 3}</span>` : ''}</span>`
  : '');
const jmPh = e => (e.photos?.length ? `<span class="jm-ph" style="--r:${tilt(1)}deg"><img data-photo="${esc(e.photos[0].id)}" data-thumb alt="">${e.photos.length > 1 ? `<b>${e.photos.length}</b>` : ''}</span>` : '');

export function jMini(e) {
  const when = cap(relDay(fromKey(e.ts)));
  if (e.kind === 'tanke') {
    return `<a class="jmini" href="#/journal/${e.id}"><span class="label">${when} · ${t('Tanke')}</span>
      <span class="jm-main">${esc(e.text || (e.photos?.length ? t('Billede') : ''))}</span>
      ${jmPh(e)}<b class="jm-res tag">${esc(e.tag ? t(e.tag) : '')}</b></a>`;
  }
  return `<a class="jmini" href="#/journal/${e.id}"><span class="label">${when} · ${t('Refleksion')}</span>
    <span class="jm-main">${esc(e.title || t('Uden titel'))}<i>${esc(e.text || '')}</i></span>
    ${jmPh(e)}<b class="jm-res mood">${t(MOODS[(e.mood || 3) - 1])}</b></a>`;
}

export function jRow(e) {
  if (e.kind === 'tanke') {
    return `<a class="jrow tanke" href="#/journal/${e.id}">
      <span class="jr-time">${hm(e.ts)}</span>
      <span class="jr-main">${e.tag ? `<span class="tag">${esc(t(e.tag))}</span>` : ''}${e.text ? `<span class="jr-quote">${esc(e.text)}</span>` : ''}${phStrip(e)}</span>
    </a>`;
  }
  const m = e.mood || 3;
  const p = principlesShare(e);
  return `<a class="jrow" href="#/journal/${e.id}">
    <span class="jr-time">${hm(e.ts)}</span>
    <span class="jr-main"><span class="jr-title">${esc(e.title || t('Uden titel'))}</span><span class="jr-sub clamp">${esc(e.text || '')}</span>
      ${p != null && p < 1 ? (n => `<span class="jr-flag">${t('{a} af {b} principper', { a: Math.round(p * n), b: n })}</span>`)(Object.keys(e.principles).length) : ''}${phStrip(e)}</span>
    <span class="jr-res">${moodDots(m)}<small>${t(MOODS[m - 1])}</small></span>
  </a>`;
}

// ── Noter til et mål ──────────────────────────────────────
export function notesBlock(goalId) {
  const T = today();
  const list = notesFor(goalId);
  const noteDate = ts => { const d = fromKey(ts); return `${cap(relDay(d))} · ${hm(ts)}`; };
  return `${sh(t('Noter'))}
  <form class="card composer" data-form="note" data-g="${goalId}">
    <textarea name="t" rows="2" placeholder="${t('Skriv til målet …')}"></textarea>
    <div class="composer-foot"><span class="label">${cap(dayName(T))} · ${longDate(T)}</span><button class="btn btn-dark sm" type="submit">${t('Gem note')}</button></div>
  </form>
  <div class="notes">${list.length ? list.map(n => `<article class="note"><span class="label">${noteDate(n.ts)}</span><p>${esc(n.text)}</p></article>`).join('') : `<p class="empty">${t('Ingen noter endnu. Skriv den første.')}</p>`}</div>`;
}

