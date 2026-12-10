// Indstillinger: en oversigt med underpunkter. Nye features får deres egen side her.
// Skærmtid, blokering og beskeder gemmer dine valg. En hjemmeskærm-app må ikke styre andre apps eller sende beskeder af sig selv,
// så siderne har guides til iPhonens egen Skærmtid, Fokus og Genveje med dine valg sat ind. En rigtig app (trin C/D) kan gøre det selv.
import { esc, icon, key, today, fmtMins, hm } from '../util.js';
import {
  st, hooks, daysSinceStart, setting, setSetting, setUser, setJournalGoal, principles,
  exportData, importData, reset,
} from '../store.js';
import { phead, sh } from '../comp.js';
import { APPS, BLOCK_LEVELS } from '../lists.js';
import { VIEWS } from '../progress.js';
import { t, tn, N_, LANGS, getLang, locale } from '../i18n.js';

const SECTIONS = [['daily', N_('Daglige mål')], ['chart', N_('Progression')], ['future', N_('Fremtidige mål')], ['journal', N_('Journal')]];
const THEMES = [
  ['papir', N_('Papir'), N_('Standard. Lyst papir, romerske versaler, rosa og guld.')],
  ['dark', N_('Papir mørk'), N_('Samme papir om natten. Mørk baggrund, lys skrift, rosa og guld.')],
  ['ler', N_('Ler'), N_('Varm creme, hvide kort og lerfarve. Rolig serif og enkel skrift, uden pynt.')],
];
const levelName = k => t(BLOCK_LEVELS.find(l => l[0] === k)?.[1] || k);
const langName = () => LANGS.find(l => l[0] === getLang())?.[1] || 'English';
const DAY = 864e5;

// ── Byggeklodser ──────────────────────────────────────────
const sw = (on, attrs, label) => `<button class="switch${on ? ' on' : ''}" ${attrs} role="switch" aria-checked="${!!on}" aria-label="${esc(label)}"><i></i></button>`;
const toggle = (p, title, sub) => `<div class="srow2"><span class="s2-main"><b>${title}</b>${sub ? `<i>${sub}</i>` : ''}</span>${sw(setting(p), `data-act="sset" data-k="${p}"`, title)}</div>`;
const link = (href, ic, title, sub, status = '') => `<a class="srow2 link" href="${href}">${icon(ic)}<span class="s2-main"><b>${title}</b>${sub ? `<i>${sub}</i>` : ''}</span>${status ? `<em class="s2-status">${status}</em>` : ''}${icon('chev')}</a>`;
const action = (act, ic, title, sub, cls = '') => `<button class="srow2 link${cls}" data-act="${act}">${icon(ic)}<span class="s2-main"><b>${title}</b>${sub ? `<i>${sub}</i>` : ''}</span>${icon('chev')}</button>`;
const stepper = (val, attrs, unit = t('min')) => `<span class="mini-step"><button ${attrs} data-d="-5" aria-label="${t('Mindre')}">${icon('minus')}</button><b>${val}<small>${unit}</small></b><button ${attrs} data-d="5" aria-label="${t('Mere')}">${icon('plus')}</button></span>`;
const phoneNote = txt => `<p class="s-note">${icon('lock')}<span>${txt}</span></p>`;
const back = t => phead(t, '#/indstillinger');

// ── Guides til iPhone ─────────────────────────────────────
// Appen må ikke selv styre andre apps. Det kan iPhonens egen Skærmtid, Fokus og Genveje, så her står trinene med dine valg sat ind.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const b_ = s => `<b>${s}</b>`;
const path = (...xs) => b_(xs.join(' › '));
const andList = xs => { try { return new Intl.ListFormat(locale(), { type: 'conjunction' }).format(xs); } catch { return xs.join(', '); } };
const appNames = keys => andList(keys.map(k => t(APPS.find(a => a[0] === k)?.[1] || k)));
const copyBox = txt => `<div class="g-copy"><p>${esc(txt)}</p><button class="btn btn-ghost sm" data-act="scopy" data-text="${esc(txt)}">${t('Kopiér')}</button></div>`;
const guide = (title, sub, steps, foot = '') => `<details class="card guide"${IOS ? ' open' : ''}>
  <summary>${icon('phone')}<span class="s2-main"><b>${title}</b><i>${sub}</i></span>${icon('down')}</summary>
  <ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>
  ${foot ? `<p class="g-foot">${foot}</p>` : ''}<p class="g-foot">${t('Navnene kan stå lidt anderledes, alt efter din iOS.')}</p>
</details>`;
const shortcutStart = () => t('Åbn {p}, og tryk {b}.', { p: path(t('Genveje'), t('Automatisering')), b: b_('+') });

