// Billeder i journalen. Gemmes i telefonens billedlager (IndexedDB), ikke sammen med teksten,
// så der er plads til mange. En indførsel gemmer kun { id, w, h } pr. billede.
// Hvert billede gemmes to gange: i fuld størrelse (højst 1600 px) og som lille udgave til lister.
import { esc, icon, uid } from './util.js';
import { t } from './i18n.js';

const DB = 'app2-photos';
const ST = 'p';
const FULL = 1600;
const THUMB = 420;
export const MAX_PHOTOS = 6;

let dbp = null;
const db = () => dbp || (dbp = new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(ST);
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
}));

function run(mode, fn) {
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(ST, mode);
    const req = fn(t.objectStore(ST));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}

// ── Gør et billede klar (mindre fil, rigtig vej op) ───────
function loadImage(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { res(img); setTimeout(() => URL.revokeObjectURL(u), 0); };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error(t('Billedet kunne ikke læses.'))); };
    img.src = u;
  });
}

function shrink(img, max, q) {
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * s));
  const h = Math.max(1, Math.round(img.naturalHeight * s));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#F5F3EF'; // gennemsigtige billeder får papirfarve bag sig
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  return new Promise(res => c.toBlob(b => res({ blob: b, w, h }), 'image/jpeg', q));
}

export async function addPhoto(file) {
  if (!file.type.startsWith('image/')) throw new Error(t('Det er ikke et billede.'));
  const img = await loadImage(file);
  const full = await shrink(img, FULL, 0.84);
  const thumb = await shrink(img, THUMB, 0.8);
  const id = uid('ph');
  await run('readwrite', s => { s.put(full.blob, id); return s.put(thumb.blob, id + ':t'); });
  return { id, w: full.w, h: full.h };
}

// ── Vis ───────────────────────────────────────────────────
const urls = new Map();
async function url(id, thumb) {
  const k = thumb ? id + ':t' : id;
  if (urls.has(k)) return urls.get(k);
  const p = run('readonly', s => s.get(k)).then(b => (b ? URL.createObjectURL(b) : thumb ? url(id, false) : ''));
  urls.set(k, p);
  return p;
}

// Finder <img data-photo="id"> på siden og sætter billedet ind, når det er hentet
export function hydrate(root = document) {
  root.querySelectorAll('img[data-photo]:not([src])').forEach(async img => {
    const u = await url(img.dataset.photo, 'thumb' in img.dataset);
    if (!u) { img.closest('.print, .jr-ph')?.classList.add('missing'); return; }
    img.onload = () => img.classList.add('in');
    img.src = u;
  });
}

// Et billede som et fremkaldt print på papir. tilt: lille hældning, så de ligger naturligt
export const tilt = i => [-1.6, 1.2, -0.6, 1.8, -1.1, 0.7][i % 6];
export const printHTML = (p, i, extra = '') =>
  `<figure class="print" style="--r:${tilt(i)}deg;--ar:${p.w}/${p.h}">${extra}<img data-photo="${esc(p.id)}" data-thumb alt="" decoding="async"></figure>`;

// ── Slet ──────────────────────────────────────────────────
export function delPhotos(ids) {
  if (!ids?.length) return Promise.resolve();
  ids.forEach(id => { for (const k of [id, id + ':t']) { const p = urls.get(k); if (p) { p.then(u => u && URL.revokeObjectURL(u)); urls.delete(k); } } });
  return run('readwrite', s => { ids.forEach(id => { s.delete(id); s.delete(id + ':t'); }); }).catch(() => {});
}

// Ved opstart: billeder, som ingen indførsel bruger længere (fx fra en side, der aldrig blev gemt)
export async function cleanup(usedIds) {
  try {
    const keys = await run('readonly', s => s.getAllKeys());
    const used = new Set(usedIds);
    const orphan = [...new Set((keys || []).map(k => String(k).replace(/:t$/, '')))].filter(id => !used.has(id));
    if (orphan.length) await delPhotos(orphan);
  } catch { /* intet billedlager: gør ingenting */ }
}

// ── Sikkerhedskopi ────────────────────────────────────────
const toData = b => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(b); });
export async function exportPhotos(ids) {
  const out = {};
  for (const id of ids) {
    const [f, t] = await Promise.all([run('readonly', s => s.get(id)), run('readonly', s => s.get(id + ':t'))]);
    if (f) out[id] = { f: await toData(f), t: t ? await toData(t) : null };
  }
  return out;
}
export async function importPhotos(map) {
  for (const [id, { f, t }] of Object.entries(map || {})) {
    const fb = await (await fetch(f)).blob();
    const tb = t ? await (await fetch(t)).blob() : null;
    await run('readwrite', s => { s.put(fb, id); return tb ? s.put(tb, id + ':t') : null; });
    urls.delete(id); urls.delete(id + ':t');
  }
}

// ── Fremviser: et billede ad gangen, stort ────────────────
let vw = null;
export function openViewer(list, start = 0, caption = '') {
  if (!list?.length) return;
  closeViewer(true);
  let i = start;
  vw = document.createElement('div');
  vw.className = 'viewer';
  vw.setAttribute('role', 'dialog');
  vw.setAttribute('aria-modal', 'true');
  vw.setAttribute('aria-label', t('Billede'));
  vw.innerHTML = `<div class="vw-scrim" data-vw="close"></div>
    <button class="iconbtn vw-close" data-vw="close" aria-label="${t('Luk')}">${icon('close')}</button>
    <figure class="vw-print"><img alt=""><figcaption><span class="label">${esc(caption)}</span><span class="label vw-n"></span></figcaption></figure>
    ${list.length > 1 ? `<button class="iconbtn vw-nav prev" data-vw="prev" aria-label="${t('Forrige')}">${icon('back')}</button><button class="iconbtn vw-nav next" data-vw="next" aria-label="${t('Næste')}">${icon('chev')}</button>` : ''}`;
  document.body.appendChild(vw);
  const img = vw.querySelector('img');
  const n = vw.querySelector('.vw-n');
  const show = async () => {
    const p = list[i];
    vw.querySelector('.vw-print').style.setProperty('--ar', `${p.w}/${p.h}`);
    img.classList.remove('in');
    n.textContent = list.length > 1 ? t('{a} af {b}', { a: i + 1, b: list.length }) : '';
    const u = await url(p.id, false);
    if (list[i] !== p) return;
    img.onload = () => img.classList.add('in');
    img.src = u;
  };
  const go = d => { i = (i + d + list.length) % list.length; show(); };
  vw.addEventListener('click', e => {
    const a = e.target.closest('[data-vw]')?.dataset.vw;
    if (a === 'close') closeViewer();
    if (a === 'prev') go(-1);
    if (a === 'next') go(1);
  });
  let x0 = null;
  vw.addEventListener('pointerdown', e => { x0 = e.clientX; });
  vw.addEventListener('pointerup', e => { if (x0 != null && list.length > 1 && Math.abs(e.clientX - x0) > 50) go(e.clientX < x0 ? 1 : -1); x0 = null; });
  vw._key = e => { if (e.key === 'Escape') closeViewer(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  document.addEventListener('keydown', vw._key);
  requestAnimationFrame(() => vw?.classList.add('open'));
  show();
  vw.querySelector('.vw-close').focus({ preventScroll: true });
}

export function closeViewer(instant) {
  if (!vw) return;
  const el = vw;
  vw = null;
  document.removeEventListener('keydown', el._key);
  el.classList.remove('open');
  if (instant) el.remove(); else setTimeout(() => el.remove(), 280);
}
