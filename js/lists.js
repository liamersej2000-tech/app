// Faste lister: humør, principper, mærker til tanker og områder for mål.

export const MOODS = ['Tung', 'Urolig', 'Okay', 'God', 'Stærk'];

// Dine principper – sættes som flueben i hver refleksion
export const PRINCIPLES = [
  ['promise', 'Holdt det, jeg lovede mig selv'],
  ['hard', 'Tog det svære først'],
  ['present', 'Var til stede'],
  ['body', 'Passede på kroppen'],
];

export const TAGS = ['Idé', 'Læring', 'Taknemmelig', 'Bekymring', 'Mål'];

// Apps, som skærmtid og blokering kan holde øje med
export const APPS = [
  ['tiktok', 'TikTok'], ['instagram', 'Instagram'], ['youtube', 'YouTube'], ['snapchat', 'Snapchat'],
  ['x', 'X'], ['reddit', 'Reddit'], ['facebook', 'Facebook'], ['spil', 'Spil'],
];

// Sværhedsgrad for at slå 18+ blokeringen fra igen
export const BLOCK_LEVELS = [
  ['let', 'Let', 'Du kan slå den fra med det samme'],
  ['mellem', 'Mellem', 'Du skal skrive en sætning for at slå den fra'],
  ['svaer', 'Svær', 'Du skal vente 24 timer, før den går fra'],
  ['hardcore', 'Hardcore', 'En person, du stoler på, har koden'],
];

export const AREAS =['Krop', 'Sind', 'Læring', 'Økonomi', 'Relationer', 'Arbejde', 'Andet'];

// Andel holdt i én refleksion, regnet på de principper, der var med, da den blev skrevet
export const principlesShare = e => {
  const v = Object.values(e.principles || {});
  return v.length ? v.filter(x => x !== false).length / v.length : null;
};
