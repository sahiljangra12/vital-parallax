/** Astro integration: after a build, lists every public page of the site in site-index.json for the search box. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { join, relative, sep } from 'node:path'; import { fileURLToPath } from 'node:url';
const text = (s) => s.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ' })[e]).replace(/\s+/g, ' ').trim();
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : e.name === 'index.html' ? [join(d, e.name)] : []));
export function pages(dir) {
  const P = walk(dir).map((f) => {
    const h = readFileSync(f, 'utf8'), u = relative(dir, f).split(sep).slice(0, -1).map((x) => `${x}/`).join(''); if (/<meta name="robots" content="[^"]*noindex/.test(h) || /http-equiv="refresh"/i.test(h)) return null;
    const main = h.slice(h.indexOf('<main'), h.indexOf('</main>')), t = text(h.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').split(' | ')[0], d = text(`<i>${h.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''}</i>`);
    const g = [...new Set([...main.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g)].map((m) => text(m[1])))].join(', ').slice(0, 700); return { t, k: '', u, d: d.slice(0, 220), g };
  }).filter(Boolean);
  const name = new Map(P.map((p) => [p.u, p.t])); for (const p of P) { const top = p.u.split('/')[0]; p.k = !p.u ? 'Home' : p.u === `${top}/` ? 'Page' : name.get(`${top}/`) ?? top.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()); }
  return P.sort((a, b) => (a.u < b.u ? -1 : 1));
}
export default () => ({ name: 'site-index', hooks: { 'astro:build:done': ({ dir }) => { const d = fileURLToPath(dir); writeFileSync(join(d, 'site-index.json'), JSON.stringify(pages(d))); } } });
