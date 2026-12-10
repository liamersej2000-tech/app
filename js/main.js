// Styring: sider (hash-ruter), knapper, ark nedefra og små effekter.
import { $, $$, esc, icon, fromKey, today, addDays, key } from './util.js';
import { AREAS } from './lists.js';
import {
  load, reset, st, ui, hooks, setting, setSetting, photoIds, daysSinceStart, toggleDaily, toggleMs, addDaily, addFuture, addMs, addNote,
  toggleWday, archiveGoal, findGoal, linkTask, completeFuture, isFresh,
} from './store.js';
import * as home from './views/home.js';
import * as welcome from './views/welcome.js';
import * as daily from './views/daily.js';
import * as future from './views/future.js';
import * as goal from './views/goal.js';
import * as journal from './views/journal.js';
import * as entry from './views/entry.js';
import * as lockin from './views/lockin.js';
import * as stats from './views/stats.js';
import * as principlesView from './views/principles.js';
import * as start from './views/start.js';
import * as settings from './views/settings.js';
import * as calendar from './views/calendar.js';
import { hydrate, cleanup, closeViewer } from './photos.js';
import { setView } from './progress.js';
import { t, setLang, getLang } from './i18n.js';

const view = $('#view');
const nav = $('#nav');
const sheetEl = $('#sheet');
let cur = null;
let navLang = null;

const routes = [
  // (sprogsiden ligger under indstillinger: #/indstillinger/sprog)
  { re: /^\/?$/, v: home, nav: 'home' },
  { re: /^\/velkomst$/, v: welcome, nav: null },
  { re: /^\/daglige$/, v: daily, nav: 'daily' },
  { re: /^\/fremtidige$/, v: future, nav: 'future' },
  { re: /^\/maal\/([\w-]+)$/, v: goal, nav: m => (m[1].startsWith('f') ? 'future' : 'daily') },
  { re: /^\/journal$/, v: journal, nav: 'journal' },
  { re: /^\/journal\/([\w-]+)$/, v: entry, nav: null },
  { re: /^\/lockin$/, v: lockin, nav: null },
  { re: /^\/statistik$/, v: stats, nav: 'stats' }, // menuen vises, men intet punkt er valgt
  { re: /^\/principper$/, v: principlesView, nav: 'journal' },
  { re: /^\/start$/, v: start, nav: null },
  { re: /^\/indstillinger(?:\/(\w+))?$/, v: settings, nav: null },
  { re: /^\/kalender$/, v: calendar, nav: 'stats' },
];

// Menuen nederst bygges igen, når sproget skifter
function buildNav() {
  navLang = getLang();
  nav.setAttribute('aria-label', t('Hovedmenu'));
  nav.innerHTML = `
  <a href="#/" data-nav="home">${icon('home')}<span>${t('Forside')}</span></a>
  <a href="#/daglige" data-nav="daily">${icon('daily')}<span>${t('Daglige')}</span></a>
  <button class="plus" data-act="sheet" data-sheet="add" aria-label="${t('Tilføj')}">${icon('plus')}</button>
  <a href="#/fremtidige" data-nav="future">${icon('target')}<span>${t('Mål')}</span></a>
  <a href="#/journal" data-nav="journal">${icon('book')}<span>${t('Journal')}</span></a>`;
}

// ── Sider ─────────────────────────────────────────────────
function parse() {
  const h = location.hash.slice(1) || '/';
  const [path, qs = ''] = h.split('?');
  return { path, q: new URLSearchParams(qs) };
}

function route() {
  closeSheet(true);
  closeViewer(true);
  const { path, q } = parse();
  // Ny enhed: velkomsten først, før resten af appen
  if (isFresh() && path !== '/start') { location.replace('#/start'); return; }
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) { if (cur?.r !== r) ui.day = null; cur = { r, m, q }; draw(true); return; }
  }
  location.replace('#/');
}

