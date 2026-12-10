// Indstillinger: en oversigt med underpunkter. Nye features får deres egen side her.
// Skærmtid, blokering og beskeder gemmer dine valg nu. Selve funktionen kræver en rigtig app (trin C/D); en hjemmeskærm-app må ikke styre andre apps eller sende beskeder af sig selv.
import { esc, icon, key, today, fmtMins } from '../util.js';
import {
  st, hooks, daysSinceStart, setting, setSetting, setUser, setJournalGoal, principles,
  exportData, importData, reset,
} from '../store.js';
import { phead, sh } from '../comp.js';
import { APPS, BLOCK_LEVELS } from '../lists.js';
import { VIEWS } from '../progress.js';

const SECTIONS = [['daily', 'Daglige mål'], ['chart', 'Progression'], ['future', 'Fremtidige mål'], ['journal', 'Journal']];
const THEMES = [
  ['papir', 'Papir', 'Standard. Lyst papir, romerske versaler, rosa og guld.'],
  ['dark', 'Papir mørk', 'Samme papir om natten. Mørk baggrund, lys skrift, rosa og guld.'],
  ['ler', 'Ler', 'Varm creme, hvide kort og lerfarve. Rolig serif og enkel skrift, uden pynt.'],
];
const appName =k => APPS.find(a => a[0] === k)?.[1] || k;
const levelName = k => BLOCK_LEVELS.find(l => l[0] === k)?.[1] || k;
const DAY = 864e5;

// ── Byggeklodser ──────────────────────────────────────────
const sw = (on, attrs, label) => `<button class="switch${on ? ' on' : ''}" ${attrs} role="switch" aria-checked="${!!on}" aria-label="${esc(label)}"><i></i></button>`;
const toggle = (p, title, sub) => `<div class="srow2"><span class="s2-main"><b>${title}</b>${sub ? `<i>${sub}</i>` : ''}</span>${sw(setting(p), `data-act="sset" data-k="${p}"`, title)}</div>`;
const link = (href, ic, title, sub, status = '') => `<a class="srow2 link" href="${href}">${icon(ic)}<span class="s2-main"><b>${title}</b>${sub ? `<i>${sub}</i>` : ''}</span>${status ? `<em class="s2-status">${status}</em>` : ''}${icon('chev')}</a>`;
const action = (act, ic, title, sub, cls = '') => `<button class="srow2 link${cls}" data-act="${act}">${icon(ic)}<span class="s2-main"><b>${title}</b>${sub ? `<i>${sub}</i>` : ''}</span>${icon('chev')}</button>`;
const stepper = (val, attrs, unit = 'min') => `<span class="mini-step"><button ${attrs} data-d="-5" aria-label="Mindre">${icon('minus')}</button><b>${val}<small>${unit}</small></b><button ${attrs} data-d="5" aria-label="Mere">${icon('plus')}</button></span>`;
const phoneNote = txt => `<p class="s-note">${icon('lock')}<span>${txt}</span></p>`;
const back = t => phead(t, '#/indstillinger');

