// Ét mål: skriv til det, sæt flueben, se historik. Virker for både daglige og fremtidige mål.
import { esc, icon, today, key, fromKey, shortDate, fullDate, wdLetter, wdShort, pct, fmtMins } from '../util.js';
import { st, ui, hooks, isDone, streak, bestStreak, rate30, history, futureCount, taskOf, daysLeft, setGoal, focusFor } from '../store.js';
import { phead, sh, checkRow, notesBlock, dlText, daysLabel, dagN } from '../comp.js';
import { t } from '../i18n.js';

const findIn = id => {
  const s = st();
  const d = s.daily.find(g => g.id === id);
  if (d) return { g: d, type: 'daily' };
  const f = s.future.find(g => g.id === id);
  return f ? { g: f, type: 'future' } : null;
};

export function render({ m }) {
  const hit = findIn(m[1]);
  if (!hit) return `${phead(t('Mål'))}<p class="empty">${t('Målet findes ikke længere.')}</p>`;
  return hit.type === 'daily' ? daily(hit.g) : future(hit.g);
}

// Lille, valgfri indgang til Lock in. Minutterne vises kun, hvis den er brugt.
function lockLink(g, ms) {
  const n = focusFor(g.id);
  return `<a class="lklink" href="#/lockin?g=${g.id}${ms ? '&m=' + ms : ''}">${icon('lock')}<span>${t('Lock in')}</span>${n ? `<em>${t('{x} i alt', { x: fmtMins(n) })}</em>` : ''}</a>`;
}

function titleFields(g, noteKey, notePh) {
  return `<textarea class="gtitle" data-g="${g.id}" data-k="title" rows="1" maxlength="90" aria-label="${t('Titel')}" enterkeyhint="done">${esc(g.title)}</textarea>
  <textarea class="gnote" data-g="${g.id}" data-k="${noteKey}" rows="1" placeholder="${notePh}" aria-label="${t('Beskrivelse')}">${esc(g[noteKey] || '')}</textarea>`;
}

function daily(g) {
  const T = today();
  const active = g.days.includes(T.getDay());
  const done = isDone(g.id, T);
  const r30 = rate30(g);
  const cells = history(g).map(c => `<span class="hc ${c.s}${c.today ? ' is-today' : ''}" title="${shortDate(c.d)}"></span>`).join('');

  return `
${phead(t('Dagligt mål'), '#/daglige', `<span class="label gold right">${daysLabel(g.days)}</span>`)}
${titleFields(g, 'note', t('Tilføj en beskrivelse …'))}
${taskOf(g) ? `<a class="forgoal" href="#/maal/${g.for}">${icon('target')}<span>${t('Daglig opgave til <b>{x}</b>', { x: esc(taskOf(g).title) })}</span>${icon('chev')}</a>` : ''}

${active ? checkRow({ done, just: ui.just === g.id, act: 'toggle', data: { id: g.id, day: key(T) }, title: done ? t('Klaret i dag') : t('Markér som klaret i dag'), cls: 'bigtask nostrike' })
    : `<p class="rest-note">${t('Målet hviler i dag.')}</p>`}
${g.journal ? `<p class="auto-note">${t('Sættes af sig selv, når du gemmer dagens refleksion.')}</p>` : ''}
${lockLink(g)}

<section class="stats">
  <div><b class="num">${streak(g)}</b><span class="label">${t('I træk')}</span></div>
  <div><b class="num">${bestStreak(g)}</b><span class="label">${t('Bedste')}</span></div>
  <div><b class="num">${r30 == null ? '—' : pct(r30)}${r30 == null ? '' : '<small>%</small>'}</b><span class="label">${t('1 måned')}</span></div>
</section>

${sh(t('Sidste fem uger'))}
<div class="card hcard">
  <div class="hgrid head">${[1, 2, 3, 4, 5, 6, 0].map(d => `<span class="label">${wdLetter(d)}</span>`).join('')}</div>
  <div class="hgrid">${cells}</div>
  <div class="hlegend"><span><i class="hc done"></i>${t('Klaret')}</span><span><i class="hc miss"></i>${t('Ikke klaret')}</span><span><i class="hc off"></i>${t('Hviledag')}</span></div>
</div>

${sh(t('Hvilke dage'))}
<div class="wdays">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button class="${g.days.includes(d) ? 'on' : ''}" data-act="wday" data-g="${g.id}" data-wd="${d}" aria-pressed="${g.days.includes(d)}">${wdShort(d)}</button>`).join('')}</div>

${notesBlock(g.id)}

<button class="linkbtn" data-act="archive" data-g="${g.id}">${t('Arkivér mål')}</button>`;
}

// Den daglige opgave på målets side: sæt dagens flueben og se de sidste fem uger
function taskBlock(f, c) {
  const T = today();
  const g = c.task;
  if (!g) {
    // Mål fra før: kobl en opgave til, ny eller en af dem, du allerede har
    const mine = st().daily.filter(x => !x.archived && !x.for);
    return `${sh(t('Daglig opgave'))}
