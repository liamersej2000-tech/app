// Små hjælpere: datoer, tal, tekst og ikoner. Datoer og tal følger det valgte sprog.
import { t, locale, getLang } from './i18n.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export const pad = n => String(n).padStart(2, '0');
export const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const today = () => { const x = new Date(); x.setHours(0, 0, 0, 0); return x; };
export const diffDays = (a, b) => Math.round((b - a) / 864e5);
export const localISO = d => `${key(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

// Navne på ugedage og måneder fra browseren, på det valgte sprog (0 = søndag)
const fmt = o => new Intl.DateTimeFormat(locale(), o);
const SUN = new Date(2026, 0, 4); // en søndag
const wdDate = i => addDays(SUN, i);
export const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const wdName = i => fmt({ weekday: 'long' }).format(wdDate(i));
export const wdShort = i => cap(fmt({ weekday: 'short' }).format(wdDate(i)).replace(/\.$/, ''));
export const wdLetter = i => fmt({ weekday: 'narrow' }).format(wdDate(i)).toUpperCase();
export const monthName = m => fmt({ month: 'long' }).format(new Date(2026, m, 1));
export const dayName = d => fmt({ weekday: 'long' }).format(d);
export const longDate = d => fmt({ day: 'numeric', month: 'long' }).format(d);
export const shortDate = d => fmt({ day: 'numeric', month: 'short' }).format(d);
export const fullDate = d => fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(d);
export const hm = ts => (getLang() === 'da' ? ts.slice(11, 16).replace(':', '.') : ts.slice(11, 16));

export function relDay(d) {
  const n = diffDays(d, today());
  if (n === 0) return t('i dag');
  if (n === 1) return t('i går');
  return `${dayName(d)} ${longDate(d)}`;
}

export function greeting(h = new Date().getHours()) {
  if (h < 5) return t('God nat');
  if (h < 10) return t('God morgen');
  if (h < 12) return t('God formiddag');
  if (h < 18) return t('God eftermiddag');
  return t('God aften');
}

export const pct = v => Math.round((v || 0) * 100);
export const fmtMins = n => (n < 60 ? t('{n} min', { n }) : n % 60 ? t('{h} t {m} min', { h: Math.floor(n / 60), m: n % 60 }) : t('{h} t', { h: n / 60 }));
export const dec1 = v => (v == null ? '—' : v.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

export const uid = p => p + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6);

export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ICONS = {
  home: '<path d="M4 10.6 12 4l8 6.6V20h-5.4v-5.6H9.4V20H4z"/>',
  daily: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="m8.6 12.2 2.4 2.4 4.6-4.9"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.2"/><circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/>',
  book: '<path d="M6.2 4H18v14H7a2 2 0 0 0-2 2V5.2A1.2 1.2 0 0 1 6.2 4z"/><path d="M5 20a2 2 0 0 1 2-2h11v2H7"/><path d="M9 8h5.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  gear: '<circle cx="12" cy="12" r="2.9"/><path d="M12 3.5v2.3M12 18.2v2.3M3.5 12h2.3M18.2 12h2.3M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/><circle cx="12" cy="12" r="6.2"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 19.5h14"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.4-2h5.6l1.4 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.4"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  shield: '<path d="M12 3.8 5.5 6.3v5.2c0 4.2 2.8 7.4 6.5 8.7 3.7-1.3 6.5-4.5 6.5-8.7V6.3z"/><path d="m9.3 12 2 2 3.6-3.8"/>',
  bell: '<path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.5H5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  layout: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16M10.5 10v10"/>',
  up: '<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>',
  down: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  friends: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="10" r="2.4"/><path d="M15.6 14.4a4.6 4.6 0 0 1 5.4 4.6"/>',
  chart: '<path d="M4 19.5h16"/><path d="m5 15.5 4.2-5 3.6 3 6.2-7.5"/>',
  spark: '<path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.4 2.4M15.1 15.1l2.4 2.4M6.5 17.5l2.4-2.4M15.1 8.9l2.4-2.4"/>',
  pen: '<path d="M5 19l1-4L16 5l3 3L9 18z"/><path d="M14 7l3 3"/>',
  trash: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  reset: '<path d="M5 12a7 7 0 1 0 2.1-5"/><path d="M5 4.5V8h3.5"/>',
  phone: '<rect x="7" y="3.5" width="10" height="17" rx="2.5"/><path d="M11 17.3h2"/>',
  globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.3 2.2 3.4 4.9 3.4 8s-1.1 5.8-3.4 8c-2.3-2.2-3.4-4.9-3.4-8S9.7 6.2 12 4z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
export const CHK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 12.5 3.6 3.6 7.4-7.6"/></svg>';
