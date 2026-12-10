// Første gang: vennen siger hej og lærer dig at kende. Navn, dit hvorfor, store mål, daglige mål, hvad du glemmer.
// Åbnes fra menuen ("Start forfra som ny") eller med ?ny i adressen. Intet gemmes, før du trykker på den sidste knap.
import { esc, icon } from '../util.js';
import { hooks, startFresh, isFresh, reset } from '../store.js';
import { spiral, petals } from '../comp.js';

export const cls = 'is-start';

const SUGGEST = ['Planlæg dagen', 'Skriv i journalen', 'Træning 30 min', 'Læs 20 sider', 'Ingen telefon den første time', 'I seng til tiden', 'Gå en tur', 'Drik 2 liter vand'];
const STEPS = ['hej', 'navn', 'hvorfor', 'maal', 'opgaver', 'daglige', 'glemme', 'klar'];

let step = 0;
let d = null;

const fresh = () => ({ name: '', why: '', goals: ['', '', ''], tasks: ['', '', ''], daily: ['Planlæg dagen', 'Skriv i journalen'], own: '', forget: '' });

function dots() {
  return `<div class="st-dots" aria-hidden="true">${STEPS.slice(1, -1).map((_, i) => `<i class="${i + 1 <= step ? 'on' : ''}"></i>`).join('')}</div>`;
}

function frame(inner, { next = 'Videre', skip = false, back = true } = {}) {
  return `<div class="start">
  <header class="st-top">
    ${back ? `<button class="iconbtn" data-act="stback" aria-label="Tilbage">${icon('back')}</button>` : '<span></span>'}
    ${dots()}
    ${skip ? '<button class="st-skip label" data-act="stskip">Spring over</button>' : '<span></span>'}
  </header>
  <div class="st-body">${inner}</div>
  <div class="st-foot"><button class="btn btn-dark btn-block" data-act="stnext">${next}</button></div>
</div>`;
}

const ask = (q, help) => `<h1 class="st-q">${q}</h1>${help ? `<p class="sub">${help}</p>` : ''}`;

const views = {
  hej: () => `<div class="start hello">
    ${petals(10, 2)}
    ${spiral(560, 'w-spiral')}
    <div class="w-in">
      <span class="label gold">Dag 1</span>
      <h1 class="w-title">Hej <span class="dim">du</span></h1>
      <i class="w-line"></i>
      <p class="sub">Jeg hjælper dig med at nå det, du vil.<br>Det tager to minutter at komme i gang.</p>
    </div>
    <div class="st-foot">
      <button class="btn btn-dark btn-block" data-act="stnext">Lad os starte</button>
      ${isFresh() ? '<button class="linkbtn" data-act="stdemo">Prøv først med eksempeldata</button>' : '<a class="linkbtn" href="#/">Ikke nu</a>'}
    </div>
  </div>`,

  navn: () => frame(`${ask('Hvad skal jeg kalde dig?')}
    <input class="st-input" data-f="name" value="${esc(d.name)}" placeholder="Dit navn" maxlength="30" autocomplete="given-name" enterkeyhint="next" data-autofocus>`),

  hvorfor: () => frame(`${ask('Hvem vil du være om et år?', 'Skriv det med dine egne ord. Jeg minder dig om det på de svære dage.')}
    <textarea class="st-area" data-f="why" rows="4" placeholder="Om et år er jeg …" data-autofocus>${esc(d.why)}</textarea>`, { skip: true }),

  maal: () => frame(`${ask('Dine store mål', 'Højst tre. Det, du bygger hen imod de næste måneder.')}
    <div class="st-goals">${d.goals.map((g, i) => `<label class="st-goal"><span class="num">${i + 1}</span>
      <input data-g="${i}" value="${esc(g)}" placeholder="${['Fx. Løbe en halvmaraton', 'Fx. Lære spansk', 'Valgfrit'][i]}" maxlength="90" enterkeyhint="next"${i === 0 ? ' data-autofocus' : ''}></label>`).join('')}</div>`, { skip: true }),

  // Hvert stort mål får en daglig opgave. Målets procent er, hvor mange dage du laver den.
  opgaver: () => frame(`${ask('Hvad gør du hver dag for at nå dem?', 'Én lille opgave pr. mål. Den kommer på dine daglige mål, og målets procent er, hvor mange dage du laver den.')}
    <div class="st-tasks">${d.goals.map((g, i) => (g.trim() ? `<label class="st-task"><span class="label">${esc(g.trim())}</span>
      <input data-tk="${i}" value="${esc(d.tasks[i])}" placeholder="${['Fx. Løbe eller gå 20 min', 'Fx. 15 min spansk', 'Fx. Læs 10 sider'][i]}" maxlength="80" enterkeyhint="next"></label>` : '')).join('')}</div>`),

  daglige: () => frame(`${ask('Hvad vil du gøre hver dag?', 'Vælg et par stykker. Små ting, hver dag, flytter mest.')}
    <div class="chips st-chips">${[...new Set([...SUGGEST, ...d.daily])].map(t => `<button class="chip${d.daily.includes(t) ? ' on' : ''}" data-act="stday" data-t="${esc(t)}" aria-pressed="${d.daily.includes(t)}">${esc(t)}</button>`).join('')}</div>
    <form class="add" data-form="st-own" autocomplete="off"><input name="t" placeholder="Dit eget …" maxlength="80" enterkeyhint="done"><button type="submit" aria-label="Tilføj">${icon('plus')}</button></form>`, { skip: true }),

  glemme: () => frame(`${ask('Hvad plejer du at glemme?', 'Så ved jeg, hvad jeg skal holde øje med for dig.')}
    <textarea class="st-area" data-f="forget" rows="4" placeholder="Fx. at svare folk, at drikke vand, at ringe hjem …" data-autofocus>${esc(d.forget)}</textarea>`, { skip: true }),

  klar: () => {
    const goals = d.goals.map(s => s.trim()).filter(Boolean);
    return frame(`<span class="label gold">Klar</span>
    ${ask(`${esc(d.name.trim() || 'Du')}, dit første kapitel starter nu.`)}
    <div class="card list st-sum">
      <div class="st-row"><span class="label">Store mål</span><b>${goals.length || 'Ingen endnu'}</b></div>
      <div class="st-row"><span class="label">Daglige mål</span><b>${d.daily.length + d.goals.filter((g, i) => g.trim() && d.tasks[i].trim()).length || 'Ingen endnu'}</b></div>
      ${d.why.trim() ? `<p class="st-why">“${esc(d.why.trim())}”</p>` : ''}
    </div>
    <p class="lk-note">Alt kan ændres senere.${isFresh() ? '' : ' Det, der lå i appen før, bliver erstattet.'}</p>`, { next: 'Start dag 1' });
  },
};

