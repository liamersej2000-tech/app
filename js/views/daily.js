// Daglige mål: vælg en dag i ugen, sæt flueben, tilføj nye.
import { esc, icon, today, key, fromKey, addDays, wdShort, relDay, pct } from '../util.js';
import { t } from '../i18n.js';
import { ui, hooks, dailyActive, dailyResting, dayRate } from '../store.js';
import { phead, sh, taskRow, daysLabel } from '../comp.js';

function ring(v) {
  const c = 2 * Math.PI * 11;
  return `<svg class="ring" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11"/><circle class="ring-on" cx="14" cy="14" r="11" stroke-dasharray="${(c * (v || 0)).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
}

export function render({ q, enter }) {
  const T = today();
  // Kom du fra grafen (?dag=…), vises den dag
  if (enter && q?.get('dag')) ui.day = q.get('dag') === key(T) || q.get('dag') > key(T) ? null : q.get('dag');
  const sel = ui.day ? fromKey(ui.day) : T;
  const isToday = key(sel) === key(T);
  const r = dayRate(sel) || { done: 0, total: 0, rate: 0 };
  const active = dailyActive(sel);
  const resting = dailyResting(sel);

  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(T, i - 6);
    const dr = dayRate(d);
    const k = key(d);
    return `<button class="wd${k === key(sel) ? ' on' : ''}${i === 6 ? ' today' : ''}" data-act="pickday" data-day="${k}">
      <span class="label">${i === 6 ? t('I dag') : wdShort(d.getDay())}</span><b>${d.getDate()}</b>${ring(dr ? dr.rate : 0)}</button>`;
  }).join('');

  return `
${phead(t('Daglige mål'))}
<h1 class="title">${t('Daglige <span class="dim">mål</span>')}</h1>
<p class="sub">${t('De små ting. Hver dag.')}</p>

<div class="week">${week}</div>

<div class="dprog">
  <b class="num xl">${r.done}<small>/${r.total}</small></b>
  <div class="dprog-r"><span class="label">${isToday ? t('Klaret i dag') : t('Klaret {x}', { x: relDay(sel) })}</span><div class="bar"><i style="width:${pct(r.rate)}%"></i></div></div>
</div>

<div class="card list">
  ${active.map(g => taskRow(g, sel)).join('') || `<p class="empty">${t('Ingen mål denne dag.')}</p>`}
</div>
${isToday ? `<form class="add" data-form="add-daily" autocomplete="off">
  <input name="t" placeholder="${t('Nyt dagligt mål …')}" enterkeyhint="done" maxlength="80">
  <button type="submit" aria-label="${t('Tilføj')}">${icon('plus')}</button>
</form>` : `<button class="btn btn-ghost btn-block mt" data-act="pickday" data-day="${key(T)}">${t('Tilbage til i dag')}</button>`}

${resting.length ? `${sh(isToday ? t('Hviler i dag') : t('Hvilede denne dag'))}
<div class="card list resting">${resting.map(g => `<a class="task rest" href="#/maal/${g.id}"><span class="rest-dot"></span><span class="task-main"><span class="task-text"><span class="task-title">${esc(g.title)}</span></span><span class="task-meta">${daysLabel(g.days)}</span></span>${icon('chev')}</a>`).join('')}</div>` : ''}
`;
}

export const acts = {
  pickday(el) { ui.day = el.dataset.day === key(today()) ? null : el.dataset.day; hooks.refresh(); },
};
