/** On small screens the options of a tool move into a bottom sheet, so the result comes first. */
const mq = matchMedia('(max-width:900px)');
document.querySelectorAll<HTMLElement>('.work').forEach((w, i) => {
  const side = w.querySelector<HTMLElement>('.side'); if (!side) return; side.id ||= `sheet-${i}`;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary sheet-btn'; b.textContent = 'Options'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', side.id);
  const x = document.createElement('div'); x.className = 'sheet-head'; x.innerHTML = '<b>Options</b><button type="button" class="btn sm sheet-close">Show result</button>'; side.prepend(x);
  const shade = document.createElement('div'); shade.className = 'sheet-shade'; shade.hidden = true; w.after(shade, b);
  const set = (on: boolean) => { side.classList.toggle('open', on); shade.hidden = !on; b.hidden = on; b.setAttribute('aria-expanded', String(on)); document.documentElement.classList.toggle('sheet-on', on); side.inert = mq.matches && !on; if (on) { side.setAttribute('role', 'dialog'); side.setAttribute('aria-label', 'Options'); x.querySelector('button')!.focus(); } else { side.removeAttribute('role'); side.removeAttribute('aria-label'); } };
  b.onclick = () => set(true); shade.onclick = () => { set(false); }; x.querySelector('button')!.onclick = () => { set(false); b.focus(); }; side.addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('open') && !(e.target as HTMLElement).closest('.combo')) { set(false); b.focus(); } }); mq.addEventListener('change', () => set(false)); set(false);
});
