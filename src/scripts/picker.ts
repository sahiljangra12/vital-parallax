/** Accessible multi-select for countries and regions: type to filter, arrow keys, Enter to add, chips to remove. */
import type { Entity } from '@/lib/types';
import { norm } from '@/lib/ask';
import { esc } from '@/lib/format';
import { COLORS } from '@/lib/chart';
let n = 0;
export class Picker {
  value: string[] = []; private box: HTMLElement; private list: HTMLElement; private inp: HTMLInputElement; private chips: HTMLElement; private sel = 0; private hits: Entity[] = []; colors = false;
  constructor(public el: HTMLElement, public ents: Entity[], public o: { label: string; max?: number; single?: boolean; onchange: (v: string[]) => void; colors?: boolean; placeholder?: string }) {
    const id = 'pk' + n++; el.innerHTML = `<div class="f"><label for="${id}">${esc(o.label)}</label><div class="combo"><input id="${id}" type="text" role="combobox" aria-expanded="false" aria-controls="${id}l" aria-autocomplete="list" autocomplete="off" placeholder="${esc(o.placeholder ?? 'Type a name')}"><ul class="hits" id="${id}l" role="listbox" aria-label="${esc(o.label)}"></ul></div></div><div class="chips" style="margin-top:10px"></div>`;
    this.box = el.querySelector('.combo')!; this.inp = el.querySelector('input')!; this.list = el.querySelector('ul')!; this.chips = el.querySelector('.chips')!; this.colors = !!o.colors;
    this.inp.addEventListener('input', () => this.open()); this.inp.addEventListener('focus', () => this.open()); this.inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); this.move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); this.move(-1); } else if (e.key === 'Enter') { e.preventDefault(); const h = this.hits[this.sel]; if (h) this.add(h.code); } else if (e.key === 'Escape') this.close(); else if (e.key === 'Backspace' && !this.inp.value && this.value.length && !o.single) this.remove(this.value.at(-1)!); });
    this.list.addEventListener('pointerdown', e => { const li = (e.target as HTMLElement).closest<HTMLElement>('li'); if (li?.dataset.c) { e.preventDefault(); this.add(li.dataset.c); } }); this.box.addEventListener('focusout', () => setTimeout(() => { if (!this.box.contains(document.activeElement)) this.close(); }, 60));
    this.chips.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (b?.dataset.c) this.remove(b.dataset.c); });
  }
  private open() { const q = norm(this.inp.value); this.hits = this.ents.filter(e => !this.value.includes(e.code) && (!q || norm(e.name).includes(q) || e.code.toLowerCase() === q)).sort((a, b) => +norm(b.name).startsWith(q) - +norm(a.name).startsWith(q)).slice(0, q ? 9 : 60); this.sel = 0; this.list.innerHTML = this.hits.map((e, i) => `<li role="option" id="${this.list.id}${i}" data-c="${e.code}" aria-selected="${i === 0}"><span>${esc(e.name)}</span><span>${e.type === 'aggregate' ? 'Group' : esc(e.code)}</span></li>`).join('') || '<li aria-disabled="true"><span>No match</span></li>'; this.inp.setAttribute('aria-expanded', 'true'); this.mark(); }
  private mark() { [...this.list.children].forEach((c, i) => c.setAttribute('aria-selected', String(i === this.sel))); this.list.children[this.sel]?.scrollIntoView({ block: 'nearest' }); this.inp.setAttribute('aria-activedescendant', this.list.id + this.sel); }
  private move(d: number) { if (!this.list.children.length) return this.open(); this.sel = (this.sel + d + this.hits.length) % (this.hits.length || 1); this.mark(); }
  close() { this.list.innerHTML = ''; this.inp.setAttribute('aria-expanded', 'false'); this.inp.removeAttribute('aria-activedescendant'); }
  add(c: string) { if (this.o.single) this.value = [c]; else { if (this.value.length >= (this.o.max ?? 12)) { this.close(); return; } this.value = [...this.value, c]; } this.inp.value = ''; this.close(); this.paint(); this.o.onchange(this.value); }
  remove(c: string) { this.value = this.value.filter(x => x !== c); this.paint(); this.o.onchange(this.value); }
  set(v: string[]) { this.value = v; this.paint(); }
  private paint() { this.chips.innerHTML = this.value.map((c, i) => { const e = this.ents.find(x => x.code === c); return `<span class="chip">${this.colors && i < 8 ? `<i style="background:${COLORS[i]}"></i>` : ''}${esc(e?.name ?? c)}<button data-c="${c}" aria-label="Remove ${esc(e?.name ?? c)}">×</button></span>`; }).join(''); }
}
import type { Light } from '@/lib/types';
import { TOPICS } from '@/server/site';
export const options = (l: Light[], sel?: string, filter: (i: Light) => boolean = () => true) => TOPICS.map(t => { const x = l.filter(i => i.topics[0] === t.id && filter(i)); return x.length ? `<optgroup label="${esc(t.name)}">${x.map(i => `<option value="${i.id}"${i.id === sel ? ' selected' : ''}>${esc(i.title)}</option>`).join('')}</optgroup>` : ''; }).join('');
