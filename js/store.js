// Data og logik. Gemmes i telefonens lokale lager; første gang fyldes det med eksempeldata.
import { seed } from './data.js';
import { key, fromKey, addDays, today, diffDays, localISO, uid } from './util.js';
import { principlesShare, PRINCIPLES } from './lists.js';
import { delPhotos, exportPhotos, importPhotos } from './photos.js';
import { t, DEFAULT_LANG } from './i18n.js';

// Et mål, der hedder noget med journal (på dansk eller det valgte sprog), kobles til journalen
const isJournalTitle = s => /journal/i.test(s) || s === t('Skriv i journalen');

const KEY = 'app2.v2';
const VERSION = 2;
let S = null;

// Midlertidig visningstilstand (gemmes ikke)
export const ui = { just: null, range: 30, day: null, jfilter: 'alle', jperiod: 7, speriod: 30, cmonth: null, cday: null };
export const hooks = { refresh: () => {} };

export const st = () => S;

// ── Indstillinger ─────────────────────────────────────────
// Stier med punktum: setting('screen.mins'), setSetting('block.level', 'svaer')
const DEFAULTS = {
  lang: DEFAULT_LANG,
  welcome: true, haptics: true, petals: true,
  screen: { on: false, mins: 20, apps: { tiktok: 20, instagram: 20, youtube: 30 }, total: true, why: true },
  block: { adult: false, level: 'svaer', note: '', person: '', code: '', since: null, offAt: null, lockApps: false, lockList: ['tiktok', 'instagram', 'snapchat', 'youtube'] },
  layout: { theme: 'papir', progress: 'graf', order: ['daily', 'chart', 'future', 'journal'], hidden: [], text: 'normal', dense: false },
  notify: { on: true, morning: '07:30', evening: '21:30', quietFrom: '22:30', quietTo: '07:00', missing: true, lockin: true, random: true },
};
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export const setting = p => { const v = S?.settings ? getPath(S.settings, p) : undefined; return v === undefined ? getPath(DEFAULTS, p) : v; };
export function setSetting(p, v) {
  const ks = p.split('.');
  const last = ks.pop();
  const o = ks.reduce((a, k) => (a[k] ??= {}), S.settings);
  o[last] = v;
  save();
}
// Nye felter i indstillingerne får deres standard, uden at det, du har valgt, forsvinder
const mergeDefaults = s => Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, d && typeof d === 'object' && !Array.isArray(d) ? { ...structuredClone(d), ...(s?.[k] || {}) } : (s?.[k] ?? d)]));
export function setUser(k, v) { S.user[k] = v; save(); }
export function setJournalGoal(id) { S.daily.forEach(g => { if (g.id === id) g.journal = true; else delete g.journal; }); save(); }

// Gem eller hent alt som en fil (sikkerhedskopi)
// Billederne fra journalen kommer med i filen
export const photoIds = () => S.journal.flatMap(e => (e.photos || []).map(p => p.id));
export async function exportData() {
  const photos = await exportPhotos(photoIds());
  return JSON.stringify({ ...S, _photos: photos });
}
export async function importData(text) {
  const d = JSON.parse(text);
  if (!d || d.v !== VERSION || !d.user || !Array.isArray(d.daily)) throw new Error(t('Filen ligner ikke data fra appen.'));
  const photos = d._photos;
  delete d._photos;
  if (photos) await importPhotos(photos);
  localStorage.setItem(KEY, JSON.stringify(d));
  load();
}
export function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch { S = null; }
  // Ny enhed (fx telefonen første gang): en tom app, der starter med velkomsten.
  // Intet gemmes, før velkomsten er færdig. Eksempeldata kan stadig vælges.
  if (!S || S.v !== VERSION) { S = freshState({ name: '' }); S.fresh = true; }
  // Eksempeldata gemt før mærket fandtes (fx på telefonen): genkendes på det første mål
  if (S.demo == null && !S.fresh && S.daily[0]?.note === 'De tre vigtigste ting skrevet ned, før jeg åbner noget som helst.') S.demo = true;
  if (!S.focus) S.focus = []; // Lock in kom til senere; ældre data får bare en tom liste
  if (!S.principles) S.principles = PRINCIPLES.map(([k, label]) => ({ k, label, archived: false }));
  if (!S.settings) {
    // Første gang: et mål med "journal" i navnet bliver koblet til journalen (kan ændres i indstillinger)
    if (!S.daily.some(g => g.journal)) { const g = S.daily.find(x => isJournalTitle(x.title)); if (g) g.journal = true; }
  }
  S.settings = mergeDefaults(S.settings);
  localStorage.removeItem('app2.v1'); // gammel udgave med trading-data
}
export function save() {
  if (S?.fresh) return; // ny enhed: gem først, når velkomsten er færdig
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* fuldt lager */ }
}
export const isFresh = () => !!S?.fresh;
// Eksempeldata: en opdigtet person, der har brugt appen i 47 dage (til at prøve appen)
export function reset() { const keep = S?.settings; localStorage.setItem(KEY, JSON.stringify({ ...seed(), ...(keep ? { settings: keep } : {}) })); S = null; load(); }

