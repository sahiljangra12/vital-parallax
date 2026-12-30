import { correct, highlight, searchLoose, words, type Entry } from './search-core';
const $ = <T extends HTMLElement>(i: string) => document.getElementById(i) as T;
const dlg = $<HTMLDialogElement>('site-find'), inp = $<HTMLInputElement>('site-q'), box = $('site-hits'), say = $('site-n'), home = dlg.dataset.home!;
let all: Entry[] | null = null, vocab: Set<string>, sel = -1;
const load = async () => { if (all) return all; const r = await fetch(`${home}site-index.json`); if (!r.ok) throw new Error(String(r.status)); const e = (await r.json()) as Entry[]; vocab = new Set(e.flatMap((x) => words(`${x.t} ${x.g} ${x.d}`))); return (all = e); };
const links = () => [...box.querySelectorAll<HTMLAnchorElement>('a')];
const pick = (n: number) => { const l = links(); sel = l.length ? (n + l.length) % l.length : -1; l.forEach((a, i) => a.setAttribute('aria-selected', String(i === sel))); if (sel >= 0) { inp.setAttribute('aria-activedescendant', l[sel]!.id); l[sel]!.scrollIntoView({ block: 'nearest' }); } else inp.removeAttribute('aria-activedescendant'); };
async function show() {
  const raw = inp.value.trim(); let A: Entry[]; sel = -1; inp.removeAttribute('aria-activedescendant');
  try { A = await load(); } catch { box.innerHTML = '<p>The search list could not be loaded. Check your connection and try again.</p>'; return; } if (raw !== inp.value.trim()) return;
  if (!raw) { box.innerHTML = '<p>Type a topic, a tool or a page name.</p>'; say.textContent = ''; inp.setAttribute('aria-expanded', 'false'); return; }
  const fixed = correct(raw, vocab), q = fixed ?? raw, { hits, partial } = searchLoose(A, q), top = hits.slice(0, 12);
  const note = fixed ? `<p>Showing results for “${highlight(fixed, '')}”</p>` : partial && top.length ? '<p>No page has all of these words. These come closest.</p>' : '';
  box.innerHTML = top.length ? note + top.map(({ e }, i) => `<a role="option" id="sh${i}" aria-selected="false" tabindex="-1" href="${home}${e.u}"><b>${highlight(e.t, q)}</b><small>${highlight(e.k, '')}</small></a>`).join('') : `<p>Nothing matches “${highlight(raw, '')}”. Try a shorter or more general word.</p>`;
  inp.setAttribute('aria-expanded', String(top.length > 0)); say.textContent = top.length ? `${top.length} result${top.length === 1 ? '' : 's'}` : 'No results';
}
const open = () => { const m = document.getElementById('menu') as HTMLDialogElement; if (m.open) m.close(); if (!dlg.open) dlg.showModal(); inp.focus(); inp.select(); void show(); };
document.querySelectorAll('[data-find]').forEach((a) => a.addEventListener('click', (e) => { const m = e as MouseEvent; if (m.metaKey || m.ctrlKey) return; e.preventDefault(); open(); }));
document.addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if (e.key === '/' && !e.metaKey && !e.ctrlKey && !t.closest('input,textarea,select,[contenteditable]') && !document.querySelector('dialog[open]')) { e.preventDefault(); open(); } });
inp.addEventListener('input', () => void show());
inp.form!.addEventListener('submit', (e) => { e.preventDefault(); (links()[Math.max(sel, 0)])?.click(); });
inp.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); pick(sel + 1); } if (e.key === 'ArrowUp') { e.preventDefault(); pick(sel - 1); } if (e.key === 'Escape') { e.preventDefault(); dlg.close(); } });
$('site-x').addEventListener('click', () => dlg.close()); dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
