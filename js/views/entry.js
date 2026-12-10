// Skriv eller ret en indførsel: en refleksion over dagen eller en hurtig tanke.
import { esc, icon, localISO, uid } from '../util.js';
import { ui, hooks, findEntry, saveEntry, deleteEntry, principles, principleLabel } from '../store.js';
import { phead, checkRow } from '../comp.js';
import { MOODS, TAGS } from '../lists.js';
import { addPhoto, delPhotos, printHTML, openViewer, MAX_PHOTOS } from '../photos.js';
import { t, locale } from '../i18n.js';

export const cls = 'is-editor';
let draft = null;
let isNew = true;

const blankDag = () => ({
  kind: 'dag', ts: localISO(new Date()), title: '', text: '', good: '', better: '', grateful: '', mood: 3,
  principles: Object.fromEntries(principles().map(p => [p.k, true])),
});

// Ny refleksion: dine principper nu. Gammel: dem, der var med, da den blev skrevet.
const prinList = () => (isNew ? principles().map(p => [p.k, t(p.label)]) : Object.keys(draft.principles || {}).map(k => [k, principleLabel(k)]));
const blankTanke = () => ({ kind: 'tanke', ts: localISO(new Date()), text: '', tag: '' });

let developing = 0;  // billeder, der er ved at blive gjort klar
let added = [];      // billeder lagt til på denne side, men ikke gemt endnu

// Billeder: små fremkaldte prints på papir. Tryk for at se stort
function photosField() {
  const ps = draft.photos || [];
  const left = MAX_PHOTOS - ps.length - developing;
  const prints = ps.map((p, i) => printHTML(p, i, `<button class="print-open" data-act="ephview" data-i="${i}" aria-label="${t('Se billede {n}', { n: i + 1 })}"></button><button class="print-x" data-act="ephdel" data-i="${i}" aria-label="${t('Fjern billede {n}', { n: i + 1 })}">${icon('close')}</button>`)).join('');
  const dev = Array.from({ length: developing }, (_, j) => `<figure class="print dev" style="--r:${j % 2 ? 1.2 : -1}deg"><span class="label">${t('Fremkalder')}</span></figure>`).join('');
  const add = left > 0 ? `<label class="print add"><input type="file" accept="image/*" multiple data-photo-input hidden>${icon('camera')}<span class="label">${ps.length ? t('Flere') : t('Tilføj billede')}</span></label>` : '';
  return field(t('Billeder') + (ps.length ? ' · ' + t('{a} af {b}', { a: ps.length, b: MAX_PHOTOS }) : ''), `<div class="prints${ps.length || developing ? '' : ' empty-p'}">${prints}${dev}${add}</div>`);
}

const field = (label, inner) => `<div class="field"><span class="label">${label}</span>${inner}</div>`;
const input = (f, ph) => `<input data-f="${f}" value="${esc(draft[f])}" placeholder="${ph}" autocomplete="off" maxlength="90">`;
const area = (f, ph, rows = 3) => `<textarea data-f="${f}" rows="${rows}" placeholder="${ph}">${esc(draft[f])}</textarea>`;

function dagForm() {
  const m = +draft.mood || 3;
  return `
${field(t('Overskrift'), input('title', t('Fx. En rolig dag')))}
${field(t('Hvordan var dagen?'), area('text', t('Skriv frit …'), 4))}
${photosField()}
${field(t('Humør'), `<div class="moods">${MOODS.map((l, i) => `<button class="${i + 1 === m ? 'on' : ''}" data-act="eset" data-k="mood" data-v="${i + 1}" data-num="1"><i></i><span>${t(l)}</span></button>`).join('')}</div>`)}
${prinList().length ? field(t('Mine principper i dag'), `<div class="card list">${prinList().map(([k, l]) => checkRow({ done: draft.principles?.[k] !== false, just: ui.just === 'p-' + k, act: 'eprin', data: { k }, title: l, cls: 'nostrike' })).join('')}</div>`) : ''}
${field(t('Hvad gik godt?'), area('good', t('Én ting er nok'), 2))}
${field(t('Hvad gør jeg bedre i morgen?'), area('better', t('Konkret og lille'), 2))}
${field(t('Taknemmelig for'), area('grateful', t('Noget eller nogen'), 2))}`;
}

function tankeForm() {
  return `
${field(t('Hvad tænker du på?'), area('text', t('Skriv det ned, før det forsvinder …'), 6))}
${photosField()}
${field(t('Mærke'), `<div class="chips">${TAGS.map(g => `<button class="chip${draft.tag === g ? ' on' : ''}" data-act="eset" data-k="tag" data-v="${esc(g)}">${esc(t(g))}</button>`).join('')}</div>`)}`;
}