// ── Oversigt ──────────────────────────────────────────────
function hub() {
  const s = st();
  const u = s.user;
  const scr = setting('screen');
  const blk = setting('block');
  const ntf = setting('notify');
  return `
${phead(t('Indstillinger'))}
<h1 class="title">${t('Indstil<span class="dim">linger</span>')}</h1>

<a class="me-card card" href="#/indstillinger/profil">
  <span class="avatar lg">${esc((u.name || '?')[0])}</span>
  <div><b>${esc(u.name)}</b><span class="label">${t('Dag {n}', { n: daysSinceStart() })} · ${t('Din profil')}</span>${u.why ? `<i class="me-why sm">“${esc(u.why)}”</i>` : ''}</div>
  ${icon('chev')}
</a>

${sh(t('Fokus'))}
<div class="card list">
  ${link('#/indstillinger/skaermtid', 'clock', t('Skærmtid'), t('Vennen spørger, når tiden løber'), scr.on ? t('{n} apps', { n: Object.keys(scr.apps).length }) : t('Fra'))}
  ${link('#/indstillinger/blokering', 'shield', t('Blokering'), t('18+ og apps under Lock in'), blk.adult ? `18+ · ${levelName(blk.level)}` : blk.lockApps ? t('Lock in') : t('Fra'))}
  ${link('#/indstillinger/beskeder', 'bell', t('Beskeder fra vennen'), t('Hvornår og hvordan den skriver'), ntf.on ? t('Til') : t('Fra'))}
</div>

${sh(t('Udseende'))}
<div class="card list">
  ${link('#/indstillinger/sprog', 'globe', t('Sprog'), t('Appens sprog'), langName())}
  ${link('#/indstillinger/layout', 'layout', t('Layout'), t('Stil, forsiden, tekst og effekter'), t((THEMES.find(x => x[0] === setting('layout.theme')) || THEMES[0])[1]))}
</div>

${journalBlock()}

${sh(t('Dine data'))}
<div class="card list">
  ${action('sexport', 'download', t('Gem en sikkerhedskopi'), t('Alle dine data og billeder som én fil'))}
  ${action('simport', 'upload', t('Hent fra sikkerhedskopi'), t('Erstatter det, der er i appen nu'))}
  ${link('#/start', 'spark', t('Start forfra som ny'), t('Velkomsten første gang, med dine egne mål'))}
  ${link('#/velkomst', 'home', t('Vis velkomsten'), t('Den korte intro, når appen åbner'))}
  ${action('sreset', 'reset', t('Nulstil til eksempeldata'), t('De opdigtede data til at prøve appen med'), ' warn')}
</div>
<input type="file" accept=".json,application/json,text/plain" data-s="file" hidden>
<p class="s-about">${t('Prototype · Alt gemmes kun på denne enhed')}</p>`;
}

function journalBlock() {
  const daily = st().daily.filter(g => !g.archived);
  const jg = daily.find(g => g.journal);
  const chip = (id, label, on) => `<button class="chip${on ? ' on' : ''}" data-act="sjournal" data-id="${id}" aria-pressed="${on}">${esc(label)}</button>`;
  return `${sh(t('Journal'))}
<div class="card list">
  ${link('#/principper', 'spark', t('Mine principper'), '', `${principles().length}`)}
  <div class="srow2 col">
    <span class="s2-main"><b>${t('Sættes af sig selv')}</b><i>${t('Det daglige mål, der bliver klaret, når du gemmer dagens refleksion')}</i></span>
    <div class="chips">${daily.map(g => chip(g.id, g.title, jg?.id === g.id)).join('')}${chip('', t('Intet'), !jg)}</div>
  </div>
</div>`;
}

