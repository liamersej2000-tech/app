// Fremtidige mål: kort med fremgang, deadline og næste delmål, som kan krydses af direkte.
import { esc, icon, pct, today, key } from '../util.js';
import { ui, futureActive, futureProgress, futureCount, isDone, daysLeft } from '../store.js';
import { phead, checkRow, dlText, dagN } from '../comp.js';
import { t } from '../i18n.js';

function card(f) {
  const c = futureCount(f);
  const p = pct(c.rate);
  const T = today();
  let bottom;
  if (c.task) {
    // Dagens opgave kan sættes direkte på kortet
    const g = c.task;
    bottom = g.days.includes(T.getDay())
      ? checkRow({ done: isDone(g.id, T), just: ui.just === g.id, act: 'toggle', data: { id: g.id, day: key(T) }, title: g.title, meta: t('Dagens opgave'), cls: 'fc-next' })
      : `<p class="fc-done">${t('{x} hviler i dag.', { x: esc(g.title) })}</p>`;
  } else {
    bottom = `<p class="fc-done fc-need">${t('Tryk for at give målet en daglig opgave.')}</p>`;
  }
  return `<div class="card fcard" data-act="go" data-to="#/maal/${f.id}" role="link" tabindex="0">
    <div class="fc-top"><span class="label gold">${esc(t(f.area))}</span><span class="label">${dlText(daysLeft(f))}</span></div>
    <h3 class="fc-title">${esc(f.title)}</h3>
    ${f.why ? `<p class="fc-why">${esc(f.why)}</p>` : ''}
    <div class="fc-prog"><b class="num">${p}<small>%</small></b><div class="bar"><i style="width:${p}%"></i></div><span class="label">${c.task ? `${c.done}/${dagN(c.total)}` : t('{a}/{b} delmål', { a: c.done, b: c.total })}</span></div>
    ${bottom}
  </div>`;
}

export function render() {
  const fut = futureActive();
  const avg = fut.length ? fut.reduce((a, f) => a + futureProgress(f), 0) / fut.length : 0;
  return `
${phead(t('Fremtidige mål'))}
<h1 class="title">${t('Fremtidige <span class="dim">mål</span>')}</h1>
<p class="sub">${t('Hvor du er på vej hen.')}</p>
<section class="stats two">
  <div><b class="num">${fut.length}</b><span class="label">${t('Aktive mål')}</span></div>
  <div><b class="num">${pct(avg)}<small>%</small></b><span class="label">${t('Samlet fremgang')}</span></div>
</section>
<div class="fcards">${fut.map(card).join('') || `<p class="empty">${t('Ingen fremtidige mål endnu.')}</p>`}</div>
<button class="btn btn-ghost btn-block" data-act="sheet" data-sheet="new-future">${icon('plus')}${t('Nyt fremtidigt mål')}</button>`;
}
