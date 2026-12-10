// Mine principper: skriv dine egne. Du sætter flueben ved dem i hver refleksion.
import { esc, icon } from '../util.js';
import { hooks, principles, addPrinciple, setPrinciple, removePrinciple, principleKept } from '../store.js';
import { phead, sh } from '../comp.js';
import { t } from '../i18n.js';

const MAX = 8;

export function render() {
  const list = principles();
  const row = p => {
    const s = principleKept(p.k, 30);
    return `<div class="prow">
      <span class="pr-main">
        <textarea class="pr-text" data-k="${p.k}" rows="1" maxlength="80" aria-label="${t('Princip')}" enterkeyhint="done">${esc(t(p.label))}</textarea>
        <span class="task-meta">${s.of ? t('Holdt {a} af {b} gange · 1 måned', { a: s.kept, b: s.of }) : t('Ikke brugt endnu')}</span>
      </span>
      <button class="iconbtn sm" data-act="prdel" data-k="${p.k}" aria-label="${t('Slet princip')}">${icon('trash')}</button>
    </div>`;
  };
  return `
${phead(t('Principper'), '#/journal')}
<h1 class="title">${t('Mine <span class="dim">principper</span>')}</h1>
<p class="sub">${t('Det, du vil leve efter.')}</p>
<p class="s-lead pr-lead">${t('Du sætter flueben ved dem i hver refleksion. Tryk på et princip for at rette det.')}</p>

${sh(t('Dine principper'))}
<div class="card list">
  ${list.map(row).join('') || `<p class="empty">${t('Ingen principper endnu. Skriv det første.')}</p>`}
  ${list.length < MAX ? `<form class="add inset" data-form="add-principle" autocomplete="off">
    <input name="t" placeholder="${t('Nyt princip …')}" enterkeyhint="done" maxlength="80">
    <button type="submit" aria-label="${t('Tilføj princip')}">${icon('plus')}</button>
  </form>` : `<p class="empty">${t('Højst {n}. Færre er stærkere.', { n: MAX })}</p>`}
</div>
<p class="lk-note">${t('Retter eller sletter du et princip, ændres gamle refleksioner ikke.')}</p>`;
}

export function bind(root) {
  root.querySelectorAll('.pr-text').forEach(el => {
    el.addEventListener('input', () => { const v = el.value.replace(/\n/g, ' ').trim(); if (v) setPrinciple(el.dataset.k, v); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  });
  const f = root.querySelector('form[data-form="add-principle"]');
  f?.addEventListener('submit', e => {
    e.preventDefault();
    e.stopPropagation();
    const t = f.elements.t.value.trim();
    if (!t) return;
    addPrinciple(t);
    hooks.refresh();
    root.querySelector('form[data-form="add-principle"] input')?.focus();
  });
}

export const acts = {
  prdel(el) {
    const p = principles().find(x => x.k === el.dataset.k);
    if (!p || !confirm(t('Slet "{x}"? Gamle refleksioner beholder det.', { x: t(p.label) }))) return;
    removePrinciple(p.k);
    hooks.refresh();
  },
};
