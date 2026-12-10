// Sprog. Teksterne i koden er skrevet på dansk; hvert andet sprog har en ordbog i js/i18n/ (dansk tekst → oversættelse).
// Mangler et ord på et sprog, bruges det engelske. Standard er engelsk.
// t('{n} dage i træk', { n: 4 }) → "4 days in a row"
export const LANGS = [
  ['en', 'English', 'en-GB'],
  ['da', 'Dansk', 'da-DK'],
  ['sv', 'Svenska', 'sv-SE'],
  ['nb', 'Norsk', 'nb-NO'],
  ['de', 'Deutsch', 'de-DE'],
  ['nl', 'Nederlands', 'nl-NL'],
  ['fr', 'Français', 'fr-FR'],
  ['es', 'Español', 'es-ES'],
  ['it', 'Italiano', 'it-IT'],
  ['pt', 'Português', 'pt-BR'],
];
export const DEFAULT_LANG = 'en';

let lang = DEFAULT_LANG;
let dict = {};
let fallback = {};
const cache = {};

async function dictFor(code) {
  if (code === 'da') return {};
  return (cache[code] ||= (await import(`./i18n/${code}.js`)).default);
}

export async function setLang(code) {
  const c = LANGS.some(l => l[0] === code) ? code : DEFAULT_LANG;
  try {
    fallback = c === 'da' ? {} : await dictFor('en');
    dict = await dictFor(c);
    lang = c;
  } catch {
    // Ordbogen kunne ikke hentes (fx uden net første gang): brug engelsk, hvis den er hentet
    lang = c === 'da' ? 'da' : 'en';
    dict = fallback;
  }
  document.documentElement.lang = lang;
  return lang;
}

export const getLang = () => lang;
export const locale = () => LANGS.find(l => l[0] === lang)?.[2] || 'en-GB';

export function t(s, v) {
  let r = dict[s] ?? fallback[s] ?? s;
  if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (v[k] ?? m));
  return r;
}
// Ental eller flertal: tn(n, '{n} dag', '{n} dage')
export const tn = (n, one, other, v = {}) => t(n === 1 ? one : other, { n, ...v });
// Markerer en tekst til oversættelse uden at oversætte den nu (lister, der oversættes, når de vises)
export const N_ = s => s;