// ── Oversigt ──────────────────────────────────────────────
function hub() {
  const s = st();
  const u = s.user;
  const scr = setting('screen');
  const blk = setting('block');
  const ntf = setting('notify');
  return `
${phead('Indstillinger')}
<h1 class="title">Indstil<span class="dim">linger</span></h1>

<a class="me-card card" href="#/indstillinger/profil">
  <span class="avatar lg">${esc((u.name || '?')[0])}</span>
  <div><b>${esc(u.name)}</b><span class="label">Dag ${daysSinceStart()} · Din profil</span>${u.why ? `<i class="me-why sm">“${esc(u.why)}”</i>` : ''}</div>
  ${icon('chev')}
</a>

${sh('Fokus')}
<div class="card list">
  ${link('#/indstillinger/skaermtid', 'clock', 'Skærmtid', 'Vennen spørger, når tiden løber', scr.on ? `${Object.keys(scr.apps).length} apps` : 'Fra')}
  ${link('#/indstillinger/blokering', 'shield', 'Blokering', '18+ og apps under Lock in', blk.adult ? `18+ · ${levelName(blk.level)}` : blk.lockApps ? 'Lock in' : 'Fra')}
  ${link('#/indstillinger/beskeder', 'bell', 'Beskeder fra vennen', 'Hvornår og hvordan den skriver', ntf.on ? 'Til' : 'Fra')}
</div>

${sh('Udseende')}
<div class="card list">
  ${link('#/indstillinger/layout', 'layout', 'Layout', 'Stil, forsiden, tekst og effekter', (THEMES.find(t => t[0] === setting('layout.theme')) || THEMES[0])[1])}
</div>

${journalBlock()}

${sh('Dine data')}
<div class="card list">
  ${action('sexport', 'download', 'Gem en sikkerhedskopi', 'Alle dine data og billeder som én fil')}
  ${action('simport', 'upload', 'Hent fra sikkerhedskopi', 'Erstatter det, der er i appen nu')}
  ${link('#/start', 'spark', 'Start forfra som ny', 'Velkomsten første gang, med dine egne mål')}
  ${link('#/velkomst', 'home', 'Vis velkomsten', 'Den korte intro, når appen åbner')}
  ${action('sreset', 'reset', 'Nulstil til eksempeldata', 'De opdigtede data til at prøve appen med', ' warn')}
</div>
<input type="file" accept=".json,application/json,text/plain" data-s="file" hidden>
<p class="s-about">Prototype · Alt gemmes kun på denne enhed</p>`;
}

function journalBlock() {
  const daily = st().daily.filter(g => !g.archived);
  const jg = daily.find(g => g.journal);
  const chip = (id, label, on) => `<button class="chip${on ? ' on' : ''}" data-act="sjournal" data-id="${id}" aria-pressed="${on}">${esc(label)}</button>`;
  return `${sh('Journal')}
<div class="card list">
  ${link('#/principper', 'spark', 'Mine principper', '', `${principles().length}`)}
  <div class="srow2 col">
    <span class="s2-main"><b>Sættes af sig selv</b><i>Det daglige mål, der bliver klaret, når du gemmer dagens refleksion</i></span>
    <div class="chips">${daily.map(g => chip(g.id, g.title, jg?.id === g.id)).join('')}${chip('', 'Intet', !jg)}</div>
  </div>
</div>`;
}

// ── Profil ────────────────────────────────────────────────
function profil() {
  const u = st().user;
  return `${back('Profil')}
<h1 class="title">Om <span class="dim">dig</span></h1>
<p class="sub">Vennen bruger det her til at tale til dig.</p>
<div class="card sform2">
  <label class="field"><span class="label">Navn</span><input data-u="name" value="${esc(u.name)}" maxlength="30" autocomplete="given-name"></label>
  <label class="field"><span class="label">Hvem vil du være om et år?</span><textarea data-u="why" rows="2" placeholder="Dit hvorfor, med dine egne ord">${esc(u.why || '')}</textarea></label>
  <label class="field"><span class="label">Hvad plejer du at glemme?</span><textarea data-u="forget" rows="2" placeholder="Fx. at svare folk, at drikke vand …">${esc(u.forget || '')}</textarea></label>
</div>
<p class="lk-note">Gemmes, mens du skriver.</p>`;
}