// ── Profil ────────────────────────────────────────────────
function profil() {
  const u = st().user;
  return `${back(t('Profil'))}
<h1 class="title">${t('Om <span class="dim">dig</span>')}</h1>
<p class="sub">${t('Vennen bruger det her til at tale til dig.')}</p>
<div class="card sform2">
  <label class="field"><span class="label">${t('Navn')}</span><input data-u="name" value="${esc(u.name)}" maxlength="30" autocomplete="given-name"></label>
  <label class="field"><span class="label">${t('Hvem vil du være om et år?')}</span><textarea data-u="why" rows="2" placeholder="${t('Dit hvorfor, med dine egne ord')}">${esc(u.why || '')}</textarea></label>
  <label class="field"><span class="label">${t('Hvad plejer du at glemme?')}</span><textarea data-u="forget" rows="2" placeholder="${t('Fx. at svare folk, at drikke vand …')}">${esc(u.forget || '')}</textarea></label>
</div>
<p class="lk-note">${t('Gemmes, mens du skriver.')}</p>`;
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
      <span class="s2-main"><b>${t(n)}</b></span>
      ${on ? stepper(s.apps[k], `data-act="sappstep" data-app="${k}"`) : `<em class="s2-status">${t('Fra')}</em>`}
      ${sw(on, `data-act="sapp" data-app="${k}"`, n)}
    </div>`;
  }).join('');
  const msgs = [
    [m, t('{n} minutter, det gik hurtigt. Bliver du, eller smutter du?', { n: m })],
    [m * 2, t('{n} nu … helt ærligt, er det det her, du har lyst til?', { n: m * 2 })],
    [m * 3, t('Jeg siger ikke noget. Jeg tænker bare på det, du fortalte mig.')],
    [m * 4, s.why && why ? `“${esc(why)}” ${t('Det skrev du. Du vælger stadig selv.')}` : t('Du vælger stadig selv.')],
  ];
  return `${back(t('Skærmtid'))}
<h1 class="title">${t('Skærm<span class="dim">tid</span>')}</h1>
<p class="sub">${t('Vennen spørger. Den tvinger aldrig.')}</p>
${phoneNote(t('Appen må ikke selv se dine andre apps. På iPhone kan Skærmtid og Genveje gøre det for den. Se guiderne nederst.'))}

<div class="card list mt">
  ${toggle('screen.on', t('Spørg mig, når tiden løber'), t('Efter et stykke tid siger vennen det og spørger, om du vil fortsætte'))}
</div>

<div class="${s.on ? '' : 'is-off'}">
${sh(t('Hvilke apps'))}
<div class="card list">${rows}</div>
<p class="lk-note">${t('Minutterne er, hvor længe du er i appen, før vennen spørger første gang. Derefter spørger den igen med samme mellemrum.')}</p>

${sh(t('Spørgsmålet'))}
<div class="card list">
  <div class="srow2"><span class="s2-main"><b>${t('Første gang efter')}</b><i>${t('For nye apps')}</i></span>${stepper(m, 'data-act="sstep" data-k="screen.mins" data-min="5" data-max="120"')}</div>
  ${toggle('screen.total', t('Vis samlet tid i dag'), t('Står på spørgsmålet, så du ser hele billedet'))}
  ${toggle('screen.why', t('Vis mit hvorfor efter lang tid'), t('Ved fjerde spørgsmål ser du det, du selv har skrevet'))}
</div>

${sh(t('Sådan lyder det'))}
<div class="card chat">
  ${msgs.map(([t, txt]) => `<div class="bubble"><span class="label">${fmtMins(t)}</span><p>${txt}</p></div>`).join('')}
  <p class="s-foot">${t('Lukker du selv appen: <b>“Lukkede du lige selv? Det så jeg godt, {name}.”</b>', { name })}</p>
</div>
</div>

${sh(t('På din iPhone'))}
${screenGuides(s)}`;
}

function screenGuides(s) {
  const keys = Object.keys(s.apps);
  const apps = keys.length ? b_(appNames(keys)) : t('de apps, du vil holde øje med');
  const limits = keys.length ? b_(keys.map(k => `${t(APPS.find(a => a[0] === k)?.[1] || k)} ${s.apps[k]} ${t('min')}`).join(' · ')) : '';
  return guide(t('Spørg efter et stykke tid'), `${t('Skærmtid')} › ${t('Appgrænser')}`, [
    t('Åbn {p}, og tryk {b}.', { p: path(t('Indstillinger'), t('Skærmtid'), t('Appgrænser')), b: b_(t('Tilføj grænse')) }),
    keys.length ? t('Lav én grænse for hver app med minutterne herover: {list}.', { list: limits }) : t('Vælg først de apps, du vil holde øje med, herover.'),
    t('Lad {b} være slået fra. Så spørger iPhonen, og du kan altid vælge at fortsætte. Ligesom vennen.', { b: b_(t('Bloker ved grænse')) }),
  ]) + guide(t('Vennen siger noget, når du åbner appen'), `${t('Genveje')} › ${t('Automatisering')}`, [
    shortcutStart(),
    t('Vælg {b}, vælg {apps}, sæt flueben ved {c}, og vælg {d}.', { b: b_(t('App')), apps, c: b_(t('Åbnes')), d: b_(t('Kør med det samme')) }),
    t('Tilføj handlingen {b}, og sæt denne tekst ind:', { b: b_(t('Vis notifikation')) }) + copyBox(t('Hej {name}. Du åbnede den lige. Er det det, du har lyst til nu?', { name: st().user.name })),
  ]);
}

// ── Blokering ─────────────────────────────────────────────
let bstep = null;      // null | 'on' (slå til) | 'off' (slå fra)
let showCode = false;
let draftLevel = null;

function blokering() {
  const b = setting('block');
  return `${back(t('Blokering'))}
<h1 class="title">${t('Bloke<span class="dim">ring</span>')}</h1>
<p class="sub">${t('Frivilligt. Du bestemmer, hvor svært det skal være.')}</p>
${phoneNote(t('Appen kan ikke selv lukke andre apps eller sider. På iPhone kan Skærmtid og Fokus gøre det. Se guiderne herunder.'))}

${sh(t('18+ blokering'))}
${b.adult ? adultOn(b) : adultOff(b)}
${adultGuide(b)}

${sh(t('Under Lock in'))}
<div class="card list">
  ${toggle('block.lockApps', t('Luk apps ude under Lock in'), t('Mens en Lock in kører, er de valgte apps lukket'))}
  ${b.lockApps ? `<div class="srow2 col"><span class="s2-main"><b>${t('Hvilke apps')}</b></span><div class="chips">${APPS.map(([k, n]) => `<button class="chip${b.lockList.includes(k) ? ' on' : ''}" data-act="slockapp" data-app="${k}" aria-pressed="${b.lockList.includes(k)}">${t(n)}</button>`).join('')}</div></div>` : ''}
</div>
${lockGuide(b)}`;
}

function adultGuide(b) {
  const code = b_(t('Lås indstillinger for Skærmtid'));
  return guide(t('18+ på iPhone'), `${t('Skærmtid')} › ${t('Indhold og anonymitet')}`, [
    t('Åbn {p}, og slå Skærmtid til, hvis den er slået fra.', { p: path(t('Indstillinger'), t('Skærmtid')) }),
    t('Tryk {b}, og slå det til.', { b: b_(t('Indhold og anonymitet')) }),
    t('Tryk {p}, og vælg {b}.', { p: path(t('App Store, medier, web og køb'), t('Webindhold')), b: b_(t('Begræns websteder for voksne')) }),
    b.level === 'hardcore'
      ? t('Tryk {b} under Skærmtid, og lad {x} vælge koden, uden at du ser den.', { b: code, x: esc(b.person || t('en, du stoler på')) })
      : t('Tryk {b} under Skærmtid, og vælg en kode. Så slår du den ikke fra ved et uheld.', { b: code }),
  ], t('Vil du slå den fra, så gør det her i appen først. Vennen spørger, før du gør det.'));
}

function lockGuide(b) {
  const apps = b.lockList.length ? b_(appNames(b.lockList)) : t('de apps, der forstyrrer dig');
  return guide(t('Lock in på iPhone'), t('Fokus'), [
    t('Åbn {p}, tryk {b}, og vælg {c}. Kald den Lock in.', { p: path(t('Indstillinger'), t('Fokus')), b: b_('+'), c: b_(t('Tilpasset')) }),
    t('Under {b} vælger du, at {apps} skal være stille.', { b: b_(t('Apps')), apps }),
    t('Under {b} kan du vælge en hjemmeskærm uden de apps.', { b: b_(t('Tilpas skærme')) }),
    t('Slå Lock in til i {b}, når du starter en Lock in.', { b: b_(t('Kontrolcenter')) }),
  ]);
}

function adultOff(b) {
  if (bstep !== 'on') {
    return `<div class="card list">
      <div class="srow2"><span class="s2-main"><b>${t('Bloker 18+')}</b><i>${t('Slå til, når du har bestemt dig')}</i></span>${sw(false, 'data-act="bon"', t('Bloker 18+'))}</div>
    </div>`;
  }
  const lvl = draftLevel || b.level;
  return `<div class="card bform">
    <span class="label">${t('Hvor svært skal det være at slå fra?')}</span>
    <div class="levels">${BLOCK_LEVELS.map(([k, n, d]) => `<button class="pick${k === lvl ? ' on' : ''}" data-act="blevel" data-v="${k}"><span class="dot"></span><span class="task-main"><span class="task-title">${t(n)}</span><span class="task-meta">${t(d)}</span></span></button>`).join('')}</div>
    ${lvl === 'hardcore' ? `<label class="field"><span class="label">${t('Hvem får koden?')}</span><input data-b="person" value="${esc(b.person)}" placeholder="${t('Fx. min bror')}" maxlength="40"></label>` : ''}
    <label class="field"><span class="label">${t('Skriv til dig selv')}</span><textarea data-b="note" rows="3" placeholder="${t('Hvorfor gør du det her? Du får det at se, hvis du vil slå den fra igen.')}">${esc(b.note)}</textarea></label>
    <div class="lk-row mt"><button class="btn btn-ghost" data-act="bcancel">${t('Fortryd')}</button><button class="btn btn-dark" data-act="bconfirm">${t('Slå til')}</button></div>
  </div>`;
}

function adultOn(b) {
  const days = Math.max(0, Math.floor((Date.now() - b.since) / DAY));
  const sinceTxt = days === 0 ? t('i dag') : days === 1 ? t('i går') : t('for {n} dage siden', { n: days });
  const head = `<div class="card bstatus">
    <div class="bs-top"><span class="label gold">${t('Slået til')} · ${levelName(b.level)}</span><span class="label">${sinceTxt}</span></div>
    ${showCode && b.code ? `<div class="bcode"><span class="label">${t('Giv koden til {x}', { x: esc(b.person || t('en, du stoler på')) })}</span><b>${b.code.replace(/(\d{3})(\d{3})/, '$1 $2')}</b><i>${t('Du ser den ikke igen her.')}</i><button class="btn btn-dark btn-block sm" data-act="bcodedone">${t('Jeg har givet den videre')}</button></div>` : ''}
    ${b.note ? `<p class="bnote">“${esc(b.note)}”</p>` : ''}`;
  if (bstep !== 'off') {
    if (b.offAt) {
      const left = b.offAt - Date.now();
      return `${head}${left > 0
        ? `<p class="s-foot">${t('Går fra om <b>{x}</b>.', { x: fmtMins(Math.ceil(left / 60000)) })}</p><button class="btn btn-dark btn-block mt-s" data-act="bkeep">${t('Fortryd, behold den')}</button>`
        : `<p class="s-foot">${t('De 24 timer er gået.')}</p><div class="lk-row mt-s"><button class="btn btn-ghost" data-act="boff">${t('Slå fra')}</button><button class="btn btn-dark" data-act="bkeep">${t('Behold den')}</button></div>`}</div>`;
    }
    return `${head}<button class="linkbtn left" data-act="bask">${t('Slå fra …')}</button></div>`;
  }
  // Vennen reagerer, før du slår fra
  const reaction = b.note
    ? t('Vent … jeg troede, du havde bestemt dig? {when} skrev du det, der står ovenover. Jeg tror stadig på den, der skrev det. Gør du?', { when: days ? tn(days, 'For {n} dag siden', 'For {n} dage siden') : t('I dag') })
    : t('Vent … jeg troede, du havde bestemt dig? Jeg tror stadig på dig. Gør du?');
  let ctl = '';
  if (b.level === 'let') ctl = `<div class="lk-row"><button class="btn btn-ghost" data-act="boff">${t('Slå fra alligevel')}</button><button class="btn btn-dark" data-act="bkeep">${t('Behold den')}</button></div>`;
  if (b.level === 'mellem') ctl = `<label class="field"><span class="label">${t('Skriv')}: ${t('Jeg vælger selv at slå den fra')}</span><input data-b="confirm" autocomplete="off"></label><div class="lk-row mt"><button class="btn btn-ghost" data-act="boffsentence">${t('Slå fra')}</button><button class="btn btn-dark" data-act="bkeep">${t('Behold den')}</button></div>`;
  if (b.level === 'svaer') ctl = `<div class="lk-row"><button class="btn btn-ghost" data-act="bwait">${t('Start 24 timer')}</button><button class="btn btn-dark" data-act="bkeep">${t('Behold den')}</button></div>`;
  if (b.level === 'hardcore') ctl = `<label class="field"><span class="label">${t('Kode fra {x}', { x: esc(b.person || t('din person')) })}</span><input data-b="code" inputmode="numeric" maxlength="7" autocomplete="off"></label><div class="lk-row mt"><button class="btn btn-ghost" data-act="boffcode">${t('Slå fra')}</button><button class="btn btn-dark" data-act="bkeep">${t('Behold den')}</button></div>`;
  return `${head}<p class="friend">${reaction}</p>${ctl}</div>`;
}

// ── Layout ────────────────────────────────────────────────
function layout() {
  const l = setting('layout');
  const rows = l.order.map((k, i) => {
    const n = t(SECTIONS.find(s => s[0] === k)?.[1] || k);
    const on = !l.hidden.includes(k);
    return `<div class="srow2 sec">
      <span class="ord"><button data-act="smove" data-k="${k}" data-d="-1" aria-label="${t('Flyt op')}"${i === 0 ? ' disabled' : ''}>${icon('up')}</button><button data-act="smove" data-k="${k}" data-d="1" aria-label="${t('Flyt ned')}"${i === l.order.length - 1 ? ' disabled' : ''}>${icon('down')}</button></span>
      <span class="s2-main"><b>${n}</b></span>
      ${sw(on, `data-act="ssec" data-k="${k}"`, n)}
    </div>`;
  }).join('');
  const seg = (p, v, items) => `<div class="seg2 sm">${items.map(([k, l]) => `<button class="${v === k ? 'on' : ''}" data-act="sval" data-k="${p}" data-v="${k}">${l}</button>`).join('')}</div>`;
  return `${back(t('Layout'))}
<h1 class="title">${t('Lay<span class="dim">out</span>')}</h1>
<p class="sub">${t('Sådan ser din app ud.')}</p>

${sh(t('Stil'))}
<div class="themes">${THEMES.map(([k, n, d]) => `<button class="theme-pick${(l.theme || 'papir') === k ? ' on' : ''}" data-act="sval" data-k="layout.theme" data-v="${k}" aria-pressed="${(l.theme || 'papir') === k}" aria-label="${t(n)}: ${t(d)}">
  <span class="tp-prev tp-${k}"><span class="t">Aa</span><span class="c"></span><span class="c s"></span><span class="c"></span><span class="a"></span></span>
  <span class="tp-name">${t(n)}</span>
</button>`).join('')}</div>
<p class="lk-note">${t((THEMES.find(x => x[0] === (l.theme || 'papir')) || THEMES[0])[2])}</p>

${sh(t('Progression'))}
<div class="seg2 sm">${VIEWS.map(([k, n]) => `<button class="${(VIEWS.some(v => v[0] === l.progress) ? l.progress : 'graf') === k ? 'on' : ''}" data-act="sval" data-k="layout.progress" data-v="${k}">${t(n)}</button>`).join('')}</div>

${sh(t('Forsiden'))}
<div class="card list">${rows}</div>
<p class="lk-note">${t('Overblikket og genvejene står altid øverst. Resten vælger du selv rækkefølgen på.')}</p>

${sh(t('Tekst'))}
${seg('layout.text', l.text, [['normal', t('Normal')], ['stor', t('Stor')]])}

${sh(t('Luft'))}
${seg('layout.dense', l.dense ? '1' : '', [['', t('Luftig')], ['1', t('Tæt')]])}

${sh(t('Effekter'))}
<div class="card list">
  ${toggle('welcome', t('Kort velkomst'), t('Når appen åbner. Højst 2 sekunder'))}
  ${toggle('petals', t('Kronblade'), t('På forsiden og når du krydser af'))}
  ${toggle('haptics', t('Vibration'), t('Et lille tryk, når du sætter flueben'))}
</div>`;
}

// ── Beskeder fra vennen ───────────────────────────────────
function beskeder() {
  const n = setting('notify');
  const name = esc(st().user.name);
  const time = (p, label) => `<label class="srow2"><span class="s2-main"><b>${label}</b></span><input type="time" class="s-time" data-time="${p}" value="${setting(p)}"></label>`;
  return `${back(t('Beskeder'))}
<h1 class="title">${t('Beske<span class="dim">der</span>')}</h1>
<p class="sub">${t('Vennen skriver på det rigtige tidspunkt.')}</p>
${phoneNote(t('Appen kan ikke selv sende beskeder på bestemte tider. På iPhone kan Genveje gøre det. Se guiden nederst.'))}

<div class="card list mt">${toggle('notify.on', t('Beskeder fra vennen'), t('Slå alt fra her, hvis du vil have ro'))}</div>

<div class="${n.on ? '' : 'is-off'}">
${sh(t('Hvornår'))}
<div class="card list">
  ${time('notify.morning', t('Morgen: sæt dagen'))}
  ${time('notify.evening', t('Aften: luk dagen'))}
</div>

${sh(t('Ro'))}
<div class="card list">
  ${time('notify.quietFrom', t('Stille fra'))}
  ${time('notify.quietTo', t('Stille til'))}
</div>
<p class="lk-note">${t('I de stille timer skriver vennen ikke. Heller ikke om skærmtid.')}</p>

${sh(t('Hvad den skriver om'))}
<div class="card list">
  ${toggle('notify.missing', t('Det, der mangler'), t('Om aftenen, hvis et dagligt mål ikke er klaret'))}
  ${toggle('notify.lockin', t('Foreslå Lock in'), t('Når du plejer at have tid'))}
  ${toggle('notify.random', t('Også uden grund'), t('En gang imellem, bare for at sige noget godt'))}
</div>

${sh(t('Sådan lyder det'))}
<div class="card chat">
  <div class="bubble"><span class="label">${hm('0000-00-00T' + n.morning)}</span><p>${t('Godmorgen {name}. Jeg har en god fornemmelse med i dag. Hvad går vi efter?', { name })}</p></div>
  <div class="bubble"><span class="label">${hm('0000-00-00T' + n.evening)}</span><p>${t('Du gjorde det, du sagde. Jeg er stolt af dig. Sov godt.')}</p></div>
</div>

${sh(t('På din iPhone'))}
${guide(t('Beskeder på iPhone'), `${t('Genveje')} › ${t('Automatisering')}`, [
  shortcutStart(),
  t('Vælg {b}, sæt den til {time} hver dag, og vælg {c}.', { b: b_(t('Tidspunkt på dagen')), time: b_(hm('0000-00-00T' + n.morning)), c: b_(t('Kør med det samme')) }),
  t('Tilføj handlingen {b}, og sæt denne tekst ind:', { b: b_(t('Vis notifikation')) }) + copyBox(t('Godmorgen {name}. Jeg har en god fornemmelse med i dag. Hvad går vi efter?', { name: st().user.name })),
  t('Gør det samme kl. {time} med aftenens besked:', { time: b_(hm('0000-00-00T' + n.evening)) }) + copyBox(t('Du gjorde det, du sagde. Jeg er stolt af dig. Sov godt.')),
])}
</div>`;
}

// ── Sprog ─────────────────────────────────────────────────
function sprog() {
  const cur = getLang();
  return `${back(t('Sprog'))}
<h1 class="title">${t('Sp<span class="dim">rog</span>')}</h1>
<p class="sub">${t('Vælg det sprog, appen taler.')}</p>
<div class="card list lk-list">${LANGS.map(([k, n]) => `<button class="pick${k === cur ? ' on' : ''}" data-act="slang" data-v="${k}" lang="${k}" aria-pressed="${k === cur}"><span class="dot"></span><span class="task-main"><span class="task-title">${n}</span></span></button>`).join('')}</div>
<p class="lk-note">${t('Det, du selv har skrevet, bliver ikke oversat.')}</p>`;
}

const PAGES = { profil, skaermtid, blokering, layout, beskeder, sprog };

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
      if (!confirm(t('Erstat alt i appen med sikkerhedskopien?'))) return;
      await importData(text);
      hooks.toast(t('Sikkerhedskopien er hentet'));
      hooks.refresh();
    } catch (err) {
      alert(err.message || t('Filen kunne ikke læses.'));
    } finally { file.value = ''; }
  });
}

function shake(el) {
  el?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
}

function blockOff() {
  setSetting('block', { ...setting('block'), adult: false, since: null, offAt: null, code: '', note: '' });
  bstep = null;
  hooks.toast(t('18+ blokeringen er slået fra'));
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
  slang(el) { hooks.setLang(el.dataset.v); },
  async scopy(el) {
    try { await navigator.clipboard.writeText(el.dataset.text); hooks.toast(t('Kopieret')); }
    catch { getSelection()?.selectAllChildren(el.previousElementSibling); }
  },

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
    hooks.toast(t('18+ blokeringen er slået til'));
    hooks.refresh();
  },
  bcodedone() { showCode = false; hooks.refresh(); },
  bask() { bstep = 'off'; hooks.refresh(); },
  bkeep() { bstep = null; setSetting('block.offAt', null); hooks.toast(t('Godt valg. Den bliver.')); hooks.refresh(); },
  boff() { blockOff(); },
  boffsentence() {
    const i = document.querySelector('[data-b="confirm"]');
    if (i?.value.trim().toLowerCase().replace(/[.!]$/, '') !== t('Jeg vælger selv at slå den fra').toLowerCase().replace(/[.!]$/, '')) { shake(i); i?.focus(); return; }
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
      try { await navigator.share({ files: [file], title: t('Sikkerhedskopi') }); hooks.toast(t('Sikkerhedskopien er klar')); }
      catch (err) { if (err?.name !== 'AbortError') hooks.toast(t('Kunne ikke dele filen')); }
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    hooks.toast(t('Sikkerhedskopien er gemt'));
  },
  simport() { document.querySelector('[data-s="file"]')?.click(); },
  sreset() {
    if (!confirm(t('Nulstil til eksempeldata? Alt, du har skrevet, bliver erstattet.'))) return;
    reset();
    location.hash = '#/';
  },
};
