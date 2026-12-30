/** Small search engine: weighted fields, prefixes, and one typing slip in longer words. No server and no tracking. */
export interface Entry { t: string; k: string; u: string; d: string; g: string; l?: string; a?: string }
export interface Hit { e: Entry; s: number }
export const norm = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[₂²]/g, '2').toLowerCase();
export const words = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);
/** True when b can be made from a with one insertion, deletion, substitution or swap. */
export function near(a: string, b: string): boolean {
  if (a === b) return true; const d = a.length - b.length; if (Math.abs(d) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (d === 0) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return d > 0 ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
const STOP = new Set(['the', 'a', 'an', 'of', 'in', 'and', 'to', 'for', 'on', 'is', 'are', 'do', 'does', 'how', 'what', 'with']);
export function search(all: Entry[], q: string, kind = ''): Hit[] {
  const raw = words(q), terms = raw.filter((w) => !STOP.has(w)).length ? raw.filter((w) => !STOP.has(w)) : raw; if (!terms.length) return [];
  const phrase = norm(q).trim(), out: Hit[] = [];
  for (const e of all) {
    if (kind && e.k !== kind) continue;
    const f: [string[], number][] = [[words(e.t), 10], [words(e.g), 5], [words(`${e.l ?? ''} ${e.k}`), 4], [words(e.a ?? ''), 4], [words(e.d), 2]]; let s = 0, all_ = true;
    for (const q1 of terms) {
      let best = 0;
      for (const [ws, w] of f) for (const x of ws) { const v = x === q1 ? w : x.startsWith(q1) && q1.length > 1 ? w * 0.7 : q1.length > 4 && (near(q1, x) || (x.length > q1.length && near(q1, x.slice(0, q1.length)))) ? w * 0.4 : 0; if (v > best) best = v; }
      if (!best) { all_ = false; break; } s += best;
    }
    if (!all_) continue; if (norm(e.t).includes(phrase)) s += 8; if (norm(e.t) === phrase) s += 12; if (e.k === 'Lab') s += 1.5; out.push({ e, s });
  }
  return out.sort((a, b) => b.s - a.s || a.e.t.localeCompare(b.e.t));
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Escapes first, then marks matching words, so text from the index can never become markup. */
export function highlight(text: string, q: string): string {
  const t = words(q).filter((w) => w.length > 1 && !STOP.has(w));
  return text.split(/([A-Za-z0-9\u00c0-\u024f]+)/).map((p) => (t.some((w) => norm(p).startsWith(w) || (w.length > 4 && near(w, norm(p)))) ? `<mark>${esc(p)}</mark>` : esc(p))).join('');
}
/** The nearest known word for each word nobody uses, such as "regresion". Returns null when nothing needs correcting. */
export function correct(q: string, vocab: Iterable<string>): string | null {
  const V = vocab instanceof Set ? (vocab as Set<string>) : new Set(vocab); let changed = false;
  const out = words(q).map((w) => { if (w.length < 5 || V.has(w)) return w; let hit = ''; for (const v of V) { if (v.startsWith(w)) return w; if (!hit && v.length > 3 && near(w, v)) hit = v; } if (hit) { changed = true; return hit; } return w; });
  return changed ? out.join(' ') : null;
}
/** Every word first. When no page has them all, the pages that match the most of the longer words. */
export function searchLoose(all: Entry[], q: string): { hits: Hit[]; partial: boolean } {
  const hits = search(all, q); if (hits.length) return { hits, partial: false };
  const terms = [...new Set(words(q).filter((w) => w.length > 3 && !STOP.has(w)))]; if (!terms.length || words(q).length < 2) return { hits: [], partial: true };
  const m = new Map<Entry, Hit & { n: number }>(); for (const t of terms) for (const h of search(all, t)) { const o = m.get(h.e); if (o) { o.s += h.s; o.n++; } else m.set(h.e, { ...h, n: 1 }); }
  return { hits: [...m.values()].sort((a, b) => b.n - a.n || b.s - a.s), partial: true };
}
