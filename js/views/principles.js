// Mine principper: skriv dine egne. Du sætter flueben ved dem i hver refleksion.
import { esc, icon } from '../util.js';
import { hooks, principles, addPrinciple, setPrinciple, removePrinciple, principleKept } from '../store.js';
import { phead, sh } from '../comp.js';

const MAX = 8;

export function render() {
  const list = principles();
  const row = p => {
    const s = principleKept(p.k, 30);
    return `<div class="prow">
      <span class="pr-main">
        <textarea class="pr-text" data-k="${p.k}" rows="1" maxlength="80" aria-label="Princip" enterkeyhint="done">${esc(p.label)}</textarea>
        <span class="task-meta">${s.of ? `Holdt ${s.kept} af ${s.of} gange · 1 måned` : 'Ikke brugt endnu'}</span>
      </span>
      <button class="iconbtn sm" data-act="prdel" data-k="${p.k}" aria-label="Slet princip">${icon('trash')}</button>
    </div>`;
  };
  return `
${phead('Principper', '#/journal')}
<h1 class="title">Mine <span class="dim">principper</span></h1>
<p class="sub">Det, du vil leve efter.</p>
<p class="s-lead pr-lead">Du sætter flueben ved dem i hver refleksion. Tryk på et princip for at rette det.</p>

${sh('Dine principper')}
<div class="card list">
  ${list.map(row).join('') || '<p class="empty">Ingen principper endnu. Skriv det første.</p>'}
  ${list.length < MAX ? `<form class="add inset" data-form="add-principle" autocomplete="off">
    <input name="t" placeholder="Nyt princip …" enterkeyhint="done" maxlength="80">
    <button type="submit" aria-label="Tilføj princip">${icon('plus')}</button>
  </form>` : `<p class="empty">Højst ${MAX}. Færre er stærkere.</p>`}
</div>
<p class="lk-note">Retter eller sletter du et princip, ændres gamle refleksioner ikke.</p>`;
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
    if (!p || !confirm(`Slet "${p.label}"? Gamle refleksioner beholder det.`)) return;
    removePrinciple(p.k);
    hooks.refresh();
  },
};