function draw(enter) {
  const { r, m, q } = cur;
  const y = window.scrollY;
  view.oninput = null;
  // Layout fra indstillinger: stil, stor tekst og tæt luft gælder hele appen
  applyTheme(setting('layout.theme'));
  document.documentElement.classList.toggle('big-text', setting('layout.text') === 'stor');
  document.documentElement.classList.toggle('dense', !!setting('layout.dense'));
  view.innerHTML = r.v.render({ m, q, enter });
  const c = typeof r.v.cls === 'function' ? r.v.cls() : r.v.cls; // efter render: siden kan skifte tilstand undervejs
  view.className = 'view' + (c ? ' ' + c : '');
  if (enter) {
    [...view.children].forEach((c, i) => c.style.setProperty('--i', i));
    void view.offsetWidth;
    view.classList.add('enter');
    window.scrollTo(0, 0);
  } else {
    window.scrollTo(0, y);
  }
  r.v.bind?.(view, { m, q, enter });
  hydrate(view); // billeder fra journalen hentes ind, når siden er tegnet
  const n = typeof r.nav === 'function' ? r.nav(m) : r.nav;
  if (navLang !== getLang()) buildNav();
  nav.hidden = !n;
  $$('[data-nav]', nav).forEach(a => a.classList.toggle('on', a.dataset.nav === n));
  $$('textarea', view).forEach(autosize);
  ui.just = null;
}

// ── Stil: Papir (standard), Papir mørk eller Ler ──────────
const THEME_BAR = { papir: '#F5F3EF', dark: '#141312', ler: '#FAF9F5' };
function applyTheme(t) {
  const theme = THEME_BAR[t] ? t : 'papir';
  const root = document.documentElement;
  if (root.dataset.theme === theme) return;
  if (theme === 'papir') delete root.dataset.theme; else root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BAR[theme]);
  // Ler bruger sine egne skrifter. De hentes først, når stilen bliver valgt
  if (theme === 'ler' && !document.getElementById('font-ler')) {
    const l = document.createElement('link');
    l.id = 'font-ler'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,300..600;1,8..60,400&display=swap';
    document.head.appendChild(l);
  }
}

export function refresh() { if (cur) draw(false); }
hooks.refresh = refresh;
hooks.enter = () => { if (cur) draw(true); }; // tegn igen med indgang (fx når en Lock in starter eller lander)
// Skift sprog: hent ordbogen, gem valget og tegn siden igen
hooks.setLang = async code => {
  const c = await setLang(code);
  setSetting('lang', c);
  refresh();
  return c;
};

function autosize(t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; }
document.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') autosize(e.target); });

// ── Små effekter ──────────────────────────────────────────
// Kort besked nederst, der forsvinder af sig selv
let toastTimer = 0;
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.innerHTML = `${CHECK_IC}<span>${esc(msg)}</span>`;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}
hooks.toast = toast;
const CHECK_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 12.5 3.6 3.6 7.4-7.6"/></svg>';

function buzz() { if (setting('haptics') && navigator.vibrate && navigator.userActivation?.isActive) navigator.vibrate(8); }

