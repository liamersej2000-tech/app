// Kalender: kig tilbage på din proces. Hver dag viser, hvad du nåede, og et tryk viser alt, der er gemt den dag.
import { esc, icon, key, fromKey, today, addDays, cap, dayName, longDate, hm, pct, fmtMins, MONTHS, DLETTER } from '../util.js';
import { st, ui, hooks, dayLog, monthStats, futureProgress } from '../store.js';
import { phead, sh, checkRow, jRow } from '../comp.js';
import { printHTML, openViewer } from '../photos.js';

const first = d => new Date(d.getFullYear(), d.getMonth(), 1);

export function render({ q, enter }) {
  const T = today();
  const start = fromKey(st().user.start);
  if (enter) {
    const qd = q?.get('dag');
    const d = qd && /^\d{4}-\d{2}-\d{2}$/.test(qd) ? fromKey(qd) : T;
    ui.cday = key(d > T ? T : d < start ? start : d);
    ui.cmonth = first(fromKey(ui.cday));
  }
  ui.cmonth ||= first(T);
  ui.cday ||= key(T);
  const M = ui.cmonth;
  const y = M.getFullYear(), m = M.getMonth();
  const canPrev = M > first(start);
  const canNext = M < first(T);
  const ms = monthStats(y, m);

  return `
${phead('Kalender')}
<h1 class="title">Din <span class="dim">kalender</span></h1>
<p class="sub">Alt, du har gjort. Dag for dag.</p>

<div class="card cal">
  <div class="cal-head">
    <button class="iconbtn sm" data-act="calmon" data-d="-1" aria-label="Forrige måned"${canPrev ? '' : ' disabled'}>${icon('back')}</button>
    <b class="cal-month">${cap(MONTHS[m])} <span class="dim">${y}</span></b>
    <button class="iconbtn sm" data-act="calmon" data-d="1" aria-label="Næste måned"${canNext ? '' : ' disabled'}>${icon('chev')}</button>
  </div>
  <div class="cal-grid cal-wd">${[1, 2, 3, 4, 5, 6, 0].map(i => `<span>${DLETTER[i]}</span>`).join('')}</div>
  <div class="cal-grid">${cells(y, m, T, start)}</div>
  <div class="cal-legend">
    <span><i class="lg-fill"></i>Daglige mål</span>
    <span><i class="dot j"></i>Refleksion</span>
    <span><i class="dot l"></i>Lock in</span>
    <span><i class="dot s"></i>Delmål</span>
    <span><i class="dot p"></i>Billeder</span>
  </div>
</div>

<div class="cal-sum">
  <div><b class="num">${ms.rate == null ? '—' : pct(ms.rate)}<small>${ms.rate == null ? '' : '%'}</small></b><span class="label">Snit</span></div>
  <div><b class="num">${ms.perfect}</b><span class="label">Alt klaret</span></div>
  <div><b class="num">${ms.refl}</b><span class="label">Refleksioner</span></div>
  <div><b class="num">${ms.mins >= 60 ? Math.round(ms.mins / 60) + '<small>t</small>' : ms.mins + '<small>m</small>'}</b><span class="label">Lock in</span></div>
</div>

${dayDetail(fromKey(ui.cday), T)}`;
}

function cells(y, m, T, start) {
  const firstDay = new Date(y, m, 1);
  const lead = (firstDay.getDay() + 6) % 7; // mandag først
  const out = [];
  for (let i = 0; i < lead; i++) out.push('<span class="cd blank"></span>');
  const Tk = key(T);
  const Sk = key(start);
  for (let d = firstDay; d.getMonth() === m; d = addDays(d, 1)) {
    const k = key(d);
    const n = d.getDate();
    if (k > Tk || k < Sk) { out.push(`<span class="cd off">${n}</span>`); continue; }
    const log = dayLog(d);
    const r = log.rate;
    const lvl = r ? (r.done === r.total ? 4 : Math.ceil(r.rate * 3)) : 0; // 0–3, 4 = alt klaret
    const hasJ = log.journal.some(e => e.kind === 'dag');
    const hasP = log.journal.some(e => e.photos?.length);
    const dots = `${hasJ ? '<i class="dot j"></i>' : ''}${hasP ? '<i class="dot p"></i>' : ''}${log.focus.length ? '<i class="dot l"></i>' : ''}${log.ms.length ? '<i class="dot s"></i>' : ''}`;
    const label = `${cap(dayName(d))} ${longDate(d)}${r ? `, ${r.done} af ${r.total} daglige mål` : ''}`;
    out.push(`<button class="cd lv${lvl}${k === Tk ? ' today' : ''}${k === ui.cday ? ' sel' : ''}" data-act="calday" data-k="${k}" aria-label="${label}" aria-pressed="${k === ui.cday}">
      <span class="cd-n">${n}</span><span class="cd-dots">${dots}</span></button>`);
  }
  return out.join('');
}

