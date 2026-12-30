import { $, economies, groups, json, lights, link, theme } from './util';
import { norm } from '@/lib/ask';
import { esc } from '@/lib/format';
import { related } from './pages';
$('#theme-btn').onclick = () => { const t = theme() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { localStorage.setItem('vp-theme', t); } catch {} $('meta[name=theme-color]').setAttribute('content', t === 'dark' ? '#000000' : '#FFFFFF'); dispatchEvent(new CustomEvent('vp-theme')); };
$('meta[name=theme-color]').setAttribute('content', theme() === 'dark' ? '#000000' : '#FFFFFF');
const find = $<HTMLDialogElement>('#find');
$('#find-btn').onclick = () => { find.showModal(); $('#find-q').focus(); };
for (const d of [find]) d.addEventListener('click', e => { if (e.target === d || (e.target as HTMLElement).closest('[data-close]')) d.close(); });
addEventListener('keydown', e => { if (e.key === '/' && !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) { e.preventDefault(); find.showModal(); $('#find-q').focus(); } });
interface Hit { t: string; k: string; u: string; n: string; w: number }
let hits: Promise<Hit[]> | null = null;
const all = () => (hits ??= Promise.all([economies(), lights(), groups(), json<any[]>('pages.json')]).then(([c, l, g, p]) => [
  ...c.map(e => ({ t: e.name, k: 'Country', u: `country/${e.code}/`, n: norm(e.name), w: 3 })), ...g.map(e => ({ t: e.name, k: 'Region', u: `region/${e.code}/`, n: norm(e.name), w: 2 })),
  ...l.map(i => ({ t: i.title, k: 'Indicator', u: `indicator/${i.id}/`, n: norm(i.title), w: 2 })), ...p.map(x => ({ t: x.t, k: x.k, u: x.u, n: norm(x.t), w: 1 }))]));
document.querySelectorAll<HTMLInputElement>('input[data-suggest]').forEach(inp => {
  const box = $(inp.dataset.suggest!); let sel = -1, n = 0; inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-expanded', 'false'); inp.setAttribute('aria-controls', box.id); inp.setAttribute('aria-autocomplete', 'list');
  const paint = () => { [...box.children].forEach((c, i) => c.setAttribute('aria-selected', String(i === sel))); sel >= 0 ? inp.setAttribute('aria-activedescendant', box.id + '-' + sel) : inp.removeAttribute('aria-activedescendant'); box.children[sel]?.scrollIntoView({ block: 'nearest' }); };
  const run = async () => {
    const my = ++n, q = norm(inp.value); sel = -1; if (!q) { box.innerHTML = ''; inp.setAttribute('aria-expanded', 'false'); return; }
    let h: Hit[]; try { h = await all(); } catch { hits = null; return; } if (my !== n) return;
    const r = h.map(x => ({ x, s: x.n === q ? 100 : x.n.startsWith(q) ? 50 : x.n.split(' ').some(w => w.startsWith(q)) ? 30 : q.split(' ').every(w => x.n.includes(w)) ? 15 : 0 })).filter(r => r.s).sort((a, b) => b.s + b.x.w - a.s - a.x.w || a.x.t.length - b.x.t.length).slice(0, 7), more = r.length < 7 ? await related(inp.value, 7 - r.length, r.map(({ x }) => x.u)) : []; if (my !== n) return;
    box.innerHTML = [...r.map(({ x }) => `<a href="${esc(link(x.u))}" tabindex="-1"><span>${esc(x.t)}</span><span>${x.k}</span></a>`), ...more.map(e => `<a href="${esc(link(e.u))}" tabindex="-1"><span>${esc(e.t)}</span><span>${esc(e.k)}</span></a>`), ...(q.includes(' ') || !(r.length + more.length) ? [`<a href="${esc(link('ask/?q=' + encodeURIComponent(inp.value)))}" tabindex="-1"><span>Ask: ${esc(inp.value)}</span><span>Question</span></a>`] : [])].map((a, i) => `<li role="option" id="${box.id}-${i}" aria-selected="false">${a}</li>`).join('');
    inp.setAttribute('aria-expanded', 'true');
  };
  inp.addEventListener('input', run); inp.addEventListener('focus', () => { all().catch(() => { hits = null; }); if (inp.value) run(); });
  inp.addEventListener('keydown', e => { const m = box.children.length; if (e.key === 'ArrowDown' && m) { e.preventDefault(); sel = (sel + 1) % m; paint(); } else if (e.key === 'ArrowUp' && m) { e.preventDefault(); sel = (sel - 1 + m) % m; paint(); } else if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); location.href = box.children[sel].querySelector('a')!.href; } else if (e.key === 'Escape' && m) { e.preventDefault(); box.innerHTML = ''; inp.setAttribute('aria-expanded', 'false'); } });
  if (inp.id !== 'find-q') document.addEventListener('click', e => { if (!(e.target as HTMLElement).closest('.search')) { box.innerHTML = ''; inp.setAttribute('aria-expanded', 'false'); } });
});