// ── Skærmtid ──────────────────────────────────────────────
function skaermtid() {
  const s = setting('screen');
  const name = esc(st().user.name);
  const m = s.mins;
  const why = st().user.why;
  const rows = APPS.map(([k, n]) => {
    const on = k in s.apps;
    return `<div class="srow2 app">
      <span class="s2-main"><b>${n}</b></span>
      ${on ? stepper(s.apps[k], `data-act="sappstep" data-app="${k}"`) : '<em class="s2-status">Fra</em>'}
      ${sw(on, `data-act="sapp" data-app="${k}"`, n)}
    </div>`;
  }).join('');
  const msgs = [
    [m, `${m} minutter, det gik hurtigt. Bliver du, eller smutter du?`],
    [m * 2, `${m * 2} nu … helt ærligt, er det det her, du har lyst til?`],
    [m * 3, 'Jeg siger ikke noget. Jeg tænker bare på det, du fortalte mig.'],
    [m * 4, s.why && why ? `“${esc(why)}” Det skrev du. Du vælger stadig selv.` : 'Du vælger stadig selv.'],
  ];
  return `${back('Skærmtid')}
<h1 class="title">Skærm<span class="dim">tid</span></h1>
<p class="sub">Vennen spørger. Den tvinger aldrig.</p>
${phoneNote('Dine valg gemmes. At holde øje med dine andre apps kræver den rigtige app fra App Store eller Google Play. Udgaven på hjemmeskærmen må ikke se andre apps.')}

<div class="card list mt">
  ${toggle('screen.on', 'Spørg mig, når tiden løber', 'Efter et stykke tid siger vennen det og spørger, om du vil fortsætte')}
</div>

<div class="${s.on ? '' : 'is-off'}">
${sh('Hvilke apps')}
<div class="card list">${rows}</div>
<p class="lk-note">Minutterne er, hvor længe du er i appen, før vennen spørger første gang. Derefter spørger den igen med samme mellemrum.</p>

${sh('Spørgsmålet')}
<div class="card list">
  <div class="srow2"><span class="s2-main"><b>Første gang efter</b><i>For nye apps</i></span>${stepper(m, 'data-act="sstep" data-k="screen.mins" data-min="5" data-max="120"')}</div>
  ${toggle('screen.total', 'Vis samlet tid i dag', 'Står på spørgsmålet, så du ser hele billedet')}
  ${toggle('screen.why', 'Vis mit hvorfor efter lang tid', 'Ved fjerde spørgsmål ser du det, du selv har skrevet')}
</div>

${sh('Sådan lyder det')}
<div class="card chat">
  ${msgs.map(([t, txt]) => `<div class="bubble"><span class="label">${fmtMins(t)}</span><p>${txt}</p></div>`).join('')}
  <p class="s-foot">Lukker du selv appen: <b>“Lukkede du lige selv? Det så jeg godt, ${name}.”</b></p>
</div>
</div>`;
}

// ── Blokering ─────────────────────────────────────────────
let bstep = null;      // null | 'on' (slå til) | 'off' (slå fra)
let showCode = false;
let draftLevel = null;

function blokering() {
  const b = setting('block');
  return `${back('Blokering')}
<h1 class="title">Bloke<span class="dim">ring</span></h1>
<p class="sub">Frivilligt. Du bestemmer, hvor svært det skal være.</p>
${phoneNote('Dine valg gemmes. Selve blokeringen kræver den rigtige app fra App Store eller Google Play. Udgaven på hjemmeskærmen kan ikke lukke andre apps eller sider.')}

${sh('18+ blokering')}
${b.adult ? adultOn(b) : adultOff(b)}

${sh('Under Lock in')}
<div class="card list">
  ${toggle('block.lockApps', 'Luk apps ude under Lock in', 'Mens en Lock in kører, er de valgte apps lukket')}
  ${b.lockApps ? `<div class="srow2 col"><span class="s2-main"><b>Hvilke apps</b></span><div class="chips">${APPS.map(([k, n]) => `<button class="chip${b.lockList.includes(k) ? ' on' : ''}" data-act="slockapp" data-app="${k}" aria-pressed="${b.lockList.includes(k)}">${n}</button>`).join('')}</div></div>` : ''}
</div>`;
}

