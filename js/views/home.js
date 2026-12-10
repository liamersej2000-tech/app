// Forsiden: alle resultater samlet + knapper videre.
import { esc, icon, today, key, dayName, longDate, cap, greeting, pct, fmtMins } from '../util.js';
import { st, ui, dailyActive, dayRate, series, daysSinceStart, futureActive, futureProgress, journalSorted, journalStreak, lockNow, lockLeft, focusSince, setting } from '../store.js';
import { sh, taskRow, spiral, petals, futureRow, jMini } from '../comp.js';
import { progressCard, bindProgress, animateNext } from '../progress.js';
import { t, tn } from '../i18n.js';

export const bind = root => bindProgress(root);

export function render({ enter } = {}) {
  if (enter) animateNext(); // progressionen tegner sig frem, når du kommer til forsiden
  const T = today();
  const s = st();
  const r = dayRate(T) || { done: 0, total: 0 };
  const left = r.total - r.done;
  const fut = futureActive();
  const futAvg = fut.length ? fut.reduce((a, f) => a + futureProgress(f), 0) / fut.length : 0;
  const past = series(31).slice(0, -1).filter(p => p.v != null);
  const avg30 = past.length ? past.reduce((a, p) => a + p.v, 0) / past.length : 0;
  const jStreak = journalStreak();
  const wroteToday = st().journal.some(e => e.ts.startsWith(key(T)));
  const jNote = wroteToday ? t('Skrevet i dag · {n} i træk', { n: jStreak }) : jStreak ? t('{n} dage i træk', { n: jStreak }) : t('Skriv i dag');
  const lk = lockNow();
  const fToday = focusSince(1);
  const lkNote = lk ? (lockLeft(lk) > 0 ? t('I gang nu') : t('Landet')) : fToday ? t('{x} i dag', { x: fmtMins(fToday) }) : t('Når du vil');
  const [g1, ...g2] = greeting().split(' ');
  const name = esc(s.user.name);
  const line = r.total === 0 ? t('{name}, ingen daglige mål i dag.', { name })
    : left === 0 ? t('{name}, alt er klaret i dag.', { name })
      : tn(left, '{name}, ét mål tilbage i dag.', '{name}, {n} mål tilbage i dag.', { name });

  const tile = (href, ic, label, note) => `<a class="tile" href="${href}">${icon(ic)}<span class="tile-name">${label}</span><em>${note}</em></a>`;

  return `
<header class="top">
  <span class="label">${cap(dayName(T))} · ${longDate(T)}</span>
  <a class="gearbtn" href="#/indstillinger" aria-label="${t('Indstillinger')}">${icon('gear')}</a>
</header>

<section class="hero">
  ${petals(4, 3)}
  ${spiral(300, 'hero-spiral')}
  <span class="label gold">${t('Dag {n}', { n: daysSinceStart() })}</span>
  <h1 class="title">${g1} <span class="dim">${g2.join(' ')}</span></h1>
  <p class="sub">${line}</p>
</section>
${s.demo ? `<a class="demo-note" href="#/start">${icon('spark')}<span>${t('<b>Det her er eksempeldata.</b> En opdigtet person med 47 dage. Tryk her for at starte din egen.')}</span>${icon('chev')}</a>` : ''}

<section class="stats">
  <div><b class="num">${r.done}<small>/${r.total}</small></b><span class="label">${t('I dag')}</span></div>
  <div><b class="num">${pct(avg30)}<small>%</small></b><span class="label">${t('1 måned')}</span></div>
  <div><b class="num">${pct(futAvg)}<small>%</small></b><span class="label">${t('Mod målene')}</span></div>
</section>

<section>
  ${sh(t('Gå til'))}
  <nav class="tiles">
    ${tile('#/daglige', 'daily', t('Daglige mål'), t('{a} af {b} i dag', { a: r.done, b: r.total }))}
    ${tile('#/fremtidige', 'target', t('Fremtidige mål'), t('{n} aktive', { n: fut.length }))}
    ${tile('#/journal', 'book', t('Journal'), jNote)}
    ${tile('#/lockin', 'lock', t('Lock in'), lkNote)}
    ${tile('#/statistik', 'chart', t('Statistik'), past.length ? t('{p} % snit', { p: pct(avg30) }) : t('Fra i morgen'))}
    ${tile('#/kalender', 'calendar', t('Kalender'), tn(daysSinceStart(), '{n} dag gemt', '{n} dage gemt'))}
  </nav>
</section>
${sectionsInOrder(T, fut)}`;
}

// Resten af forsiden, i den rækkefølge du har valgt under Indstillinger › Layout
function sectionsInOrder(T, fut) {
  const S = {
    daily: () => `<section>
  ${sh(t('Daglige mål'), '#/daglige')}
  <div class="card list">${dailyActive(T).map(g => taskRow(g, T)).join('') || `<p class="empty">${t('Ingen daglige mål i dag.')}</p>`}</div>
</section>`,
    chart: () => `<section>
  ${sh(t('Progression'))}
  <div class="card chart-card">${progressCard(ui.range)}</div>
</section>`,
    future: () => `<section>
  ${sh(t('Fremtidige mål'), '#/fremtidige')}
  <div class="card list">${fut.map(futureRow).join('') || `<p class="empty">${t('Ingen fremtidige mål endnu.')}</p>`}</div>
</section>`,
    journal: () => `<section>
  ${sh(t('Journal'), '#/journal', t('Åbn'))}
  <div class="card list">${journalSorted().slice(0, 3).map(jMini).join('') || `<p class="empty">${t('Journalen er tom.')}</p>`}</div>
  <a class="btn btn-dark btn-block mt" href="#/journal/ny?type=dag">${icon('pen')}${t('Skriv i journalen')}</a>
</section>`,
  };
  const hidden = setting('layout.hidden');
  return setting('layout.order').filter(k => S[k] && !hidden.includes(k)).map(k => S[k]()).join('\n');
}