// En ny, tom app. Store mål kan have en daglig opgave (task), som bliver et dagligt mål koblet til målet.
function freshState({ name, why = '', forget = '', goals = [], daily = [] }) {
  const T = key(today());
  const deadline = key(addDays(today(), 90));
  const s = {
    v: VERSION, user: { name, start: T, why, forget }, checks: {}, notes: [], journal: [], focus: [], lock: null, settings: mergeDefaults(S?.settings),
    principles: PRINCIPLES.map(([k, label]) => ({ k, label, archived: false })),
    daily: daily.map((title, i) => ({ id: 'd' + (i + 1), title, note: '', days: [0, 1, 2, 3, 4, 5, 6], created: T, archived: false, ...(isJournalTitle(title) ? { journal: true } : {}) })),
    future: goals.map((g, i) => ({ id: 'f' + (i + 1), title: g.title, why: g.why || '', area: g.area || 'Andet', deadline: g.deadline || deadline, created: T, archived: false, milestones: [] })),
  };
  s.future.forEach((f, i) => {
    const t = goals[i].task?.trim();
    if (!t) return;
    const g = { id: 'd' + (s.daily.length + 1), title: t, note: '', days: [0, 1, 2, 3, 4, 5, 6], created: T, archived: false, for: f.id };
    s.daily.push(g); f.task = g.id;
  });
  // Kun ét mål kan være koblet til journalen
  s.daily.filter(g => g.journal).slice(1).forEach(g => delete g.journal);
  return s;
}

// Start forfra som ny bruger (velkomsten første gang). Alt tidligere erstattes.
export function startFresh(o) {
  S = freshState(o);
  save();
}

export const daysSinceStart = () => Math.max(1, diffDays(fromKey(S.user.start), today()) + 1);

// ── Daglige mål ───────────────────────────────────────────
export const activeOn = (g, d) => !g.archived && g.days.includes(d.getDay()) && key(d) >= g.created;
export const dailyActive = d => S.daily.filter(g => activeOn(g, d));
export const dailyResting = d => S.daily.filter(g => !g.archived && key(d) >= g.created && !g.days.includes(d.getDay()));
export const isDone = (id, d) => (S.checks[key(d)] || []).includes(id);

export function toggleDaily(id, d) {
  const k = key(d);
  const a = S.checks[k] || (S.checks[k] = []);
  const i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1); else a.push(id);
  save();
  return i < 0;
}

export function dayRate(d) {
  const a = dailyActive(d);
  if (!a.length) return null;
  const done = a.filter(g => isDone(g.id, d)).length;
  return { done, total: a.length, rate: done / a.length };
}

// Seneste n dage, sidste element er i dag
export function series(n) {
  const T = today();
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = addDays(T, -i);
    const r = dayRate(d);
    out.push({ d, v: r ? r.rate : null });
  }
  return out;
}

export function streak(g) {
  const T = today();
  let d = activeOn(g, T) && !isDone(g.id, T) ? addDays(T, -1) : T;
  let n = 0;
  for (let i = 0; i < 800; i++, d = addDays(d, -1)) {
    if (key(d) < g.created) break;
    if (!g.days.includes(d.getDay())) continue;
    if (isDone(g.id, d)) n++; else break;
  }
  return n;
}