function adultOff(b) {
  if (bstep !== 'on') {
    return `<div class="card list">
      <div class="srow2"><span class="s2-main"><b>Bloker 18+</b><i>Slå til, når du har bestemt dig</i></span>${sw(false, 'data-act="bon"', 'Bloker 18+')}</div>
    </div>`;
  }
  const lvl = draftLevel || b.level;
  return `<div class="card bform">
    <span class="label">Hvor svært skal det være at slå fra?</span>
    <div class="levels">${BLOCK_LEVELS.map(([k, n, d]) => `<button class="pick${k === lvl ? ' on' : ''}" data-act="blevel" data-v="${k}"><span class="dot"></span><span class="task-main"><span class="task-title">${n}</span><span class="task-meta">${d}</span></span></button>`).join('')}</div>
    ${lvl === 'hardcore' ? `<label class="field"><span class="label">Hvem får koden?</span><input data-b="person" value="${esc(b.person)}" placeholder="Fx. min bror" maxlength="40"></label>` : ''}
    <label class="field"><span class="label">Skriv til dig selv</span><textarea data-b="note" rows="3" placeholder="Hvorfor gør du det her? Du får det at se, hvis du vil slå den fra igen.">${esc(b.note)}</textarea></label>
    <div class="lk-row mt"><button class="btn btn-ghost" data-act="bcancel">Fortryd</button><button class="btn btn-dark" data-act="bconfirm">Slå til</button></div>
  </div>`;
}

function adultOn(b) {
  const days = Math.max(0, Math.floor((Date.now() - b.since) / DAY));
  const sinceTxt = days === 0 ? 'i dag' : days === 1 ? 'i går' : `for ${days} dage siden`;
  const head = `<div class="card bstatus">
    <div class="bs-top"><span class="label gold">Slået til · ${levelName(b.level)}</span><span class="label">${sinceTxt}</span></div>
    ${showCode && b.code ? `<div class="bcode"><span class="label">Giv koden til ${esc(b.person || 'en, du stoler på')}</span><b>${b.code.replace(/(\d{3})(\d{3})/, '$1 $2')}</b><i>Du ser den ikke igen her.</i><button class="btn btn-dark btn-block sm" data-act="bcodedone">Jeg har givet den videre</button></div>` : ''}
    ${b.note ? `<p class="bnote">“${esc(b.note)}”</p>` : ''}`;
  if (bstep !== 'off') {
    if (b.offAt) {
      const left = b.offAt - Date.now();
      return `${head}${left > 0
        ? `<p class="s-foot">Går fra om <b>${fmtMins(Math.ceil(left / 60000))}</b>.</p><button class="btn btn-dark btn-block mt-s" data-act="bkeep">Fortryd, behold den</button>`
        : `<p class="s-foot">De 24 timer er gået.</p><div class="lk-row mt-s"><button class="btn btn-ghost" data-act="boff">Slå fra</button><button class="btn btn-dark" data-act="bkeep">Behold den</button></div>`}</div>`;
    }
    return `${head}<button class="linkbtn left" data-act="bask">Slå fra …</button></div>`;
  }
  // Vennen reagerer, før du slår fra
  const reaction = b.note
    ? `Vent … jeg troede, du havde bestemt dig? ${days ? `For ${days} ${days === 1 ? 'dag' : 'dage'} siden` : 'I dag'} skrev du det, der står ovenover. Jeg tror stadig på den, der skrev det. Gør du?`
    : 'Vent … jeg troede, du havde bestemt dig? Jeg tror stadig på dig. Gør du?';
  let ctl = '';
  if (b.level === 'let') ctl = '<div class="lk-row"><button class="btn btn-ghost" data-act="boff">Slå fra alligevel</button><button class="btn btn-dark" data-act="bkeep">Behold den</button></div>';
  if (b.level === 'mellem') ctl = `<label class="field"><span class="label">Skriv: Jeg vælger selv at slå den fra</span><input data-b="confirm" autocomplete="off"></label><div class="lk-row mt"><button class="btn btn-ghost" data-act="boffsentence">Slå fra</button><button class="btn btn-dark" data-act="bkeep">Behold den</button></div>`;
  if (b.level === 'svaer') ctl = '<div class="lk-row"><button class="btn btn-ghost" data-act="bwait">Start 24 timer</button><button class="btn btn-dark" data-act="bkeep">Behold den</button></div>';
  if (b.level === 'hardcore') ctl = `<label class="field"><span class="label">Kode fra ${esc(b.person || 'din person')}</span><input data-b="code" inputmode="numeric" maxlength="7" autocomplete="off"></label><div class="lk-row mt"><button class="btn btn-ghost" data-act="boffcode">Slå fra</button><button class="btn btn-dark" data-act="bkeep">Behold den</button></div>`;
  return `${head}<p class="friend">${reaction}</p>${ctl}</div>`;
}