export function render({ m, q, enter }) {
  const id = m[1];
  if (enter || !draft) {
    isNew = id === 'ny';
    developing = 0;
    added = [];
    if (isNew) {
      draft = q.get('type') === 'tanke' ? blankTanke() : blankDag();
      // Fra kalenderen: en refleksion til en tidligere dag (sat til om aftenen den dag)
      const dato = q.get('dato');
      if (dato && /^\d{4}-\d{2}-\d{2}$/.test(dato) && dato < draft.ts.slice(0, 10)) draft.ts = `${dato}T21:00`;
    }
    else {
      const e = findEntry(id);
      if (!e) { draft = null; return `${phead(t('Journal'), '#/journal')}<p class="empty">${t('Indførslen findes ikke længere.')}</p>`; }
      draft = structuredClone(e);
    }
  }
  const dag = draft.kind === 'dag';
  const heading = dag ? (isNew ? t('Dagens <span class="dim">side</span>') : t('Din <span class="dim">side</span>')) : t('En <span class="dim">tanke</span>');

  return `
${phead(isNew ? t('Ny indførsel') : t('Indførsel'), '#/journal', isNew ? '<span></span>' : `<button class="iconbtn" data-act="edel" aria-label="${t('Slet')}">${icon('trash')}</button>`)}
${isNew ? `<div class="seg2">${[['dag', t('Refleksion')], ['tanke', t('Tanke')]].map(([v, l]) => `<button class="${draft.kind === v ? 'on' : ''}" data-act="etype" data-v="${v}">${l}</button>`).join('')}</div>` : ''}
<h1 class="title sm">${heading}</h1>
${field(t('Tidspunkt'), `<input type="datetime-local" data-f="ts" value="${esc(draft.ts)}">`)}
${dag ? dagForm() : tankeForm()}
<div class="savebar"><button class="btn btn-dark btn-block" data-act="esave">${dag ? t('Gem siden') : t('Gem tanken')}</button></div>`;
}

export function bind(root) {
  root.oninput = e => {
    const f = e.target.dataset?.f;
    if (f && draft) draft[f] = e.target.value;
  };
  root.querySelector('[data-photo-input]')?.addEventListener('change', async e => {
    const d = draft;
    const room = MAX_PHOTOS - (d.photos?.length || 0) - developing;
    const files = [...(e.target.files || [])].filter(f => f.type.startsWith('image/')).slice(0, Math.max(0, room));
    if (!files.length) return;
    developing += files.length;
    hooks.refresh();
    let failed = 0;
    for (const f of files) {
      try {
        const p = await addPhoto(f);
        if (draft !== d) { delPhotos([p.id]); continue; } // du har forladt siden imens
        (d.photos ||= []).push(p);
        added.push(p.id);
      } catch { failed++; }
      developing--;
      if (draft === d) hooks.refresh();
    }
    if (failed) hooks.toast(failed === 1 ? t('Et billede kunne ikke læses') : t('{n} billeder kunne ikke læses', { n: failed }));
  });
}

const caption = () => {
  const d = new Date(draft.ts);
  return isNaN(d) ? '' : d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
};

function shake(el) {
  el?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 360, easing: 'ease-out' });
}

export const acts = {
  etype(el) {
    if (draft.kind === el.dataset.v) return;
    const { ts, photos } = draft;
    draft = el.dataset.v === 'tanke' ? blankTanke() : blankDag();
    draft.ts = ts;
    if (photos?.length) draft.photos = photos; // billederne følger med
    hooks.refresh();
  },
  ephview(el) { openViewer(draft.photos, +el.dataset.i, caption()); },
  ephdel(el) {
    const i = +el.dataset.i;
    const [p] = draft.photos.splice(i, 1);
    // Et billede, der ikke er gemt endnu, slettes med det samme. Et gemt slettes, når du gemmer siden.
    if (p && added.includes(p.id)) { delPhotos([p.id]); added = added.filter(x => x !== p.id); }
    hooks.refresh();
  },
  eset(el) {
    const k = el.dataset.k;
    const v = el.dataset.num ? +el.dataset.v : el.dataset.v;
    draft[k] = k === 'tag' && draft[k] === v ? '' : v; // mærket kan slås fra igen
    hooks.refresh();
  },
  eprin(el) {
    const k = el.dataset.k;
    draft.principles = draft.principles || {};
    draft.principles[k] = draft.principles[k] === false;
    ui.just = 'p-' + k;
    hooks.refresh();
  },
  esave() {
    const root = document.getElementById('view');
    if (developing) { hooks.toast(t('Vent et øjeblik, billederne bliver gjort klar')); return; }
    const pics = draft.photos?.length > 0; // et billede alene er nok
    const need = pics || (draft.kind === 'dag' ? (String(draft.title).trim() || String(draft.text).trim()) : String(draft.text).trim());
    if (!need) {
      const el = root.querySelector(draft.kind === 'dag' ? '[data-f="title"]' : '[data-f="text"]');
      shake(el); el?.focus();
      return;
    }
    const ticked = saveEntry({ ...draft, id: draft.id || uid('j') });
    draft = null;
    location.hash = '#/journal';
    if (ticked) hooks.toast(t('"{x}" er klaret', { x: ticked.title }));
  },
  edel() {
    if (!draft?.id || !confirm(t('Slet denne indførsel? Det kan ikke fortrydes.'))) return;
    deleteEntry(draft.id);
    draft = null;
    location.hash = '#/journal';
  },
};