export function bestStreak(g) {
  const T = today();
  let best = 0, run = 0;
  for (let d = fromKey(g.created); d <= T; d = addDays(d, 1)) {
    if (!g.days.includes(d.getDay())) continue;
    if (isDone(g.id, d)) { run++; best = Math.max(best, run); } else if (key(d) !== key(T)) run = 0;
  }
  return best;
}

export function rate30(g) {
  const T = today();
  let a = 0, done = 0;
  for (let i = 1; i <= 30; i++) {
    const d = addDays(T, -i);
    if (!activeOn(g, d)) continue;
    a++; if (isDone(g.id, d)) done++;
  }
  return a ? done / a : null;
}

// Fem uger, mandag først
export function history(g, weeks = 5) {
  const T = today();
  const monday = addDays(T, -((T.getDay() + 6) % 7));
  const start = addDays(monday, -(weeks - 1) * 7);
  const out = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i);
    const k = key(d);
    let s;
    if (d > T) s = 'fut';
    else if (k < g.created) s = 'before';
    else if (!g.days.includes(d.getDay())) s = 'off';
    else s = isDone(g.id, d) ? 'done' : (k === key(T) ? 'open' : 'miss');
    out.push({ d, s, today: k === key(T) });
  }
  return out;
}

export function addDaily(title, note = '', days = [0, 1, 2, 3, 4, 5, 6]) {
  const g = { id: uid('d'), title, note, days, created: key(today()), archived: false };
  if (isJournalTitle(title) && !S.daily.some(x => x.journal && !x.archived)) g.journal = true; // sættes af sig selv ved refleksion
  S.daily.push(g); save();
  return g;
}

export function toggleWday(id, wd) {
  const g = findGoal(id);
  const i = g.days.indexOf(wd);
  if (i >= 0) { if (g.days.length > 1) g.days.splice(i, 1); } else g.days.push(wd);
  g.days.sort();
  save();
}

// ── Fremtidige mål ────────────────────────────────────────
export const futureActive = () => S.future.filter(f => !f.archived);
export const daysLeft = f => diffDays(today(), fromKey(f.deadline));

// Hvert fremtidigt mål har en daglig opgave. Den står under Daglige mål, til målet er nået eller fjernet.
export const futureTask = f => (f.task ? S.daily.find(g => g.id === f.task && !g.archived) || null : null);
export const taskOf = g => (g.for ? S.future.find(f => f.id === g.for && !f.archived) || null : null);

// Procenten: hvor mange dage du har lavet opgaven, ud af dagene siden målet blev oprettet.
// I dag tæller først med, når du har lavet den, så en dag, der ikke er slut, ikke trækker ned.
// Mål uden daglig opgave (fra før) regnes stadig på delmålene.
export function futureCount(f) {
  const g = futureTask(f);
  if (!g) {
    const n = f.milestones.length, done = f.milestones.filter(m => m.done).length;
    return { task: null, done, total: n, rate: n ? done / n : 0 };
  }
  const T = today(), tk = key(T);
  const from = fromKey(f.created > g.created ? f.created : g.created);
  let done = 0, total = 0;
  for (let d = from; d <= T; d = addDays(d, 1)) {
    if (!g.days.includes(d.getDay())) continue;
    const ok = isDone(g.id, d);
    if (key(d) === tk && !ok) continue;
    total++; if (ok) done++;
  }
  return { task: g, done, total, rate: total ? done / total : 0 };
}
export const futureProgress = f => futureCount(f).rate;

export function addFuture({ title, why, area, deadline, milestones, task }) {
  const id = uid('f');
  const f = {
    id, title, why, area, deadline, created: key(today()), archived: false,
    milestones: milestones.map((text, i) => ({ id: `${id}m${i + 1}`, text, done: false, at: null })),
  };
  S.future.push(f);
  if (task) linkTask(f.id, { title: task });
  save();
  return f;
}