// ── Layout ────────────────────────────────────────────────
function layout() {
  const l = setting('layout');
  const rows = l.order.map((k, i) => {
    const n = SECTIONS.find(s => s[0] === k)?.[1] || k;
    const on = !l.hidden.includes(k);
    return `<div class="srow2 sec">
      <span class="ord"><button data-act="smove" data-k="${k}" data-d="-1" aria-label="Flyt op"${i === 0 ? ' disabled' : ''}>${icon('up')}</button><button data-act="smove" data-k="${k}" data-d="1" aria-label="Flyt ned"${i === l.order.length - 1 ? ' disabled' : ''}>${icon('down')}</button></span>
      <span class="s2-main"><b>${n}</b></span>
      ${sw(on, `data-act="ssec" data-k="${k}"`, n)}
    </div>`;
  }).join('');
  const seg = (p, v, items) => `<div class="seg2 sm">${items.map(([k, t]) => `<button class="${v === k ? 'on' : ''}" data-act="sval" data-k="${p}" data-v="${k}">${t}</button>`).join('')}</div>`;
  return `${back('Layout')}
<h1 class="title">Lay<span class="dim">out</span></h1>
<p class="sub">Sådan ser din app ud.</p>

${sh('Stil')}
<div class="themes">${THEMES.map(([k, n, d]) => `<button class="theme-pick${(l.theme || 'papir') === k ? ' on' : ''}" data-act="sval" data-k="layout.theme" data-v="${k}" aria-pressed="${(l.theme || 'papir') === k}" aria-label="${n}: ${d}">
  <span class="tp-prev tp-${k}"><span class="t">Aa</span><span class="c"></span><span class="c s"></span><span class="c"></span><span class="a"></span></span>
  <span class="tp-name">${n}</span>
</button>`).join('')}</div>
<p class="lk-note">${THEMES.find(t => t[0] === (l.theme || 'papir'))[2]}</p>

${sh('Progression')}
<div class="seg2 sm">${VIEWS.map(([k, n]) => `<button class="${(VIEWS.some(v => v[0] === l.progress) ? l.progress : 'graf') === k ? 'on' : ''}" data-act="sval" data-k="layout.progress" data-v="${k}">${n}</button>`).join('')}</div>

${sh('Forsiden')}
<div class="card list">${rows}</div>
<p class="lk-note">Overblikket og genvejene står altid øverst. Resten vælger du selv rækkefølgen på.</p>

${sh('Tekst')}
${seg('layout.text', l.text, [['normal', 'Normal'], ['stor', 'Stor']])}

${sh('Luft')}
${seg('layout.dense', l.dense ? '1' : '', [['', 'Luftig'], ['1', 'Tæt']])}

${sh('Effekter')}
<div class="card list">
  ${toggle('welcome', 'Kort velkomst', 'Når appen åbner. Højst 2 sekunder')}
  ${toggle('petals', 'Kronblade', 'På forsiden og når du krydser af')}
  ${toggle('haptics', 'Vibration', 'Et lille tryk, når du sætter flueben')}
</div>`;
}