function burst(el) {
  if (!setting('petals') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const fx = $('#fx');
  for (let i = 0; i < 7; i++) {
    const p = document.createElement('i');
    p.className = 'pb';
    p.style.left = cx + 'px';
    p.style.top = cy + 'px';
    fx.appendChild(p);
    const a = (i / 7) * Math.PI * 2 + Math.random() * 0.6;
    const d = 22 + Math.random() * 20;
    const rot = Math.random() * 360;
    p.animate([
      { transform: 'translate(-50%,-50%) rotate(0deg) scale(.3)', opacity: 0 },
      { opacity: 1, offset: 0.2 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 12}px)) rotate(${rot}deg) scale(1)`, opacity: 0 },
    ], { duration: 750 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = () => p.remove();
  }
}

// ── Knapper (alt med data-act) ────────────────────────────
const acts = {
  toggle(el) {
    const on = toggleDaily(el.dataset.id, fromKey(el.dataset.day));
    if (on) { burst(el); buzz(); }
    ui.just = el.dataset.id;
    refresh();
  },
  ms(el) {
    const on = toggleMs(el.dataset.goal, el.dataset.id);
    if (on) { burst(el); buzz(); }
    ui.just = el.dataset.id;
    refresh();
    if (on && cur.r.v === future) setTimeout(() => { if (cur.r.v === future) refresh(); }, 950);
  },
  range(el) { const n = el.dataset.n; ui.range = n === 'alt' ? 'alt' : +n; refresh(); },
  pview(el) { setView(el.dataset.v); },
  sheet(el) { openSheet(el.dataset.sheet); },
  close() { closeSheet(); },
  go(el) { closeSheet(true); location.hash = el.dataset.to; },
  wday(el) { toggleWday(el.dataset.g, +el.dataset.wd); refresh(); },
  archive(el) {
    const g = findGoal(el.dataset.g);
    if (!g) return;
    const linked = g.milestones ? findGoal(g.task) : g.for ? findGoal(g.for) : null;
    const extra = linked && !linked.archived ? ' ' + (g.milestones ? t('Den daglige opgave "{x}" bliver også arkiveret.', { x: linked.title }) : t('Det fremtidige mål "{x}" mister sin daglige opgave.', { x: linked.title })) : '';
    if (!confirm(t('Arkivér "{x}"? Det forsvinder fra listerne.', { x: g.title }) + extra)) return;
    archiveGoal(g.id);
    location.hash = g.id.startsWith('f') ? '#/fremtidige' : '#/daglige';
  },
  // Brug et dagligt mål, du allerede har, som målets daglige opgave
  linktask(el) {
    const g = linkTask(el.dataset.g, { id: el.dataset.d });
    if (g) hooks.toast?.(t('"{x}" tæller nu på målet', { x: g.title }));
    refresh();
  },
  reached(el) {
    const f = findGoal(el.dataset.g);
    if (!f || !confirm(t('Er du nået "{x}"? Målet og dets daglige opgave flyttes ud af listerne, men alt er gemt.', { x: f.title }))) return;
    completeFuture(f.id);
    burst(el); buzz();
    hooks.toast?.(t('Tillykke. Målet er nået.'));
    setTimeout(() => { location.hash = '#/fremtidige'; }, 650);
  },
  resetdata() {
    if (!confirm(t('Nulstil til eksempeldata? Alt, du har skrevet, bliver erstattet.'))) return;
    reset();
    closeSheet(true);
    if (location.hash === '#/' || location.hash === '') refresh(); else location.hash = '#/';
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = cur?.r.v.acts?.[el.dataset.act] || acts[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  fn(el, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Enter' && e.target.matches?.('[data-act][role="link"]')) e.target.click();
});

// ── Formularer ────────────────────────────────────────────
const forms = {
  'add-daily'(f) {
    const t = f.elements.t.value.trim();
    if (!t) return;
    addDaily(t);
    ui.day = null;
    refresh();
    $('form[data-form="add-daily"] input')?.focus();
  },
  'new-daily'(f) {
    const d = new FormData(f);
    const t = String(d.get('title')).trim();
    if (!t) return;
    const days = { all: [0, 1, 2, 3, 4, 5, 6], wk: [1, 2, 3, 4, 5], we: [0, 6] }[d.get('days')];
    addDaily(t, String(d.get('note')).trim(), days);
    closeSheet();
    if (location.hash !== '#/daglige') location.hash = '#/daglige'; else refresh();
  },
  'new-future'(f) {
    const d = new FormData(f);
    const title = String(d.get('title')).trim();
    const task = String(d.get('task')).trim();
    if (!title) return;
    if (!task) { // målet skal have en daglig opgave
      const el = f.elements.task;
      el.closest('.field').classList.add('need');
      el.focus();
      return;
    }
    const g = addFuture({
      title, why: String(d.get('why')).trim(), area: d.get('area') || 'Andet',
      deadline: d.get('deadline') || key(addDays(today(), 90)),
      milestones: String(d.get('ms')).split('\n').map(s => s.trim()).filter(Boolean),
      task,
    });
    closeSheet(true);
    location.hash = '#/maal/' + g.id;
  },
  'link-task'(f) {
    const t = f.elements.t.value.trim();
    if (!t) return;
    const g = linkTask(f.dataset.g, { title: t });
    if (g) { ui.just = null; hooks.toast?.(t('"{x}" er nu en daglig opgave', { x: g.title })); }
    refresh();
  },
  'add-ms'(f) { const t = f.elements.t.value.trim(); if (!t) return; addMs(f.dataset.g, t); refresh(); },
  note(f) { const t = f.elements.t.value.trim(); if (!t) return; addNote(f.dataset.g, t); refresh(); },
};
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  forms[f.dataset.form]?.(f);
});

// ── Ark nedefra ───────────────────────────────────────────
const opt = (attrs, ic, title, sub) => `<button class="opt" ${attrs}>${icon(ic)}<span><b>${title}</b><i>${sub}</i></span>${icon('chev')}</button>`;
const radio = (name, v, label, on) => `<label class="chip"><input type="radio" name="${name}" value="${esc(v)}"${on ? ' checked' : ''}><span>${esc(label)}</span></label>`;

const sheets = {
  add: () => `<p class="label center">${t('Tilføj')}</p><div class="opts">
    ${opt('data-act="go" data-to="#/journal/ny?type=dag"', 'book', t('Ny refleksion'), t('Hvordan var dagen?'))}
    ${opt('data-act="go" data-to="#/journal/ny?type=tanke"', 'spark', t('Ny tanke'), t('Skriv det ned, før det forsvinder'))}
    ${opt('data-act="sheet" data-sheet="new-daily"', 'daily', t('Nyt dagligt mål'), t('Noget du gør hver dag'))}
    ${opt('data-act="sheet" data-sheet="new-future"', 'target', t('Nyt fremtidigt mål'), t('Noget du bygger hen imod'))}
  </div>`,
  'new-daily': () => `<p class="label center">${t('Nyt dagligt mål')}</p>
  <form class="sform" data-form="new-daily" autocomplete="off">
    <label class="field"><span class="label">${t('Mål')}</span><input name="title" placeholder="${t('Fx. Meditere 10 min')}" maxlength="80" data-autofocus></label>
    <label class="field"><span class="label">${t('Beskrivelse')}</span><input name="note" placeholder="${t('Valgfrit')}"></label>
    <div class="field"><span class="label">${t('Hvornår')}</span><div class="chips">${radio('days', 'all', t('Hver dag'), true)}${radio('days', 'wk', t('Hverdage'))}${radio('days', 'we', t('Weekend'))}</div></div>
    <button class="btn btn-dark btn-block" type="submit">${t('Opret mål')}</button>
  </form>`,
  'new-future': () => `<p class="label center">${t('Nyt fremtidigt mål')}</p>
  <form class="sform" data-form="new-future" autocomplete="off">
    <label class="field"><span class="label">${t('Mål')}</span><input name="title" placeholder="${t('Fx. Løbe 10 km under 50 min')}" maxlength="90" data-autofocus></label>
    <label class="field task-field"><span class="label">${t('Daglig opgave')}</span><input name="task" placeholder="${t('Fx. Løbe eller gå 20 min')}" maxlength="80" enterkeyhint="next"><span class="field-hint">${t('Det, du gør hver dag for at komme tættere på. Den kommer på dine daglige mål, og målets procent er, hvor mange dage du har lavet den.')}</span></label>
    <label class="field"><span class="label">${t('Hvorfor')}</span><textarea name="why" rows="2" placeholder="${t('Hvorfor er det vigtigt for dig?')}"></textarea></label>
    <div class="field"><span class="label">${t('Område')}</span><div class="chips">${AREAS.map((a, i) => radio('area', a, t(a), i === 0)).join('')}</div></div>
    <label class="field"><span class="label">${t('Deadline')}</span><input type="date" name="deadline" value="${key(addDays(today(), 90))}"></label>
    <label class="field"><span class="label">${t('Delmål · valgfrit, ét pr. linje')}</span><textarea name="ms" rows="3" placeholder="${t('Første skridt')}&#10;${t('Andet skridt')}"></textarea></label>
    <button class="btn btn-dark btn-block" type="submit">${t('Opret mål')}</button>
  </form>`,
  menu: () => `<div class="me"><span class="avatar lg">${esc(st().user.name[0])}</span><div><b>${esc(st().user.name)}</b><span class="label">${t('Dag {n}', { n: daysSinceStart() })}</span></div></div>
  ${st().user.why ? `<p class="me-why">“${esc(st().user.why)}”</p>` : ''}
  <div class="opts">
    ${opt('data-act="go" data-to="#/principper"', 'spark', t('Mine principper'), t('Det, du vil leve efter'))}
    ${opt('data-act="go" data-to="#/velkomst"', 'home', t('Vis velkomsten'), t('Den korte intro, når appen åbner'))}
    ${opt('data-act="go" data-to="#/start"', 'spark', t('Start forfra som ny'), t('Velkomsten første gang, med dine egne mål'))}
    ${opt('data-act="resetdata"', 'reset', t('Nulstil eksempeldata'), t('Start forfra med de opdigtede data'))}
  </div>`,
};

function openSheet(name) {
  const html = sheets[name]?.();
  if (!html) return;
  sheetEl.innerHTML = `<div class="scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  sheetEl.hidden = false;
  sheetEl.classList.remove('open');
  requestAnimationFrame(() => requestAnimationFrame(() => sheetEl.classList.add('open')));
  setTimeout(() => $('[data-autofocus]', sheetEl)?.focus({ preventScroll: true }), 380);
}

function closeSheet(instant) {
  if (sheetEl.hidden) return;
  sheetEl.classList.remove('open');
  const done = () => { if (!sheetEl.classList.contains('open')) { sheetEl.hidden = true; sheetEl.innerHTML = ''; } };
  if (instant) done(); else setTimeout(done, 360);
}

// ── Start ─────────────────────────────────────────────────
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
load();
await setLang(setting('lang')); // ordbogen hentes, før noget bliver tegnet
const params = new URLSearchParams(location.search);
if (params.has('sprog')) { await setLang(params.get('sprog')); setSetting('lang', getLang()); } // ?sprog=de (test)
if (params.has('nulstil')) reset();
const wantWelcome = setting('welcome') && params.get('velkomst') !== '0' && !sessionStorage.getItem('velkommen');
const atHome = location.hash === '' || location.hash === '#/';
const startNew = params.has('ny');
// ?nulstil og ?ny fjernes fra adressen, så en genindlæsning ikke gør det igen
if (params.has('nulstil') || startNew || params.has('sprog')) {
  params.delete('nulstil'); params.delete('ny'); params.delete('sprog');
  const qs = params.toString();
  history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
}
if (startNew || isFresh()) {
  location.replace('#/start'); // ?ny eller en ny enhed: velkomsten første gang
} else if (atHome && st().lock) {
  location.replace('#/lockin'); // en Lock in kører: åbn lige ind i den
} else if (wantWelcome && atHome) {
  sessionStorage.setItem('velkommen', '1');
  location.replace('#/velkomst');
}
window.addEventListener('hashchange', route);
route();
// Ryd billeder, som ingen indførsel bruger (fx fra en side, der aldrig blev gemt)
setTimeout(() => cleanup(photoIds()), 1500);

// På telefonen: virker uden net, når appen er lagt på hjemmeskærmen (kræver https eller localhost)
if ('serviceWorker' in navigator && window.isSecureContext) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// Bed telefonen om ikke at rydde dine data, hvis den mangler plads
navigator.storage?.persist?.().catch(() => {});

// Styr appen udefra (test, demo): app.go('#/journal'), app.reset(), app.state()
window.app = {
  go: h => { location.hash = h; },
  reset: () => { reset(); route(); },
  state: st,
  ui,
  refresh,
};
