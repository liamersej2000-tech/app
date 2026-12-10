// Kort velkomst hver gang appen åbnes. Går selv videre efter 2 sek. eller ved tryk.
import { esc, today, dayName, longDate, cap, greeting } from '../util.js';
import { st, daysSinceStart } from '../store.js';
import { spiral, petals } from '../comp.js';
import { t } from '../i18n.js';

export const cls = 'is-welcome';
let timer = 0;

export function render() {
  const T = today();
  const [a, ...b] = greeting().split(' ');
  return `<div class="welcome" data-act="enter" role="button" aria-label="${t('Fortsæt til forsiden')}">
    ${petals(12, 1)}
    ${spiral(560, 'w-spiral')}
    <div class="w-in">
      <span class="label gold">${t('Dag {n}', { n: daysSinceStart() })}</span>
      <h1 class="w-title">${a} <span class="dim">${b.join(' ')}</span></h1>
      <i class="w-line"></i>
      <p class="sub">${esc(st().user.name)}</p>
    </div>
    <span class="w-foot label">${cap(dayName(T))} · ${longDate(T)}</span>
  </div>`;
}

export function bind() {
  clearTimeout(timer);
  timer = setTimeout(leave, 2000);
}

function leave() {
  clearTimeout(timer);
  const w = document.querySelector('.welcome');
  if (!w || w.classList.contains('out')) return;
  w.classList.add('out');
  setTimeout(() => { if (location.hash === '#/velkomst') location.replace('#/'); }, 380);
}

export const acts = { enter: leave };