// ── Beskeder fra vennen ───────────────────────────────────
function beskeder() {
  const n = setting('notify');
  const name = esc(st().user.name);
  const time = (p, label) => `<label class="srow2"><span class="s2-main"><b>${label}</b></span><input type="time" class="s-time" data-time="${p}" value="${setting(p)}"></label>`;
  return `${back('Beskeder')}
<h1 class="title">Beske<span class="dim">der</span></h1>
<p class="sub">Vennen skriver på det rigtige tidspunkt.</p>
${phoneNote('Dine valg gemmes. Beskeder, der kommer af sig selv på de valgte tider, kræver den rigtige app fra App Store eller Google Play.')}

<div class="card list mt">${toggle('notify.on', 'Beskeder fra vennen', 'Slå alt fra her, hvis du vil have ro')}</div>

<div class="${n.on ? '' : 'is-off'}">
${sh('Hvornår')}
<div class="card list">
  ${time('notify.morning', 'Morgen: sæt dagen')}
  ${time('notify.evening', 'Aften: luk dagen')}
</div>

${sh('Ro')}
<div class="card list">
  ${time('notify.quietFrom', 'Stille fra')}
  ${time('notify.quietTo', 'Stille til')}
</div>
<p class="lk-note">I de stille timer skriver vennen ikke. Heller ikke om skærmtid.</p>

${sh('Hvad den skriver om')}
<div class="card list">
  ${toggle('notify.missing', 'Det, der mangler', 'Om aftenen, hvis et dagligt mål ikke er klaret')}
  ${toggle('notify.lockin', 'Foreslå Lock in', 'Når du plejer at have tid')}
  ${toggle('notify.random', 'Også uden grund', 'En gang imellem, bare for at sige noget godt')}
</div>

${sh('Sådan lyder det')}
<div class="card chat">
  <div class="bubble"><span class="label">${n.morning.replace(':', '.')}</span><p>Godmorgen ${name}. Jeg har en god fornemmelse med i dag. Hvad går vi efter?</p></div>
  <div class="bubble"><span class="label">${n.evening.replace(':', '.')}</span><p>Du gjorde det, du sagde. Jeg er stolt af dig. Sov godt.</p></div>
</div>
</div>`;
}

const PAGES = { profil, skaermtid, blokering, layout, beskeder };

export function render({ m, enter }) {
  if (enter) { bstep = null; draftLevel = null; }
  const p = m[1];
  return (p && PAGES[p] ? PAGES[p] : hub)();
}

export function bind(root) {
  root.oninput = e => {
    const t = e.target;
    if (t.dataset.u) {
      const k = t.dataset.u;
      const v = k === 'name' ? t.value.trim() : t.value;
      if (k === 'name' && !v) return; // et navn skal der være
      setUser(k, v);
    }
    if (t.dataset.b === 'note' || t.dataset.b === 'person') setSetting('block.' + t.dataset.b, t.value);
  };
  root.querySelectorAll('[data-time]').forEach(el => el.addEventListener('change', () => { if (el.value) setSetting(el.dataset.time, el.value); }));
  root.querySelector('[data-u="name"]')?.addEventListener('blur', e => { if (!e.target.value.trim()) e.target.value = st().user.name; });
  const file = root.querySelector('[data-s="file"]');
  file?.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      if (!confirm('Erstat alt i appen med sikkerhedskopien?')) return;
      await importData(text);
      hooks.toast('Sikkerhedskopien er hentet');
      hooks.refresh();
    } catch (err) {
      alert(err.message || 'Filen kunne ikke læses.');
    } finally { file.value = ''; }
  });
}

function shake(el) {
  el?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
}

function blockOff() {
  setSetting('block', { ...setting('block'), adult: false, since: null, offAt: null, code: '', note: '' });
  bstep = null;
  hooks.toast('18+ blokeringen er slået fra');
  hooks.refresh();
}