// Kobl en daglig opgave til et fremtidigt mål: en ny (title) eller en, du allerede har (id)
export function linkTask(fid, { title, id }) {
  const f = S.future.find(x => x.id === fid);
  if (!f) return null;
  const old = futureTask(f);
  if (old) delete old.for;
  let g = id ? S.daily.find(x => x.id === id && !x.archived) : null;
  if (!g && title) { g = { id: uid('d'), title, note: '', days: [0, 1, 2, 3, 4, 5, 6], created: key(today()), archived: false }; S.daily.push(g); }
  if (!g) return null;
  S.future.forEach(x => { if (x.task === g.id && x.id !== fid) delete x.task; }); // én opgave hører til ét mål
  g.for = fid; f.task = g.id;
  save();
  return g;
}

// Målet er nået: det og dets daglige opgave forsvinder fra listerne, men alt er gemt
export function completeFuture(fid) {
  const f = S.future.find(x => x.id === fid);
  if (!f) return;
  f.achieved = key(today()); f.archived = true;
  const g = futureTask(f);
  if (g) g.archived = true;
  save();
}

export function toggleMs(gid, mid) {
  const m = S.future.find(f => f.id === gid)?.milestones.find(x => x.id === mid);
  if (!m) return false;
  m.done = !m.done; m.at = m.done ? key(today()) : null;
  save();
  return m.done;
}

export function addMs(gid, text) {
  const f = S.future.find(x => x.id === gid);
  f.milestones.push({ id: uid(gid + 'm'), text, done: false, at: null });
  save();
}

// ── Fælles for mål ────────────────────────────────────────
export const findGoal = id => S.daily.find(g => g.id === id) || S.future.find(g => g.id === id);
export function setGoal(id, k, v) { const g = findGoal(id); if (g) { g[k] = v; save(); } }
// Fjernes et fremtidigt mål, går dets daglige opgave med. Fjernes opgaven, mister målet sin kobling.
export function archiveGoal(id) {
  const g = findGoal(id);
  if (!g) return;
  if (g.milestones) { const t = futureTask(g); if (t) t.archived = true; }
  else if (g.for) { const f = S.future.find(x => x.id === g.for); if (f?.task === g.id) delete f.task; delete g.for; }
  g.archived = true;
  save();
}

export const notesFor = goal => S.notes.filter(n => n.goal === goal).sort((a, b) => b.ts.localeCompare(a.ts));
export function addNote(goal, text) { S.notes.push({ id: uid('n'), goal, ts: localISO(new Date()), text }); save(); }

// ── Lock in (valgfrit: et flueben tæller lige så meget) ───
// S.lock er den, der kører lige nu. S.focus er de færdige, med minutter pr. mål.
export const lockNow = () => S.lock || null;
export const lockLeft = (l = S.lock) => (l ? l.start + l.mins * 60000 - Date.now() : 0);

export function lockStart({ title, goal = null, ms = null, mins }) {
  S.lock = { title, goal, ms, mins, start: Date.now() };
  save();
  return S.lock;
}

// Afslut (færdig eller stoppet). Under ét minut gemmes ikke.
export function lockEnd() {
  const l = S.lock;
  if (!l) return null;
  const end = Math.min(Date.now(), l.start + l.mins * 60000);
  const mins = Math.floor((end - l.start) / 60000);
  S.lock = null;
  const s = { id: uid('l'), ts: localISO(new Date(l.start)), goal: l.goal, ms: l.ms, title: l.title, planned: l.mins, mins, full: mins >= l.mins };
  if (mins >= 1) S.focus.push(s);
  save();
  return s;
}

export const focusFor = goal => S.focus.filter(f => f.goal === goal).reduce((a, f) => a + f.mins, 0);
export function focusSince(days) {
  const from = key(addDays(today(), -(days - 1)));
  return S.focus.filter(f => f.ts.slice(0, 10) >= from).reduce((a, f) => a + f.mins, 0);
}

// ── Statistik ─────────────────────────────────────────────
// Daglige mål regnes på afsluttede dage: i dag tæller ikke med, før den er slut.
function pastDays(per, offset = 0) {
  const max = daysSinceStart() - 1; // afsluttede dage siden start
  const n = Math.min(per === 'alt' ? max : per, max - offset);
  if (n <= 0) return [];
  return Array.from({ length: n }, (_, i) => addDays(today(), -(offset + n - i)));
}

function rateOf(days) {
  let done = 0, total = 0;
  for (const d of days) { const r = dayRate(d); if (r) { done += r.done; total += r.total; } }
  return total ? done / total : null;
}

