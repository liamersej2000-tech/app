// Journal: refleksioner og tanker, grupperet pr. dag, med nøgletal og humørkurve øverst.
import { icon, fromKey, cap, relDay, pct, dec1 } from '../util.js';
import { ui, hooks, journalSince, journalStats } from '../store.js';
import { phead, moodCurve, jRow } from '../comp.js';
import { MOODS } from '../lists.js';
import { t } from '../i18n.js';

export function render() {
  const per = ui.jperiod;
  const s = journalStats(per);
  const list = journalSince(per).filter(e => ui.jfilter === 'alle' || e.kind === ui.jfilter);

  const groups = [];
  for (const e of list) {
    const k = e.ts.slice(0, 10);
    if (!groups.length || groups.at(-1).k !== k) groups.push({ k, items: [] });
    groups.at(-1).items.push(e);
  }
  const seg = (name, val, items) => items.map(([v, l]) => `<button class="${val === v ? 'on' : ''}" data-act="${name}" data-v="${v}">${l}</button>`).join('');
  const perLabel = per === 'alt' ? t('Alt') : per === 7 ? t('1 uge') : t('1 måned');
  const moodWord = s.mood == null ? '' : t(MOODS[Math.round(s.mood) - 1]);

  return `
${phead(t('Journal'), '#/', `<a class="iconbtn" href="#/journal/ny?type=dag" aria-label="${t('Ny refleksion')}">${icon('plus')}</a>`)}
<h1 class="title">${t('Min <span class="dim">journal</span>')}</h1>
<p class="sub">${t('Skriv det ned. Så kan du se det.')}</p>

<div class="seg wide">${seg('jper', String(per), [['7', t('1 uge')], ['30', t('1 måned')], ['alt', t('Alt')]])}</div>

<div class="card jstats">
  <div class="js-main">
    <div><span class="label">${t('Skrevet')} · ${perLabel}</span><b class="num">${s.written}<small>/${t('{n} dage', { n: s.of })}</small></b></div>
    <div class="js-mood"><span class="label">${t('Humør')}</span><b>${moodWord || '—'}</b></div>
  </div>
  ${moodCurve(per)}
  <div class="js-grid">
    <div><b class="num">${s.streak}</b><span class="label">${t('I træk')}</span></div>
    <div><b class="num">${dec1(s.mood)}</b><span class="label">${t('Gns. humør')}</span></div>
    <div><b class="num">${s.principles == null ? '—' : pct(s.principles) + '<small>%</small>'}</b><span class="label">${t('Principper')}</span></div>
    <div><b class="num">${s.count}</b><span class="label">${t('Indførsler')}</span></div>
  </div>
</div>

<div class="jactions">
  <a class="btn btn-dark" href="#/journal/ny?type=dag">${icon('pen')}${t('Refleksion')}</a>
  <a class="btn btn-light" href="#/journal/ny?type=tanke">${icon('spark')}${t('Tanke')}</a>
</div>
<a class="lklink" href="#/principper">${icon('spark')}<span>${t('Mine principper')}</span></a>

<div class="filters">${seg('jfilter', ui.jfilter, [['alle', t('Alle')], ['dag', t('Refleksioner')], ['tanke', t('Tanker')]])}</div>

${groups.map(g => `<div class="jday"><span class="label">${cap(relDay(fromKey(g.k)))}</span></div>
  <div class="card list">${g.items.map(jRow).join('')}</div>`).join('') || `<p class="empty">${t('Intet skrevet i denne periode.')}</p>`}`;
}

export const acts = {
  jper(el) { const v = el.dataset.v; ui.jperiod = v === 'alt' ? 'alt' : +v; hooks.refresh(); },
  jfilter(el) { ui.jfilter = el.dataset.v; hooks.refresh(); },
};