function dayDetail(d, T) {
  const k = key(d);
  const log = dayLog(d);
  const isToday = k === key(T);
  const r = log.rate;
  const head = `<div class="cday-head">
    <div><span class="label gold">${isToday ? 'I dag' : cap(dayName(d))}</span><h2 class="title sm">${longDate(d)}</h2></div>
    ${r ? `<div class="cday-rate${r.done === r.total ? ' full' : ''}"><b class="num">${r.done}<small>/${r.total}</small></b><span class="label">${r.done === r.total ? 'Alt klaret' : 'Klaret'}</span></div>` : ''}
  </div>`;

  const parts = [];
  if (log.goals.length) {
    parts.push(`${sh('Daglige mål')}<div class="card list">${log.goals.map(({ g, done }) => checkRow({
      done, just: ui.just === g.id, act: 'toggle', data: { id: g.id, day: k }, title: g.title, href: `#/maal/${g.id}`,
      meta: done ? 'Klaret' : isToday ? 'Mangler endnu' : 'Ikke klaret',
    })).join('')}</div>`);
  }
  if (log.ms.length) {
    parts.push(`${sh('Delmål klaret')}<div class="card list">${log.ms.map(({ f, m }) => `<a class="cline" href="#/maal/${f.id}">
      <i class="cl-ic s">${icon('target')}</i><span class="s2-main"><b>${esc(m.text)}</b><i>${esc(f.title)} · nu ${pct(futureProgress(f))} %</i></span>${icon('chev')}</a>`).join('')}</div>`);
  }
  const pics = log.journal.flatMap(e => e.photos || []);
  if (pics.length) {
    parts.push(`${sh(`Billeder · ${pics.length}`)}<div class="prints gallery">${pics.map((p, i) => printHTML(p, i, `<button class="print-open" data-act="calph" data-i="${i}" aria-label="Se billede ${i + 1}"></button>`)).join('')}</div>`);
  }
  if (log.journal.length) {
    parts.push(`${sh('Journal')}<div class="card list jlist">${log.journal.map(jRow).join('')}</div>`);
  } else if (k >= key(addDays(T, -6))) {
    parts.push(`${sh('Journal')}<a class="btn btn-ghost btn-block" href="#/journal/ny?type=dag&dato=${k}">${icon('pen')}Skriv en refleksion${isToday ? '' : ' til dagen'}</a>`);
  }
  if (log.focus.length) {
    const tot = log.focus.reduce((a, f) => a + f.mins, 0);
    parts.push(`${sh(`Lock in · ${fmtMins(tot)}`)}<div class="card list">${log.focus.map(f => `<div class="cline">
      <i class="cl-ic l">${icon('lock')}</i><span class="s2-main"><b>${esc(f.title)}</b><i>${hm(f.ts)} · ${f.full ? 'Landet' : 'Stoppet'}</i></span><em class="s2-status">${fmtMins(f.mins)}</em></div>`).join('')}</div>`);
  }
  if (log.notes.length) {
    parts.push(`${sh('Noter')}<div class="notes">${log.notes.map(n => `<a class="note" href="#/maal/${n.goal}"><span class="label">${hm(n.ts)}${n.goalTitle ? ' · ' + esc(n.goalTitle) : ''}</span><p>${esc(n.text)}</p></a>`).join('')}</div>`);
  }
  if (!parts.length) parts.push('<p class="empty">Intet gemt denne dag.</p>');
  return `<section class="cday">${head}${parts.join('')}</section>`;
}

export const acts = {
  calmon(el) {
    const M = ui.cmonth;
    ui.cmonth = new Date(M.getFullYear(), M.getMonth() + +el.dataset.d, 1);
    // Vælg den sidste dag med data i måneden, du skifter til
    const T = today();
    const startD = fromKey(st().user.start);
    let d = new Date(ui.cmonth.getFullYear(), ui.cmonth.getMonth() + 1, 0);
    if (d > T) d = T;
    if (d < startD) d = startD;
    ui.cday = key(d);
    hooks.refresh();
  },
  calph(el) {
    const d = fromKey(ui.cday);
    const pics = dayLog(d).journal.flatMap(e => e.photos || []);
    openViewer(pics, +el.dataset.i, `${cap(dayName(d))} ${longDate(d)}`);
  },
  calday(el) {
    ui.cday = el.dataset.k;
    hooks.refresh();
    document.querySelector('.cday')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  },
};