export const acts = {
  sset(el) { setSetting(el.dataset.k, !setting(el.dataset.k)); hooks.refresh(); },
  sval(el) { const v = el.dataset.v; setSetting(el.dataset.k, el.dataset.k === 'layout.dense' ? v === '1' : v); hooks.refresh(); },
  sstep(el) {
    const n = Math.min(+el.dataset.max || 999, Math.max(+el.dataset.min || 1, setting(el.dataset.k) + +el.dataset.d));
    setSetting(el.dataset.k, n); hooks.refresh();
  },
  sapp(el) {
    const apps = { ...setting('screen.apps') };
    if (el.dataset.app in apps) delete apps[el.dataset.app]; else apps[el.dataset.app] = setting('screen.mins');
    setSetting('screen.apps', apps); hooks.refresh();
  },
  sappstep(el) {
    const apps = { ...setting('screen.apps') };
    apps[el.dataset.app] = Math.min(180, Math.max(5, apps[el.dataset.app] + +el.dataset.d));
    setSetting('screen.apps', apps); hooks.refresh();
  },
  slockapp(el) {
    const l = setting('block.lockList');
    setSetting('block.lockList', l.includes(el.dataset.app) ? l.filter(x => x !== el.dataset.app) : [...l, el.dataset.app]);
    hooks.refresh();
  },
  smove(el) {
    const o = [...setting('layout.order')];
    const i = o.indexOf(el.dataset.k), j = i + +el.dataset.d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    setSetting('layout.order', o); hooks.refresh();
  },
  ssec(el) {
    const h = setting('layout.hidden');
    setSetting('layout.hidden', h.includes(el.dataset.k) ? h.filter(x => x !== el.dataset.k) : [...h, el.dataset.k]);
    hooks.refresh();
  },
  sjournal(el) { setJournalGoal(el.dataset.id || null); hooks.refresh(); },

  // 18+ blokering
  bon() { bstep = 'on'; draftLevel = setting('block.level'); hooks.refresh(); },
  blevel(el) { draftLevel = el.dataset.v; hooks.refresh(); },
  bcancel() { bstep = null; hooks.refresh(); },
  bconfirm() {
    const lvl = draftLevel || setting('block.level');
    if (lvl === 'hardcore' && !setting('block.person').trim()) { const i = document.querySelector('[data-b="person"]'); shake(i); i?.focus(); return; }
    const code = lvl === 'hardcore' ? String(Math.floor(100000 + Math.random() * 900000)) : '';
    setSetting('block', { ...setting('block'), adult: true, level: lvl, since: Date.now(), offAt: null, code });
    showCode = !!code;
    bstep = null;
    hooks.toast('18+ blokeringen er slået til');
    hooks.refresh();
  },
  bcodedone() { showCode = false; hooks.refresh(); },
  bask() { bstep = 'off'; hooks.refresh(); },
  bkeep() { bstep = null; setSetting('block.offAt', null); hooks.toast('Godt valg. Den bliver.'); hooks.refresh(); },
  boff() { blockOff(); },
  boffsentence() {
    const i = document.querySelector('[data-b="confirm"]');
    if (i?.value.trim().toLowerCase().replace(/[.!]$/, '') !== 'jeg vælger selv at slå den fra') { shake(i); i?.focus(); return; }
    blockOff();
  },
  boffcode() {
    const i = document.querySelector('[data-b="code"]');
    if (i?.value.replace(/\s/g, '') !== setting('block.code')) { shake(i); i?.focus(); return; }
    blockOff();
  },
  bwait() { setSetting('block.offAt', Date.now() + DAY); bstep = null; hooks.refresh(); },

  // Data
  async sexport() {
    const name = `maal-app-${key(today())}.json`;
    const blob = new Blob([await exportData()], { type: 'application/json' });
    // På telefonen: del filen (gem i Filer, send til dig selv, læg i skyen). På pc'en: hent den.
    const file = new File([blob], name, { type: 'application/json' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'Sikkerhedskopi' }); hooks.toast('Sikkerhedskopien er klar'); }
      catch (err) { if (err?.name !== 'AbortError') hooks.toast('Kunne ikke dele filen'); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    hooks.toast('Sikkerhedskopien er gemt');
  },
  simport() { document.querySelector('[data-s="file"]')?.click(); },
  sreset() {
    if (!confirm('Nulstil til eksempeldata? Alt, du har skrevet, bliver erstattet.')) return;
    reset();
    location.hash = '#/';
  },
};