<div class="card tlink">
  <p class="tl-lead">${t('Hvad gør du hver dag for at komme tættere på? Når du har en daglig opgave, er målets procent, hvor mange dage du har lavet den.')}</p>
  <form class="add" data-form="link-task" data-g="${f.id}" autocomplete="off">
    <input name="t" placeholder="${t('Fx. 15 min spansk')}" enterkeyhint="done" maxlength="80">
    <button type="submit" aria-label="${t('Tilføj daglig opgave')}">${icon('plus')}</button>
  </form>
  ${mine.length ? `<span class="label tl-or">${t('Eller brug et af dine daglige mål')}</span>
  <div class="chips">${mine.map(x => `<button class="chip-btn" data-act="linktask" data-g="${f.id}" data-d="${x.id}">${esc(x.title)}</button>`).join('')}</div>` : ''}
</div>`;
  }
  const active = g.days.includes(T.getDay());
  const done = isDone(g.id, T);
  const n = streak(g);
  const cells = history(g).map(x => `<span class="hc ${key(x.d) < f.created && x.s !== 'fut' ? 'before' : x.s}${x.today ? ' is-today' : ''}" title="${shortDate(x.d)}"></span>`).join('');
  return `${sh(t('Daglig opgave'), `#/maal/${g.id}`, t('Åbn'))}
<div class="card list">
  ${active ? checkRow({ done, just: ui.just === g.id, act: 'toggle', data: { id: g.id, day: key(T) }, title: g.title, href: `#/maal/${g.id}`, meta: n >= 2 ? t('{n} dage i træk', { n }) : done ? t('Klaret i dag') : t('I dag') })
    : `<p class="rest-note">${t('{x} hviler i dag.', { x: esc(g.title) })}</p>`}
</div>
<div class="card hcard">
  <div class="hgrid head">${[1, 2, 3, 4, 5, 6, 0].map(d => `<span class="label">${wdLetter(d)}</span>`).join('')}</div>
  <div class="hgrid">${cells}</div>
  <div class="hlegend"><span><i class="hc done"></i>${t('Lavet')}</span><span><i class="hc miss"></i>${t('Ikke lavet')}</span><span><i class="hc off"></i>${t('Hviledag')}</span></div>
</div>`;
}

function future(f) {
  const c = futureCount(f);
  const p = pct(c.rate);
  const dl = daysLeft(f);
  const meta = c.task
    ? (c.total ? t('{a} af {b}', { a: c.done, b: dagN(c.total) }) : t('Første dag i dag'))
    : t('{a} af {b} delmål', { a: c.done, b: c.total });
  return `
${phead(t('Fremtidigt mål'), '#/fremtidige', `<span class="label gold right">${esc(t(f.area))}</span>`)}
${titleFields(f, 'why', t('Hvorfor er det her vigtigt for dig?'))}

<div class="card gprog">
  <div class="gp-top">
    <b class="num xxl">${p}<small>%</small></b>
    <div class="gp-meta"><span class="label">${meta}</span><span class="label ${dl < 0 ? 'down' : ''}">${dlText(dl)}</span></div>
  </div>
  <div class="bar"><i style="width:${p}%"></i></div>
  <p class="gp-how">${c.task ? t('Dage med den daglige opgave, siden du satte målet. I dag tæller med, når du har lavet den.') : t('Regnes på delmålene, til du tilføjer en daglig opgave.')}</p>
  <label class="deadline">${icon('calendar')}<span class="label">${t('Deadline')}</span><input type="date" data-g="${f.id}" data-k="deadline" value="${f.deadline}"><span class="dl-text">${fullDate(fromKey(f.deadline))}</span></label>
</div>
${lockLink(f, f.milestones.find(m => !m.done)?.id)}

${taskBlock(f, c)}

${sh(c.task ? t('Delmål · valgfrit') : t('Delmål'))}
<div class="card list">
  ${f.milestones.map(m => checkRow({ done: m.done, just: ui.just === m.id, act: 'ms', data: { goal: f.id, id: m.id }, title: m.text, meta: m.done && m.at ? t('Klaret {x}', { x: shortDate(fromKey(m.at)) }) : '' })).join('')}
  <form class="add inset" data-form="add-ms" data-g="${f.id}" autocomplete="off">
    <input name="t" placeholder="${t('Nyt delmål …')}" enterkeyhint="done" maxlength="80">
    <button type="submit" aria-label="${t('Tilføj delmål')}">${icon('plus')}</button>
  </form>
</div>

${notesBlock(f.id)}

<button class="btn btn-ghost btn-block reached" data-act="reached" data-g="${f.id}">${icon('target')}${t('Jeg har nået målet')}</button>
<button class="linkbtn" data-act="archive" data-g="${f.id}">${t('Arkivér mål')}</button>`;
}

export function bind(root) {
  root.querySelectorAll('textarea[data-k], input[data-k]').forEach(el => {
    const k = el.dataset.k;
    if (el.type === 'date') {
      el.addEventListener('change', () => { if (el.value) { setGoal(el.dataset.g, k, el.value); hooks.refresh(); } });
      return;
    }
    el.addEventListener('input', () => {
      const v = k === 'title' ? el.value.replace(/\n/g, ' ') : el.value;
      if (k === 'title' && !v.trim()) return;
      setGoal(el.dataset.g, k, v);
    });
    if (k === 'title') el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  });
}
