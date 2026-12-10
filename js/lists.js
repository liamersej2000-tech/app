// Faste lister: humør, principper, mærker til tanker og områder for mål.
// Teksterne gemmes på dansk (som nøgler) og oversættes med t(), når de vises.
import { N_ } from './i18n.js';

export const MOODS = [N_('Tung'), N_('Urolig'), N_('Okay'), N_('God'), N_('Stærk')];

// Dine principper – sættes som flueben i hver refleksion
export const PRINCIPLES = [
  ['promise', N_('Holdt det, jeg lovede mig selv')],
  ['hard', N_('Tog det svære først')],
  ['present', N_('Var til stede')],
  ['body', N_('Passede på kroppen')],
];

export const TAGS = [N_('Idé'), N_('Læring'), N_('Taknemmelig'), N_('Bekymring'), N_('Mål')];

// Apps, som skærmtid og blokering kan holde øje med
export const APPS = [
  ['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['snapchat', 'Snapchat'],
  ['x', 'X'], ['reddit', 'Reddit'], ['facebook', 'Facebook'], ['spil', N_('Spil')],
];

// Sværhedsgrad for at slå 18+ blokeringen fra igen
export const BLOCK_LEVELS = [
  ['let', N_('Let'), N_('Du kan slå den fra med det samme')],
  ['mellem', N_('Mellem'), N_('Du skal skrive en sætning for at slå den fra')],
  ['svaer', N_('Svær'), N_('Du skal vente 24 timer, før den går fra')],
  ['hardcore', N_('Hardcore'), N_('En person, du stoler på, har koden')],
];

export const AREAS = [N_('Krop'), N_('Sind'), N_('Læring'), N_('Økonomi'), N_('Relationer'), N_('Arbejde'), N_('Andet')];

// Andel holdt i én refleksion, regnet på de principper, der var med, da den blev skrevet
export const principlesShare = e => {
  const v = Object.values(e.principles || {});
  return v.length ? v.filter(x => x !== false).length / v.length : null;
};