export function dailyStats(per) {
  const days = pastDays(per);
  let perfect = 0, counted = 0;
  const wd = Array.from({ length: 7 }, () => ({ done: 0, total: 0 }));
  const goals = S.daily.filter(g => !g.archived).map(g => ({ g, done: 0, total: 0 }));
  for (const d of days) {
    const r = dayRate(d);
    if (!r) continue;
    counted++;
    if (r.done === r.total) perfect++;
    wd[d.getDay()].done += r.done; wd[d.getDay()].total += r.total;
    for (const x of goals) if (activeOn(x.g, d)) { x.total++; if (isDone(x.g.id, d)) x.done++; }
  }
  const prevDays = per === 'alt' ? [] : pastDays(per, per);
  const fair = prevDays.length === per; // sammenlign kun med en hel periode
  return {
    n: days.length, counted, perfect,
    rate: rateOf(days),
    prev: fair ? rateOf(prevDays) : null,
    weekdays: wd.map(w => (w.total ? w.done / w.total : null)),
    goals: goals.filter(x => x.total).map(x => ({ ...x, rate: x.done / x.total, streak: streak(x.g) })).sort((a, b) => b.rate - a.rate),
  };
}

// Journal, delmål og Lock in regnes med i dag
const sinceKey = per => (per === 'alt' ? '' : key(addDays(today(), -(per - 1))));

export function milestonesDone(per) {
  const from = sinceKey(per);
  return S.future.filter(f => !f.archived).flatMap(f => f.milestones).filter(m => m.done && m.at && m.at >= from).length;
}

export function focusStats(per) {
  const from = sinceKey(per);
  const list = S.focus.filter(f => f.ts.slice(0, 10) >= from);
  const by = new Map();
  for (const f of list) {
    const g = f.goal && findGoal(f.goal);
    const k = f.goal || 'x:' + f.title;
    const o = by.get(k) || { title: g ? g.title : f.title, mins: 0, n: 0 };
    o.mins += f.mins; o.n++;
    by.set(k, o);
  }
  const mins = list.reduce((a, f) => a + f.mins, 0);
  return { mins, count: list.length, full: list.filter(f => f.full).length, avg: list.length ? Math.round(mins / list.length) : 0, top: [...by.values()].sort((a, b) => b.mins - a.mins).slice(0, 4) };
}

// ── Kalender: alt, der skete en bestemt dag ───────────────
export function dayLog(d) {
  const k = key(d);
  const goals = S.daily.filter(g => (activeOn(g, d) || (g.archived && isDone(g.id, d))) && k >= g.created)
    .map(g => ({ g, done: isDone(g.id, d) }));
  const ms = S.future.flatMap(f => f.milestones.filter(m => m.done && m.at === k).map(m => ({ f, m })));
  const at = x => x.ts.startsWith(k);
  return {
    rate: dayRate(d),
    goals,
    journal: S.journal.filter(at).sort((a, b) => a.ts.localeCompare(b.ts)),
    focus: S.focus.filter(at).sort((a, b) => a.ts.localeCompare(b.ts)),
    ms,
    notes: S.notes.filter(at).map(n => ({ ...n, goalTitle: findGoal(n.goal)?.title || '' })).sort((a, b) => a.ts.localeCompare(b.ts)),
  };
}

// Hurtigt overblik over en måned (kun dage fra start til i dag)
export function monthStats(y, m) {
  const T = today();
  const startD = fromKey(S.user.start);
  let done = 0, total = 0, perfect = 0, refl = 0, mins = 0, msN = 0, days = 0;
  for (let d = new Date(y, m, 1); d.getMonth() === m && d <= T; d = addDays(d, 1)) {
    if (d < startD) continue;
    days++;
    const k = key(d);
    const r = dayRate(d);
    if (r && k !== key(T)) { done += r.done; total += r.total; if (r.done === r.total) perfect++; }
    if (S.journal.some(e => e.kind === 'dag' && e.ts.startsWith(k))) refl++;
    mins += S.focus.filter(f => f.ts.startsWith(k)).reduce((a, f) => a + f.mins, 0);
  }
  for (const f of S.future) msN += f.milestones.filter(x => x.done && x.at && fromKey(x.at).getFullYear() === y && fromKey(x.at).getMonth() === m).length;
  return { rate: total ? done / total : null, perfect, refl, mins, ms: msN, days };
}