let keep = false; // sand, når vi selv skifter trin (så starter vi ikke forfra)

export function render({ enter }) {
  if ((enter && !keep) || !d) { step = 0; d = fresh(); }
  keep = false;
  return views[STEPS[step]]();
}

export function bind(root) {
  root.oninput = e => {
    const t = e.target;
    if (t.dataset.f) d[t.dataset.f] = t.value;
    if (t.dataset.g != null) d.goals[+t.dataset.g] = t.value;
    if (t.dataset.tk != null) d.tasks[+t.dataset.tk] = t.value;
  };
  root.querySelectorAll('.st-input, [data-g], [data-tk]').forEach(el => el.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const all = [...root.querySelectorAll('[data-g], [data-tk]')];
    const nxt = all[all.indexOf(el) + 1];
    if (nxt) nxt.focus(); else acts.stnext();
  }));
  const own = root.querySelector('form[data-form="st-own"]');
  own?.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    const t = own.elements.t.value.trim();
    if (t && !d.daily.includes(t)) d.daily.push(t);
    keep = true;
    hooks.refresh();
    root.querySelector('form[data-form="st-own"] input')?.focus();
  });
  setTimeout(() => root.querySelector('[data-autofocus], [data-tk]')?.focus({ preventScroll: true }), 420);
}

// Uden store mål springes trinnet med daglige opgaver over (begge veje)
function go(n) {
  let s = Math.max(0, Math.min(STEPS.length - 1, n));
  if (STEPS[s] === 'opgaver' && !d.goals.some(g => g.trim())) s += n > step ? 1 : -1;
  step = s; keep = true; hooks.enter();
}

function shake(el) {
  el?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
}

export const acts = {
  stnext() {
    const s = STEPS[step];
    if (s === 'navn' && !d.name.trim()) { const el = document.querySelector('[data-f="name"]'); shake(el); el?.focus(); return; }
    if (s === 'opgaver') { // hvert mål skal have sin daglige opgave
      const miss = d.goals.findIndex((g, i) => g.trim() && !d.tasks[i].trim());
      if (miss >= 0) { const el = document.querySelector(`[data-tk="${miss}"]`); shake(el); el?.focus(); return; }
    }
    if (s === 'klar') {
      startFresh({
        name: d.name.trim(), why: d.why.trim(), forget: d.forget.trim(),
        goals: d.goals.map((t, i) => ({ title: t.trim(), task: d.tasks[i].trim() })).filter(g => g.title),
        daily: d.daily,
      });
      d = null;
      sessionStorage.setItem('velkommen', '1');
      location.hash = '#/';
      return;
    }
    go(step + 1);
  },
  stskip() {
    const s = STEPS[step];
    if (s === 'hvorfor') d.why = '';
    if (s === 'maal') { d.goals = ['', '', '']; d.tasks = ['', '', '']; }
    if (s === 'daglige') d.daily = [];
    if (s === 'glemme') d.forget = '';
    go(step + 1);
  },
  stback() { if (step === 0) location.hash = '#/'; else go(step - 1); },
  // Ny enhed, men vil se appen først: en opdigtet person med 47 dage
  stdemo() { reset(); d = null; sessionStorage.setItem('velkommen', '1'); location.hash = '#/'; },
  stday(el) {
    const t = el.dataset.t;
    d.daily = d.daily.includes(t) ? d.daily.filter(x => x !== t) : [...d.daily, t];
    el.classList.toggle('on');
    el.setAttribute('aria-pressed', d.daily.includes(t));
  },
};
