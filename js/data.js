// Opdigtede data i den rigtige form: én person, der har brugt appen i 47 dage.
// Alt regnes ud fra dagens dato, så det altid ser "levende" ud. Appen er for alle – ikke for en bestemt type.
import { key, addDays, today, rng, pad } from './util.js';
import { PRINCIPLES } from './lists.js';
import { t } from './i18n.js';

const WK = [1, 2, 3, 4, 5];
const ALL = [0, 1, 2, 3, 4, 5, 6];

export function seed() {
  const R = rng(4711);
  const T = today();
  const N = 46;
  const sk = key(addDays(T, -N));
  const at = (ago, t) => `${key(addDays(T, -ago))}T${t}`;

  // ── Daglige mål ─────────────────────────────────────────
  // [id, titel, beskrivelse, dage, hvor let det er, dage i træk lige nu]
  const defs = [
    ['d1', t('Planlæg dagen'), t('De tre vigtigste ting skrevet ned, før jeg åbner noget som helst.'), WK, 0.12, 14],
    ['d2', t('Ingen telefon den første time'), t('Telefonen sover i stuen.'), ALL, 0.02, 5],
    ['d3', t('Skriv i journalen'), t('Fem minutter. Også på de dårlige dage.'), ALL, 0.06, 9],
    ['d4', t('Træning 45 min'), t('Løb eller styrke.'), ALL, -0.06, 4],
    ['d5', t('Læs 20 sider'), '', ALL, 0.1, 21],
    ['d6', t('I seng før 23.30'), t('Skærmen slukket kl. 23.'), ALL, -0.14, 2],
  ];
  const daily = defs.map(([id, title, note, days]) => ({ id, title, note, days: [...days], created: sk, archived: false, ...(id === 'd3' ? { journal: true } : {}) }));

  // En tung dag 8 dage tilbage, seneste hverdag og seneste søndag
  const bad = 8;
  let last = 1; while (!WK.includes(addDays(T, -last).getDay())) last++;
  let sun = 1; while (addDays(T, -sun).getDay() !== 0) sun++;

  const checks = {};
  for (let i = N; i >= 1; i--) {
    const d = addDays(T, -i);
    const t = 1 - i / N; // stiger mod i dag → grafen viser fremgang
    const done = [];
    for (const [id, , , days, ease, run] of defs) {
      if (!days.includes(d.getDay())) continue;
      if (i <= run || R() < 0.38 + 0.44 * t + ease) done.push(id);
    }
    if (i === bad) for (const id of ['d1', 'd2', 'd4']) { const j = done.indexOf(id); if (j >= 0) done.splice(j, 1); }
    checks[key(d)] = done;
  }
  checks[key(T)] = ['d1', 'd5'].filter(id => daily.find(g => g.id === id).days.includes(T.getDay()));

  // ── Fremtidige mål ──────────────────────────────────────
  const ms = (fid, list) => list.map(([text, ago], i) => ({
    id: `${fid}m${i + 1}`, text, done: ago != null, at: ago != null ? key(addDays(T, -ago)) : null,
  }));
  const future = [
    {
      id: 'f1', title: t('Lære spansk på samtaleniveau'), area: 'Læring',
      why: t('Kunne tale med folk på rejsen til sommer – ikke bare bestille mad.'),
      deadline: key(addDays(T, 170)), created: sk, archived: false,
      milestones: ms('f1', [[t('30 dage i træk med øvelser'), 20], [t('Præsentere mig selv uden at gå i stå'), 6], [t('Første rigtige samtale')], [t('Se en film uden undertekster')]]),
    },
    {
      id: 'f2', title: t('Løbe en halvmaraton'), area: 'Krop',
      why: t('Bevise over for mig selv, at jeg kan holde fast i noget i mange måneder.'),
      deadline: key(addDays(T, 158)), created: sk, archived: false,
      milestones: ms('f2', [[t('5 km uden pause'), 40], [t('10 km under 60 min'), 9], [t('15 km langtur')], [t('Tilmelde et løb')], [t('21,1 km')]]),
    },
    {
      id: 'f3', title: t('Spare 50.000 kr. op'), area: 'Økonomi',
      why: t('Ro i maven. En buffer, så ét uheld ikke vælter det hele.'),
      deadline: key(addDays(T, 205)), created: sk, archived: false,
      milestones: ms('f3', [[t('10.000 kr.'), 31], [t('20.000 kr.'), 2], [t('30.000 kr.')], [t('40.000 kr.')], [t('50.000 kr.')]]),
    },
    {
      id: 'f4', title: t('Læse 12 bøger i år'), area: 'Sind', why: '',
      deadline: key(new Date(T.getFullYear(), 11, 31)), created: sk, archived: false,
      milestones: ms('f4', [[t('3 bøger'), 44], [t('6 bøger'), 25], [t('9 bøger'), 4], [t('12 bøger')]]),
    },
  ];

  // Daglige opgaver koblet til de fremtidige mål (spansk og opsparing har ingen endnu, så man kan se, hvordan man tilføjer en)
  for (const [fid, did] of [['f2', 'd4'], ['f4', 'd5']]) { future.find(f => f.id === fid).task = did; daily.find(g => g.id === did).for = fid; }

  // ── Noter skrevet til målene ────────────────────────────
  const notes = [
    { goal: 'f1', ago: 6, t: '19:40', text: t('Præsenterede mig selv i to minutter uden at gå i stå. Udtalen er stadig træls, men jeg blev ved.') },
    { goal: 'f1', ago: 20, t: '21:05', text: t('30 dage i træk. Ti minutter hver morgen til kaffen er nok.') },
    { goal: 'f2', ago: 9, t: '07:48', text: t('10 km på 57.40. Benene var tunge de sidste 2 km, men pulsen var rolig.') },
    { goal: 'f3', ago: 2, t: '20:30', text: t('Ramte 20.000. Automatisk overførsel på lønningsdagen virker – jeg ser aldrig pengene.') },
    { goal: 'd2', ago: bad, t: '22:10', text: t('Brød den. Tjekkede mails i sengen og var stresset, før jeg overhovedet stod op. Telefonen skal ud af soveværelset.') },
    { goal: 'd1', ago: last, t: '08:05', text: t('Tre ting på listen. Alle tre klaret før frokost. Det virker, når listen er kort.') },
    { goal: 'd5', ago: 4, t: '23:05', text: t('Færdig med bog nr. 9.') },
  ].map((n, i) => ({ id: 'n' + (i + 1), goal: n.goal, ts: at(n.ago, n.t), text: n.text }));

  // ── Journal ─────────────────────────────────────────────
  const all = (over = {}) => ({ ...Object.fromEntries(PRINCIPLES.map(([k]) => [k, true])), ...over });
  const BANK = [
    [t('En rolig dag'), t('Ingen store ting, men jeg fik gjort det, jeg sagde, jeg ville.'), t('Tog det svære først.'), t('Mindre telefon om aftenen.'), t('Kaffe med mor.'), 4, all()],
    [t('Løbetur i regnen'), t('Ville ikke, gjorde det alligevel. 8 km, og humøret vendte efter den første kilometer.'), t('Jeg kom ud af døren.'), t('Strække ud bagefter.'), t('Et varmt bad.'), 4, all()],
    [t('Sagde nej'), t('Sagde nej til noget, jeg ikke havde tid til. Føltes forkert i fem minutter og rigtigt resten af dagen.'), t('Ærlighed.'), t('Sige det tidligere næste gang.'), t('Folk, der forstår et nej.'), 4, all()],
    [t('Spredt'), t('Mange små ting, ingen af de vigtige. Hoppede mellem faner hele eftermiddagen.'), t('Skrev i journalen alligevel.'), t('Vælge én ting om morgenen og starte med den.'), t('At i morgen er en ny dag.'), 3, all({ hard: false, present: false })],
    [t('Den lange samtale'), t('Ringede til en gammel ven. To timer forsvandt, og jeg fik det bedre end i ugevis.'), t('At jeg ringede i stedet for at skrive.'), t('Gøre det oftere.'), t('Venner, der tager telefonen.'), 5, all()],
    [t('Stille fremskridt'), t('Ikke spændende. Planen, træningen, siderne. Bare gjort.'), t('Rutinen holdt.'), t('Mere vand.'), t('Søvn.'), 4, all()],
  ];
  const SPECIAL = {
    [bad]: [t('Tung morgen'), t('Snoozede tre gange og tjekkede mails i sengen. Startede dagen bagud, og det smittede af på resten.'), t('Jeg skrev det ned i stedet for at lade som ingenting.'), t('Telefonen ud af soveværelset. I aften.'), t('At det blev bedre hen ad aftenen.'), 1, all({ promise: false, hard: false, body: false })],
    [sun]: [t('Ugen der gik'), t('Fem ud af syv dage med næsten alle mål. Træning tre gange. Bog nr. 9 færdig.'), t('Morgenerne. De første timer er mine nu.'), t('Søvn. Tre aftener efter midnat.'), t('En weekend med venner.'), 4, all()],
    [last]: [t('Fokus hele formiddagen'), t('Ingen telefon den første time. Fik mere lavet før kl. 12 end hele sidste mandag.'), t('Planen fra aftenen før.'), t('Pauser – jeg glemte at spise frokost.'), t('En stille morgen.'), 5, all()],
  };
  const journal = [];
  let jn = 0, b = 0;
  for (let i = 13; i >= 1; i--) {
    const k = key(addDays(T, -i));
    const special = SPECIAL[i];
    if (!special && !(checks[k] || []).includes('d3')) continue;
    if (!checks[k].includes('d3')) checks[k].push('d3'); // skrev du, så er målet klaret
    const [title, text, good, better, grateful, mood, principles] = special || BANK[b++ % BANK.length];
    const h = 21 + Math.floor(R() * 2), m = Math.floor(R() * 60);
    journal.push({ id: 'j' + ++jn, kind: 'dag', ts: `${k}T${pad(h)}:${pad(m)}`, title, text, good, better, grateful, mood, principles });
  }
  const thoughts = [
    [1, '12:40', 'Læring', t('Jeg er bedst, når jeg har bestemt mig aftenen før. Om morgenen forhandler jeg bare med mig selv.')],
    [3, '16:15', 'Taknemmelig', t('At kroppen kan løbe 10 km nu. For to måneder siden var 5 km hårdt.')],
    [5, '10:02', 'Idé', t('Fast søndagsrutine: rydde op, planlægge ugen, lang gåtur uden telefon.')],
    [9, '18:30', 'Bekymring', t('Bruger for mange penge på takeaway. Måske et nyt dagligt mål?')],
    [12, '14:20', 'Mål', t('Næste store mål efter halvmaraton: en tur i bjergene.')],
  ];
  for (const [ago, t, tag, text] of thoughts) journal.push({ id: 'j' + ++jn, kind: 'tanke', ts: at(ago, t), tag, text });

  // ── Lock in ─────────────────────────────────────────────
  // Brugt nogle gange, ikke hver dag. Det er valgfrit.
  // [dage siden, tid, mål, delmål, titel, planlagt, faktisk]
  const focus = [
    [6, '18:45', 'f1', 'f1m2', t('Præsentere mig selv uden at gå i stå'), 25, 25],
    [4, '09:30', null, null, t('Rydde op i mails'), 15, 11],
    [2, '20:05', 'd5', null, t('Læs 20 sider'), 25, 25],
    [1, '19:10', 'f1', 'f1m3', t('Første rigtige samtale'), 45, 45],
  ].map(([ago, t, goal, ms, title, planned, mins], i) => ({ id: 'l' + (i + 1), ts: at(ago, t), goal, ms, title, planned, mins, full: mins >= planned }));

  const principles = PRINCIPLES.map(([k, label]) => ({ k, label, archived: false }));

  return { v: 2, demo: true, user: { name: 'Liam', start: sk }, daily, checks, future, notes, journal, focus, lock: null, principles };
}