// ── Journal ───────────────────────────────────────────────
export const journalSorted = () => [...S.journal].sort((a, b) => b.ts.localeCompare(a.ts));
export function journalSince(days) {
  if (days === 'alt') return journalSorted();
  const from = key(addDays(today(), -(days - 1)));
  return journalSorted().filter(e => e.ts.slice(0, 10) >= from);
}
export const findEntry = id => S.journal.find(e => e.id === id);
// Gemmer du dagens refleksion, er "Skriv i journalen" klaret den dag. Returnerer målet, hvis det blev sat nu.
export function saveEntry(e) {
  const i = S.journal.findIndex(x => x.id === e.id);
  if (i >= 0) {
    // Billeder, du har fjernet fra siden, slettes også fra billedlageret
    const keep = new Set((e.photos || []).map(p => p.id));
    delPhotos((S.journal[i].photos || []).map(p => p.id).filter(id => !keep.has(id)));
    S.journal[i] = e;
  } else S.journal.push(e);
  let ticked = null;
  if (e.kind === 'dag') {
    const d = fromKey(e.ts);
    const g = S.daily.find(x => x.journal && !x.archived);
    if (g && activeOn(g, d) && !isDone(g.id, d)) { (S.checks[key(d)] ||= []).push(g.id); ticked = g; }
  }
  save();
  return ticked;
}

// ── Principper (dine egne) ────────────────────────────────
// Slettede gemmes som arkiverede, så gamle refleksioner stadig kan vise dem.
export const principles = () => S.principles.filter(p => !p.archived);
// Standardprincipperne er gemt på dansk og vises på det valgte sprog; dine egne vises, som du skrev dem
export const principleLabel = k => t(S.principles.find(p => p.k === k)?.label || 'Slettet princip');
export function addPrinciple(label) { const p = { k: uid('p'), label, archived: false }; S.principles.push(p); save(); return p; }
export function setPrinciple(k, label) { const p = S.principles.find(x => x.k === k); if (p) { p.label = label; save(); } }
export function removePrinciple(k) { const p = S.principles.find(x => x.k === k); if (p) { p.archived = true; save(); } }

// Hvor tit et princip er holdt i refleksionerne i perioden
export function principleKept(k, days = 30) {
  const list = journalSince(days).filter(e => e.kind === 'dag' && e.principles && k in e.principles);
  return { kept: list.filter(e => e.principles[k] !== false).length, of: list.length };
}
export function deleteEntry(id) {
  delPhotos((findEntry(id)?.photos || []).map(p => p.id));
  S.journal = S.journal.filter(e => e.id !== id);
  save();
}

// Dage i træk med mindst én indførsel (tæller fra i går, hvis du ikke har skrevet i dag endnu)
export function journalStreak() {
  const days = new Set(S.journal.map(e => e.ts.slice(0, 10)));
  const T = today();
  let d = days.has(key(T)) ? T : addDays(T, -1);
  let n = 0;
  while (days.has(key(d))) { n++; d = addDays(d, -1); }
  return n;
}

const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);

export function journalStats(days) {
  const list = journalSince(days);
  const refl = list.filter(e => e.kind === 'dag');
  return {
    written: new Set(list.map(e => e.ts.slice(0, 10))).size,
    of: days === 'alt' ? daysSinceStart() : days,
    count: list.length,
    mood: mean(refl.filter(e => e.mood).map(e => +e.mood)),
    principles: mean(refl.map(principlesShare).filter(v => v != null)),
    streak: journalStreak(),
  };
}

// Gennemsnitligt humør pr. dag i perioden (null hvor der ikke er skrevet)
export function moodSeries(days) {
  const n = days === 'alt' ? daysSinceStart() : days;
  const T = today();
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const k = key(addDays(T, -i));
    out.push(mean(S.journal.filter(e => e.kind === 'dag' && e.mood && e.ts.startsWith(k)).map(e => +e.mood)));
  }
  return out;
}
