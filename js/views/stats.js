// Statistik: hvordan det går, samlet ét sted. Daglige mål, ugedage, journal, fremtidige mål og Lock in.
import { esc, pct, dec1, fmtMins, wdName, wdLetter } from '../util.js';
import { st, ui, hooks, dailyStats, milestonesDone, focusStats, journalStats, futureActive, futureProgress } from '../store.js';
import { phead, sh, moodCurve, futureRow, periodSeg } from '../comp.js';
import { MOODS } from '../lists.js';
import { t, getLang } from '../i18n.js';

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // mandag først
// Dansk: "om mandagen"; andre sprog bruger bare dagens navn
const wdDef = d => wdName(d) + (getLang() === 'da' ? 'en' : '');

function weekdays(w) {
  const known = ORDER.filter(d => w[d] != null);
  if (!known.length) return '';
  const best = known.reduce((a, d) => (w[d] > w[a] ? d : a));
  const worst = known.reduce((a, d) => (w[d] < w[a] ? d : a));
  const bars = ORDER.map(d => {
    const v = w[d];
    return `<div class="wb${d === best ? ' best' : ''}">
      <span class="wb-v">${v == null ? '' : pct(v)}</span>
      <span class="wb-track"><i style="height:${v == null ? 0 : Math.max(3, pct(v))}%"></i></span>
      <span class="label">${wdLetter(d)}</span>
    </div>`;
  }).join('');
  const line = best === worst ? ''
    : `<p class="s-foot">${t('Stærkest om <b>{a}</b>. Sværest om <b>{b}</b>.', { a: wdDef(best), b: wdDef(worst) })}</p>`;
  return `${sh(t('Ugedage'))}<div class="card wcard"><div class="wbars">${bars}</div>${line}</div>`;
}

function goalRows(goals) {
  if (!goals.length) return '';
  return `${sh(t('Daglige mål'), '#/daglige')}
  <div class="card list">${goals.map(x => `<a class="srow" href="#/maal/${x.g.id}">
    <span class="sr-top"><span class="sr-title">${esc(x.g.title)}</span><b>${pct(x.rate)}<small>%</small></b></span>
    <span class="bar"><i style="width:${pct(x.rate)}%"></i></span>
    <span class="task-meta">${t('{a} af {b} dage', { a: x.done, b: x.total })}${x.streak >= 2 ? ' · ' + t('{n} i træk nu', { n: x.streak }) : ''}</span>
  </a>`).join('')}</div>`;
}

function journal(per) {
  const j = journalStats(per);
  const word = j.mood == null ? '—' : t(MOODS[Math.round(j.mood) - 1]);
  return `${sh(t('Journal'), '#/journal', t('Åbn'))}
  <div class="card jstats">
    <div class="js-main">
      <div><span class="label">${t('Skrevet')}</span><b class="num">${j.written}<small>/${t('{n} dage', { n: j.of })}</small></b></div>
      <div class="js-mood"><span class="label">${t('Humør')}</span><b>${word}</b></div>
    </div>
    ${moodCurve(per)}
    <div class="js-grid">
      <div><b class="num">${j.streak}</b><span class="label">${t('I træk')}</span></div>
      <div><b class="num">${dec1(j.mood)}</b><span class="label">${t('Gns. humør')}</span></div>
      <div><b class="num">${j.principles == null ? '—' : pct(j.principles) + '<small>%</small>'}</b><span class="label">${t('Principper')}</span></div>
      <div><b class="num">${j.count}</b><span class="label">${t('Indførsler')}</span></div>
    </div>
  </div>`;
}

function future(per) {
  const fut = futureActive();
  if (!fut.length) return '';
  const avg = fut.reduce((a, f) => a + futureProgress(f), 0) / fut.length;
  const n = milestonesDone(per);
  return `${sh(t('Fremtidige mål'), '#/fremtidige')}
  <p class="s-lead">${t('<b>{p} %</b> samlet fremgang · <b>{n}</b> delmål klaret i perioden', { p: pct(avg), n })}</p>
  <div class="card list">${fut.map(futureRow).join('')}</div>`;
}

// Lock in vises kun, hvis den er brugt. Den er valgfri.
function lockin(per) {
  if (!st().focus.length) return '';
  const f = focusStats(per);
  const max = f.top[0]?.mins || 1;
  return `${sh(t('Lock in'), '#/lockin', t('Start'))}
  <div class="card jstats">
    <div class="js-main"><div><span class="label">${t('Fokus i perioden')}</span><b class="num">${fmtMins(f.mins).replace(/(\d) ([^\d\s]+)/g, '$1<small>$2</small>')}</b></div></div>
    ${f.top.length ? `<div class="ftop">${f.top.map(t => `<div class="ft"><span class="ft-top"><span>${esc(t.title)}</span><b>${fmtMins(t.mins)}</b></span><span class="bar"><i style="width:${Math.round((t.mins / max) * 100)}%"></i></span></div>`).join('')}</div>`
    : `<p class="empty">${t('Ingen Lock in i perioden.')}</p>`}
    <div class="js-grid three">
      <div><b class="num">${f.count}</b><span class="label">${t('Gange')}</span></div>
      <div><b class="num">${f.avg}<small>${t('min')}</small></b><span class="label">${t('Gns. længde')}</span></div>
      <div><b class="num">${f.full}</b><span class="label">${t('Hele vejen')}</span></div>
    </div>
  </div>`;
}

export function render() {
  const per = ui.speriod;
  const d = dailyStats(per);
  const seg = periodSeg(per, 'sper');
  const head = `
${phead(t('Statistik'))}
<h1 class="title">${t('Din <span class="dim">statistik</span>')}</h1>
<p class="sub">${t('Hvordan det går. Samlet ét sted.')}</p>
<div class="seg wide">${seg}</div>`;

  if (!d.n) return `${head}<p class="empty">${t('Kom tilbage i morgen. Statistikken regnes på hele dage.')}</p>`;

  const dlt = d.prev == null || d.rate == null ? null : Math.round((d.rate - d.prev) * 100);
  const best = d.goals.reduce((a, x) => Math.max(a, x.streak), 0);
  return `${head}
<div class="card shero">
  <div class="js-main">
    <div><span class="label">${t('Daglige mål · snit')}</span><b class="num xl">${pct(d.rate)}<small>%</small></b></div>
    ${dlt == null ? '' : `<div class="sh-delta"><b class="${dlt >= 0 ? 'up' : 'down'}">${t('{s}{n} point', { s: dlt >= 0 ? '+' : '−', n: Math.abs(dlt) })}</b><span class="label">${t('mod perioden før')}</span></div>`}
  </div>
  <div class="js-grid three">
    <div><b class="num">${d.perfect}<small>/${d.counted}</small></b><span class="label">${t('Alt klaret')}</span></div>
    <div><b class="num">${best}</b><span class="label">${t('Stime nu')}</span></div>
    <div><b class="num">${milestonesDone(per)}</b><span class="label">${t('Delmål')}</span></div>
  </div>
</div>
${goalRows(d.goals)}
${weekdays(d.weekdays)}
${journal(per)}
${future(per)}
${lockin(per)}`;
}

export const acts = {
  sper(el) { const v = el.dataset.v; ui.speriod = v === 'alt' ? 'alt' : +v; hooks.refresh(); },
};
