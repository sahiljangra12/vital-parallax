/** One chart engine for the whole platform. It returns an SVG string, so pages, tools, exports and tests share it. */
import { scaleLinear, scaleLog, scaleBand } from 'd3-scale';
import { quantile } from './stats';
import { compact, esc, num, tick, withUnit } from './format';
import type { Kind, Pt } from './types';
import { classify } from './classify';

export type ChartType = 'line' | 'area' | 'small' | 'bar' | 'grouped' | 'stacked' | 'scatter' | 'bubble' | 'histogram' | 'box' | 'heatmap' | 'slope' | 'interval' | 'pyramid';
export interface Series { id: string; name: string; color?: string; pts: Pt[]; band?: [number, number, number][]; dash?: boolean }
export interface Row { id: string; name: string; values: (number | null)[]; color?: string; mark?: boolean }
export interface Dot { id: string; name: string; x: number; y: number; r?: number; group?: string; label?: boolean }
export interface Axis { label: string; unit: string; kind: Kind; decimals: number; log?: boolean }
export interface ChartModel {
  type: ChartType; title?: string; subtitle?: string; source?: string; about?: string; notes?: string[]; y: Axis; x?: Axis;
  series?: Series[]; rows?: Row[]; keys?: string[]; dots?: Dot[]; groups?: { name: string; values: { name: string; v: number }[] }[];
  annotations?: { x: number; text: string }[]; yMin?: number; yMax?: number; legend?: boolean; labels?: boolean; fit?: { a: number; b: number } | null; fitLogX?: boolean; colors?: string[]; summary?: string;
}
export interface Opts { width: number; height: number; font?: number; frame?: boolean }
export const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
export const PALETTES: Record<string, string[]> = {
  standard: COLORS, blues: ['var(--q5)', 'var(--q3)', 'var(--q1)', 'var(--q6)', 'var(--q4)', 'var(--q2)', 'var(--q0)', 'var(--ctx)'],
  'high contrast': ['var(--text)', 'var(--s1)', 'var(--s2)', 'var(--ctx)', 'var(--s4)', 'var(--s3)', 'var(--s7)', 'var(--s5)'],
};
const f = (n: number) => (Math.round(n * 100) / 100).toString();
const W = (s: string, size: number) => s.length * size * 0.545; // average glyph width, enough to reserve space
const clip = (s: string, size: number, w: number) => (W(s, size) <= w ? s : s.slice(0, Math.max(3, Math.floor(w / (size * 0.545)) - 1)).trimEnd() + '…');
export function wrap(s: string, size: number, w: number): string[] {
  const out: string[] = []; let line = '';
  for (const word of s.split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (W(t, size) > w && line) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line); return out;
}
const text = (x: number, y: number, s: string, o: { size: number; fill?: string; anchor?: string; weight?: number; extra?: string }) =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${o.size}" fill="${o.fill ?? 'var(--muted)'}"${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.weight ? ` font-weight="${o.weight}"` : ''}${o.extra ? ' ' + o.extra : ''}>${esc(s)}</text>`;
const tip = (lines: string[]) => ` data-tip="${esc(lines.join('\n'))}"`;
/** Split a line wherever a year is missing by more than a decade; shorter gaps are bridged and dots show real observations. */
const segs = (p: Pt[]) => { const out: Pt[][] = []; for (const q of p) { const l = out.at(-1); if (l && q[0] - l.at(-1)![0] <= 10) l.push(q); else out.push([q]); } return out; };
const path = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
const val = (v: number, a: Axis) => withUnit(v, a.unit, a.kind, a.decimals);

export interface Hover { kind: 'time'; x0: number; x1: number; y0: number; y1: number; from: number; to: number; years: number[] }
export function renderChart(m: ChartModel, o: Opts): { svg: string; hover: Hover | null; colors: Record<string, string> } {
  const S = o.font ?? 12.5, W0 = o.width, H0 = o.height, pal = m.colors ?? COLORS, pad = o.frame ? S * 1.6 : 2;
  let top = pad, out = '', hover: Hover | null = null; const colors: Record<string, string> = {};
  if (m.title) for (const l of wrap(m.title, S * 1.62, W0 - pad * 2)) { top += S * 1.95; out += text(pad, top, l, { size: S * 1.55, fill: 'var(--text)', weight: 620 }); }
  if (m.subtitle) for (const l of wrap(m.subtitle, S * 1.05, W0 - pad * 2)) { top += S * 1.5; out += text(pad, top, l, { size: S * 1.05 }); }
  if (m.title || m.subtitle) top += S * 0.9;
  let bottom = H0 - pad;
  if (m.source) { const ls = wrap(m.source + (o.frame && m.about ? ' ' + m.about : ''), S * 0.9, W0 - pad * 2); bottom -= ls.length * S * 1.25; ls.forEach((l, i) => { out += text(pad, bottom + (i + 0.85) * S * 1.25, l, { size: S * 0.9 }); }); bottom -= S * 0.8; }
  const legend = (items: [string, string][]) => {
    if (m.legend === false || items.length < 2) return;
    let x = pad, y = top + S;
    for (const [name, c] of items) { const n = clip(name, S, W0 * 0.7), w = S * 1.5 + W(n, S) + S * 1.4; if (x + w > W0 - pad && x > pad) { x = pad; y += S * 1.6; } out += `<rect x="${f(x)}" y="${f(y - S * 0.72)}" width="${f(S * 0.8)}" height="${f(S * 0.8)}" rx="2" fill="${c}"/>` + text(x + S * 1.25, y, n, { size: S }); x += w; }
    top = y + S * 0.9;
  };
  const scaleY = (lo: number, hi: number, a: number, b: number, ax: Axis, zero: boolean) => {
    if (ax.log && lo > 0) return scaleLog().domain([m.yMin && m.yMin > 0 ? m.yMin : lo * 0.9, m.yMax ?? hi * 1.1]).range([a, b]);
    const s = lo === hi ? Math.abs(lo || 1) * 0.1 : (hi - lo) * 0.06; let l = zero ? Math.min(0, lo) : lo - s, h = zero ? Math.max(0, hi) : hi + s;
    if (!zero && lo >= 0 && (l < 0 || lo < (hi - lo) * 0.6)) l = 0; // start at zero when zero is close anyway
    if (ax.kind === 'share' && h > 100 && hi <= 100) h = 100;
    const sc = scaleLinear().domain([l, h]).range([a, b]); if (m.yMin === undefined && m.yMax === undefined) sc.nice(5);
    else sc.domain([m.yMin ?? sc.domain()[0], m.yMax ?? sc.domain()[1]]); return sc;
  };
  const logTicks = (s: any, n: number) => { const t: number[] = s.ticks(n), d = s.domain(); let r = t.filter(v => Math.abs(Math.log10(v) - Math.round(Math.log10(v))) < 1e-9); if (r.length < 3) r = t.filter(v => /^[125]/.test(v.toExponential())); if (r.length < 2) r = [d[0], d[1]].map(v => +v.toPrecision(2)); return r; };
  const axT = (s: any, ax: Axis, n = 5): number[] => (ax.log && 'base' in s ? logTicks(s, n) : s.ticks(n));
  const yAxis = (s: any, ax: Axis, x0: number, x1: number, n = 5) => axT(s, ax, n).map(t => `<line x1="${f(x0)}" x2="${f(x1)}" y1="${f(s(t))}" y2="${f(s(t))}" stroke="var(--line)" stroke-width="${t === 0 ? 1.4 : 1}"/>` + text(x0 - S * 0.5, s(t) + S * 0.34, tick(t), { size: S * 0.95, anchor: 'end' })).join('');
  const left = (s: any, ax: Axis) => Math.max(...axT(s, ax).map(t => W(tick(t), S * 0.95))) + S * 0.9 + pad;
  const unitLine = (ax: Axis, extra = '') => { const ls = wrap(`${ax.label}${ax.unit && !ax.label.includes(ax.unit) ? `, ${ax.unit}` : ''}${ax.log ? ' (log scale)' : ''}${extra}`, S * 0.95, W0 - pad * 2); for (const l of ls) { out += text(pad, top + S, l, { size: S * 0.95 }); top += S * 1.3; } top += S * 0.7; };
  const none = () => { out += text(W0 / 2, (top + bottom) / 2, 'No observations for this selection', { size: S * 1.1, anchor: 'middle' }); };

  if (m.type === 'line' || m.type === 'area') {
    const se = (m.series ?? []).filter(s => s.pts.length); se.forEach((s, i) => { colors[s.id] = s.color ?? pal[i % pal.length]; });
    const all = se.flatMap(s => s.pts);
    if (!all.length) none(); else {
      legend(se.map(s => [s.name, colors[s.id]])); unitLine(m.y);
      const xs = all.map(p => p[0]), ys = [...all.map(p => p[1]), ...se.flatMap(s => (s.band ?? []).flatMap(b => [b[1], b[2]]))], from = Math.min(...xs), to = Math.max(...xs), y1 = bottom - S * 1.9;
      const y = scaleY(Math.min(...ys), Math.max(...ys), y1, top + S * 0.4, m.y, m.type === 'area'), x0 = left(y, m.y);
      const ended = se.filter(s => s.pts.at(-1)![0] >= to - (to - from) * 0.06), names = m.labels !== false && se.length > 1 && se.length <= 6 && W0 > 460, lw = names ? Math.min(W0 * 0.24, Math.max(...ended.map(s => W(s.name, S))) + S) : S * 1.4, x1 = W0 - pad - lw;
      const x = scaleLinear().domain(from === to ? [from - 1, to + 1] : [from, to]).range([x0, x1]);
      out += yAxis(y, m.y, x0, x1);
      const n = Math.max(2, Math.floor((x1 - x0) / (S * 5.5))); for (const t of x.ticks(n).filter(Number.isInteger)) out += text(x(t), y1 + S * 1.6, String(t), { size: S * 0.95, anchor: 'middle' });
      for (const a of m.annotations ?? []) if (a.x >= from && a.x <= to) out += `<line x1="${f(x(a.x))}" x2="${f(x(a.x))}" y1="${f(top)}" y2="${f(y1)}" stroke="var(--muted)" stroke-dasharray="3 3"/>` + text(x(a.x) + (x(a.x) > (x0 + x1) / 2 ? -5 : 5), top + S, a.text, { size: S * 0.92, fill: 'var(--text)', anchor: x(a.x) > (x0 + x1) / 2 ? 'end' : 'start' });
      for (const s of [...se].reverse()) {
        const c = colors[s.id], P = segs(s.pts).map(g => g.map(([a, b]) => [x(a), y(b)] as [number, number]));
        if (s.band?.length) { const bs = segs(s.band.map(b => [b[0], b[1]] as Pt)); let k = 0; for (const g of bs) { const q = s.band.slice(k, k + g.length); k += g.length; if (q.length > 1) out += `<path d="${path(q.map(b => [x(b[0]), y(b[1])] as [number, number]))}${[...q].reverse().map(b => `L${f(x(b[0]))} ${f(y(b[2]))}`).join('')}Z" fill="${c}" opacity="0.16"/>`; else out += `<line x1="${f(x(q[0][0]))}" x2="${f(x(q[0][0]))}" y1="${f(y(q[0][1]))}" y2="${f(y(q[0][2]))}" stroke="${c}" stroke-width="2" opacity="0.4"/>`; } }
        if (m.type === 'area') for (const g of P) out += `<path d="${path(g)}L${f(g.at(-1)![0])} ${f(y(Math.max(y.domain()[0], 0)))}L${f(g[0][0])} ${f(y(Math.max(y.domain()[0], 0)))}Z" fill="${c}" opacity="${se.length > 1 ? 0.16 : 0.22}"/>`;
        for (const g of P) out += g.length > 1 ? `<path d="${path(g)}" fill="none" stroke="${c}" stroke-width="2"${s.dash ? ' stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>` : '';
        const sparse = s.pts.length < (to - from + 1) * 0.6 || s.pts.length < 3;
        const e = s.pts.at(-1)!; for (const [a, b] of sparse ? s.pts : [e]) out += `<circle cx="${f(x(a))}" cy="${f(y(b))}" r="${sparse ? 3.2 : 4}" fill="${c}" stroke="var(--surface)" stroke-width="1.5"/>`;
      }
      if (names) { const L = ended.map(s => ({ s, y: y(s.pts.at(-1)![1]), x: x(s.pts.at(-1)![0]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + S * 1.2); const over = L.length ? L.at(-1)!.y - y1 : 0; if (over > 0) for (let i = L.length - 1, lim = y1; i >= 0; i--) { L[i].y = Math.min(L[i].y, lim); lim = L[i].y - S * 1.2; } for (const l of L) out += text(x1 + S * 0.7, l.y + S * 0.34, clip(l.s.name, S, lw - S * 0.8), { size: S, fill: 'var(--text)' }); }
      hover = { kind: 'time', x0, x1, y0: top, y1, from: x.domain()[0], to: x.domain()[1], years: [...new Set(xs)].sort((a, b) => a - b) };
    }
  } else if (m.type === 'small') {
    const se = (m.series ?? []).filter(s => s.pts.length), all = se.flatMap(s => s.pts);
    if (!all.length) none(); else {
      unitLine(m.y, '. All panels share one scale');
      const cols = Math.max(1, Math.min(se.length, Math.floor((W0 - pad * 2) / (S * 15)))), rowsN = Math.ceil(se.length / cols), gw = (W0 - pad * 2) / cols, gh = (bottom - top) / rowsN;
      const xs = all.map(p => p[0]), ys = [...all.map(p => p[1]), ...se.flatMap(s => (s.band ?? []).flatMap(b => [b[1], b[2]]))], from = Math.min(...xs), to = Math.max(...xs);
      se.forEach((s, i) => {
        const ox = pad + (i % cols) * gw, oy = top + Math.floor(i / cols) * gh, y = scaleY(Math.min(...ys), Math.max(...ys), oy + gh - S * 2.2, oy + S * 2, m.y, false), x0 = ox + left(y, m.y) - pad, x1 = ox + gw - S * 1.4, x = scaleLinear().domain(from === to ? [from - 1, to + 1] : [from, to]).range([x0, x1]);
        out += text(ox, oy + S, clip(s.name, S * 1.05, gw - S), { size: S * 1.05, fill: 'var(--text)', weight: 580 }) + yAxis(y, m.y, x0, x1, 3) + text(x0, oy + gh - S * 0.8, String(from), { size: S * 0.92 }) + text(x1, oy + gh - S * 0.8, String(to), { size: S * 0.92, anchor: 'end' });
        for (const g of segs(s.pts)) out += g.length > 1 ? `<path d="${path(g.map(([a, b]) => [x(a), y(b)]))}" fill="none" stroke="${pal[0]}" stroke-width="2" stroke-linejoin="round"/>` : `<circle cx="${f(x(g[0][0]))}" cy="${f(y(g[0][1]))}" r="3" fill="${pal[0]}"/>`;
        const e = s.pts.at(-1)!; out += `<circle cx="${f(x(e[0]))}" cy="${f(y(e[1]))}" r="4" fill="${pal[0]}" stroke="var(--surface)" stroke-width="1.5"${tip([s.name, `${e[0]}: ${val(e[1], m.y)}`])}/>`;
      });
    }
  } else if (m.type === 'bar' || m.type === 'grouped' || m.type === 'stacked') {
    const rows = (m.rows ?? []).filter(r => r.values.some(v => v !== null)), keys = m.keys ?? [''];
    if (!rows.length) none(); else {
      const kc = keys.map((_, i) => pal[i % pal.length]); if (m.type !== 'bar') legend(keys.map((k, i) => [k, kc[i]])); unitLine(m.y, m.type === 'bar' && keys[0] ? `, ${keys[0]}` : '');
      const tot = (r: Row, s: 1 | -1) => r.values.reduce((a: number, v) => a + (v !== null && Math.sign(v) === s ? v : 0), 0);
      const vs = m.type === 'stacked' ? rows.flatMap(r => [tot(r, 1), tot(r, -1)]) : rows.flatMap(r => r.values.filter((v): v is number => v !== null));
      const lw = Math.min(W0 * 0.36, Math.max(...rows.map(r => W(r.name, S))) + S * 0.8) + pad, vw = m.type === 'stacked' ? S : Math.max(...vs.map(v => W(compact(v, m.y.decimals), S))) + S;
      const lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), x = scaleLinear().domain([m.yMin !== undefined ? Math.min(m.yMin, 0) : lo, m.yMax ?? hi]).range([lw + (lo < 0 ? vw : 0), W0 - pad - vw]);
      const b = scaleBand<number>().domain(rows.map((_, i) => i)).range([top, bottom - S * 1.7]).paddingInner(0.24).paddingOuter(0.05), n = m.type === 'grouped' ? keys.length : 1, bh = b.bandwidth() / n;
      for (const t of x.ticks(Math.max(2, Math.floor((W0 - lw) / (S * 7))))) out += `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${f(top)}" y2="${f(bottom - S * 1.6)}" stroke="var(--line)" stroke-width="${t === 0 ? 1.4 : 1}"/>` + text(x(t), bottom - S * 0.3, tick(t), { size: S * 0.92, anchor: 'middle' });
      const fs = Math.min(S, Math.max(8.5, b.bandwidth() * 0.95));
      rows.forEach((r, i) => {
        const y = b(i)!; out += text(lw - S * 0.6, y + b.bandwidth() / 2 + fs * 0.35, clip(r.name, fs, lw - S * 0.6), { size: fs, anchor: 'end', fill: 'var(--text)', weight: r.mark ? 650 : undefined });
        let p = 0, q = 0;
        r.values.forEach((v, k) => {
          const yy = m.type === 'grouped' ? y + k * bh : y, h = Math.max(1, m.type === 'grouped' ? bh - 1.5 : b.bandwidth());
          if (v === null) { if (m.type !== 'stacked') out += text(x(0) + S * 0.4, yy + h / 2 + fs * 0.33, 'No data', { size: fs * 0.92 }); return; }
          const c = m.type === 'bar' ? (r.color ?? (rows.some(z => z.mark) && !r.mark ? 'var(--ctx)' : pal[0])) : kc[k];
          let a = 0; if (m.type === 'stacked') { if (v >= 0) { a = p; p += v; } else { a = q; q += v; } }
          const xa = x(a), xb = x(a + v), g = m.type === 'stacked' ? 1 : 0;
          out += `<rect x="${f(Math.min(xa, xb) + g)}" y="${f(yy)}" width="${f(Math.max(0.5, Math.abs(xb - xa) - g))}" height="${f(h)}" rx="${m.type === 'stacked' ? 0 : Math.min(3, h / 3)}" fill="${c}"${tip([r.name, `${keys[k] ? keys[k] + ': ' : ''}${val(v, m.y)}`])}/>`;
          if (m.type !== 'stacked' && m.labels !== false && h >= 9) out += text(v < 0 ? xb - S * 0.35 : xb + S * 0.35, yy + h / 2 + Math.min(fs, h) * 0.34, compact(v, m.y.decimals), { size: Math.min(fs, h), anchor: v < 0 ? 'end' : 'start' });
        });
      });
    }
  } else if (m.type === 'scatter' || m.type === 'bubble') {
    const d = m.dots ?? []; if (!d.length || !m.x) none(); else {
      const gs = [...new Set(d.map(p => p.group ?? ''))]; gs.forEach((g, i) => { colors[g] = pal[i % pal.length]; }); if (gs.length > 1) legend(gs.map(g => [g, colors[g]]));
      unitLine(m.y, ' (vertical)'); const xl = wrap(`${m.x.label}, ${m.x.unit}${m.x.log ? ' (log scale)' : ''}`, S * 0.95, W0 - pad * 2); bottom -= xl.length * S * 1.3; const y1 = bottom - S * 1.9;
      const yv = d.map(p => p.y), xv = d.map(p => p.x), y = scaleY(Math.min(...yv), Math.max(...yv), y1, top + S * 0.5, m.y, false), x0 = left(y, m.y), x1 = W0 - pad - S * 1.2;
      const x: any = m.x.log && Math.min(...xv) > 0 ? scaleLog().domain([Math.min(...xv) * 0.85, Math.max(...xv) * 1.18]).range([x0, x1]) : scaleLinear().domain([Math.min(...xv), Math.max(...xv)]).nice(5).range([x0, x1]);
      out += yAxis(y, m.y, x0, x1); let lastX = -1e9; for (const t of m.x.log ? logTicks(x, 6) : x.ticks(Math.max(3, Math.floor((x1 - x0) / (S * 6.5))))) { out += `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${f(top)}" y2="${f(y1)}" stroke="var(--line)"/>`; if (x(t) - lastX > S * 3.6) { out += text(x(t), y1 + S * 1.5, tick(t), { size: S * 0.95, anchor: 'middle' }); lastX = x(t); } }
      xl.forEach((l, i) => { out += text(x0, bottom + S * (0.9 + i * 1.3), l, { size: S * 0.95 }); });
      if (m.fit) { const D = x.domain(), P: [number, number][] = []; for (let i = 0; i <= 40; i++) { const u = i / 40, X = m.x.log ? D[0] * (D[1] / D[0]) ** u : D[0] + (D[1] - D[0]) * u, Y = m.fit.a + m.fit.b * (m.fitLogX ? Math.log10(X) : X); if (Y >= y.domain()[0] && Y <= y.domain()[1]) P.push([x(X), y(Y)]); } if (P.length > 1) out += `<path d="${path(P)}" fill="none" stroke="var(--muted)" stroke-width="1.6" stroke-dasharray="6 4"/>`; }
      const rm = Math.max(...d.map(p => p.r ?? 0)), R = (p: Dot) => (m.type === 'bubble' && rm > 0 ? Math.max(2.5, Math.sqrt((p.r ?? 0) / rm) * Math.min(W0, H0) * 0.075) : 4.6);
      const placed: number[][] = [];
      for (const p of [...d].sort((a, b) => R(b) - R(a))) out += `<circle cx="${f(x(p.x))}" cy="${f(y(p.y))}" r="${f(R(p))}" fill="${colors[p.group ?? '']}" fill-opacity="0.72" stroke="var(--surface)" stroke-width="1"${tip([p.name, `${m.x.label}: ${val(p.x, m.x)}`, `${m.y.label}: ${val(p.y, m.y)}`, ...(m.type === 'bubble' && p.r ? [`Population: ${compact(p.r)}`] : [])])}/>`;
      if (m.labels !== false) for (const p of d.filter(p => p.label)) { const w = W(p.name, S * 0.95), r = x(p.x) + R(p) + w + 6 < x1, bx = r ? x(p.x) + R(p) + 4 : x(p.x) - R(p) - 4 - w, by = y(p.y) + S * 0.32; if (placed.some(q => bx < q[0] + q[2] && q[0] < bx + w && Math.abs(by - q[1]) < S * 1.1)) continue; placed.push([bx, by, w]); out += text(bx, by, p.name, { size: S * 0.95, fill: 'var(--text)', extra: 'paint-order="stroke" stroke="var(--surface)" stroke-width="3" stroke-linejoin="round"' }); }
    }
  } else if (m.type === 'histogram') {
    const v = (m.groups ?? []).flatMap(g => g.values); if (v.length < 2) none(); else {
      const lo = Math.min(...v.map(a => a.v)), hi = Math.max(...v.map(a => a.v)), t = scaleLinear().domain([lo, hi === lo ? lo + 1 : hi]).nice(14), T = t.ticks(14), step = T[1] - T[0], D = t.domain(), bins: { a: number; items: string[] }[] = [];
      for (let a = D[0]; a < D[1] - step * 1e-6; a += step) bins.push({ a, items: [] });
      for (const q of v) bins[Math.min(bins.length - 1, Math.max(0, Math.floor((q.v - D[0]) / step + 1e-9)))].items.push(q.name);
      unitLine({ ...m.y, label: 'Number of countries by ' + m.y.label.toLowerCase() }); const y1 = bottom - S * 1.9, ax: Axis = { label: '', unit: '', kind: 'count', decimals: 0 }, y = scaleLinear().domain([0, Math.max(...bins.map(b => b.items.length))]).nice(5).range([y1, top + S * 0.4]), x0 = left(y, ax), x1 = W0 - pad - S * 1.5; t.range([x0, x1]);
      out += y.ticks(5).filter(Number.isInteger).map(k => `<line x1="${f(x0)}" x2="${f(x1)}" y1="${f(y(k))}" y2="${f(y(k))}" stroke="var(--line)"/>` + text(x0 - S * 0.5, y(k) + S * 0.34, tick(k), { size: S * 0.95, anchor: 'end' })).join('');
      for (const b of bins) if (b.items.length) out += `<rect x="${f(t(b.a) + 1)}" y="${f(y(b.items.length))}" width="${f(Math.max(1, t(b.a + step) - t(b.a) - 2))}" height="${f(y1 - y(b.items.length))}" rx="2" fill="${pal[0]}"${tip([`${tick(b.a)} to ${tick(+(b.a + step).toPrecision(8))}`, `${b.items.length} ${b.items.length === 1 ? 'country' : 'countries'}`, b.items.slice(0, 6).join(', ') + (b.items.length > 6 ? ' and more' : '')])}/>`;
      let lx = -1e9; for (const k of T) if (t(k) - lx > S * 4.2) { out += text(t(k), y1 + S * 1.6, tick(k), { size: S * 0.95, anchor: 'middle' }); lx = t(k); }
      const md = quantile(v.map(a => a.v), 0.5); out += `<line x1="${f(t(md))}" x2="${f(t(md))}" y1="${f(top)}" y2="${f(y1)}" stroke="var(--text)" stroke-dasharray="4 3"/>` + text(t(md) + (t(md) > (x0 + x1) / 2 ? -5 : 5), top + S * 0.9, `Median ${compact(md, m.y.decimals)}`, { size: S * 0.95, fill: 'var(--text)', anchor: t(md) > (x0 + x1) / 2 ? 'end' : 'start' });
    }
  } else if (m.type === 'box') {
    const gs = (m.groups ?? []).filter(g => g.values.length); if (!gs.length) none(); else {
      unitLine(m.y, '. Box: middle half of countries. Line: median'); const vs = gs.flatMap(g => g.values.map(v => v.v)), lw = Math.min(W0 * 0.38, Math.max(...gs.map(g => W(g.name, S))) + S * 0.8) + pad, y1 = bottom - S * 1.7;
      const x: any = m.y.log && Math.min(...vs) > 0 ? scaleLog().domain([Math.min(...vs) * 0.9, Math.max(...vs) * 1.1]).range([lw, W0 - pad - S * 1.5]) : scaleLinear().domain([Math.min(...vs), Math.max(...vs)]).nice(5).range([lw, W0 - pad - S * 1.5]);
      let lx = -1e9; for (const t of m.y.log ? logTicks(x, 6) : x.ticks(Math.max(3, Math.floor((W0 - lw) / (S * 7))))) { out += `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${f(top)}" y2="${f(y1)}" stroke="var(--line)"/>`; if (x(t) - lx > S * 3.6) { out += text(x(t), y1 + S * 1.4, tick(t), { size: S * 0.92, anchor: 'middle' }); lx = x(t); } }
      const b = scaleBand<number>().domain(gs.map((_, i) => i)).range([top, y1]).padding(0.3);
      gs.forEach((g, i) => { const v = g.values.map(q => q.v), q = [0.25, 0.5, 0.75].map(p => quantile(v, p)), iqr = q[2] - q[0], inn = v.filter(z => z >= q[0] - 1.5 * iqr && z <= q[2] + 1.5 * iqr), a = Math.min(...inn), z = Math.max(...inn), y = b(i)!, h = b.bandwidth(), c = y + h / 2;
        out += text(lw - S * 0.6, c + S * 0.35, clip(g.name, S, lw - S * 0.6), { size: S, anchor: 'end', fill: 'var(--text)' }) + `<line x1="${f(x(a))}" x2="${f(x(z))}" y1="${f(c)}" y2="${f(c)}" stroke="${pal[0]}" stroke-width="1.5"/><rect x="${f(x(q[0]))}" y="${f(y)}" width="${f(Math.max(1, x(q[2]) - x(q[0])))}" height="${f(h)}" rx="2" fill="${pal[0]}" fill-opacity="0.35" stroke="${pal[0]}"${tip([g.name, `${v.length} countries`, `Median ${val(q[1], m.y)}`, `Middle half ${compact(q[0], m.y.decimals)} to ${compact(q[2], m.y.decimals)}`])}/><line x1="${f(x(q[1]))}" x2="${f(x(q[1]))}" y1="${f(y)}" y2="${f(y + h)}" stroke="var(--text)" stroke-width="2.4"/>`;
        for (const p of g.values) if (p.v < a || p.v > z) out += `<circle cx="${f(x(p.v))}" cy="${f(c)}" r="3" fill="${pal[0]}"${tip([p.name, val(p.v, m.y)])}/>`; });
    }
  } else if (m.type === 'heatmap') {
    const rows = m.rows ?? [], keys = m.keys ?? [], vs = rows.flatMap(r => r.values.filter((v): v is number => v !== null)); if (!vs.length) none(); else {
      const sc = classify(vs, 'quantile'), lw = Math.min(W0 * 0.32, Math.max(...rows.map(r => W(r.name, S))) + S * 0.8) + pad, cw = (W0 - pad - lw) / keys.length; unitLine(m.y);
      sc.colors.forEach((c, i) => { const w = Math.min(S * 5, (W0 - pad * 2) / sc.colors.length); out += `<rect x="${f(pad + i * w)}" y="${f(top)}" width="${f(w - 2)}" height="${f(S * 0.7)}" fill="${c}"/>` + (i ? text(pad + i * w, top + S * 1.8, tick(+sc.breaks[i - 1].toPrecision(3)), { size: S * 0.88, anchor: 'middle' }) : ''); }); top += S * 2.7;
      const b = scaleBand<number>().domain(rows.map((_, i) => i)).range([top, bottom - S * 1.7]).paddingInner(0.08);
      rows.forEach((r, i) => { out += text(lw - S * 0.6, b(i)! + b.bandwidth() / 2 + S * 0.35, clip(r.name, S, lw - S * 0.6), { size: Math.min(S, b.bandwidth()), anchor: 'end', fill: 'var(--text)' }); r.values.forEach((v, k) => { out += `<rect x="${f(lw + k * cw)}" y="${f(b(i)!)}" width="${f(Math.max(0.6, cw - (cw > 6 ? 1 : 0)))}" height="${f(b.bandwidth())}" fill="${v === null ? 'var(--nodata)' : sc.color(v)}"${tip([r.name, `${keys[k]}: ${v === null ? 'No data' : val(v, m.y)}`])}/>`; }); });
      const every = Math.max(1, Math.ceil((S * 4) / cw)); keys.forEach((k, i) => { if (i % every === 0) out += text(lw + (i + 0.5) * cw, bottom - S * 0.3, k, { size: S * 0.92, anchor: 'middle' }); });
    }
  } else if (m.type === 'slope') {
    const rows = (m.rows ?? []).filter(r => r.values[0] !== null && r.values[1] !== null), keys = m.keys ?? []; if (!rows.length) none(); else {
      unitLine(m.y); top += S * 1.6; const vs = rows.flatMap(r => r.values as number[]), y = scaleY(Math.min(...vs), Math.max(...vs), bottom - S, top + S * 0.6, m.y, false), lw = Math.min(W0 * 0.36, Math.max(...rows.map(r => W(r.name + compact(Math.max(...vs)), S))) + S * 2), xa = pad + lw, xb = W0 - pad - lw;
      out += text(xa, top - S * 0.5, keys[0], { size: S * 1.05, anchor: 'middle', fill: 'var(--text)', weight: 600 }) + text(xb, top - S * 0.5, keys[1], { size: S * 1.05, anchor: 'middle', fill: 'var(--text)', weight: 600 }) + [xa, xb].map(q => `<line x1="${f(q)}" x2="${f(q)}" y1="${f(top)}" y2="${f(bottom)}" stroke="var(--line)"/>`).join('');
      const spread = (k: 0 | 1) => { const L = rows.map((r, i) => ({ i, y: y(r.values[k]!) })).sort((a, b) => a.y - b.y); for (let i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + S * 1.18); for (let i = L.length - 1, lim = bottom; i >= 0; i--) { L[i].y = Math.min(L[i].y, lim); lim = L[i].y - S * 1.18; } return new Map(L.map(l => [l.i, l.y])); }, A = spread(0), B = spread(1);
      rows.forEach((r, i) => { const c = r.color ?? pal[i % pal.length], [p, q] = r.values as number[]; out += `<line x1="${f(xa)}" y1="${f(y(p))}" x2="${f(xb)}" y2="${f(y(q))}" stroke="${c}" stroke-width="2"${tip([r.name, `${keys[0]}: ${val(p, m.y)}`, `${keys[1]}: ${val(q, m.y)}`])}/><circle cx="${f(xa)}" cy="${f(y(p))}" r="4" fill="${c}"/><circle cx="${f(xb)}" cy="${f(y(q))}" r="4" fill="${c}"/>` + text(xa - S * 0.8, A.get(i)! + S * 0.34, clip(`${r.name} ${compact(p, m.y.decimals)}`, S, lw - S), { size: S, anchor: 'end', fill: 'var(--text)' }) + text(xb + S * 0.8, B.get(i)! + S * 0.34, clip(`${compact(q, m.y.decimals)} ${r.name}`, S, lw - S), { size: S, fill: 'var(--text)' }); });
    }
  } else if (m.type === 'interval') {
    const rows = (m.rows ?? []).filter(r => r.values[0] !== null); if (!rows.length) none(); else {
      unitLine(m.y, '. Dot: estimate. Bar: published uncertainty interval'); const vs = rows.flatMap(r => r.values.filter((v): v is number => v !== null)), lw = Math.min(W0 * 0.38, Math.max(...rows.map(r => W(r.name, S))) + S * 0.8) + pad, x1 = W0 - pad - S * 1.5, y1 = bottom - S * 1.7;
      const x: any = m.y.log && Math.min(...vs) > 0 ? scaleLog().domain([Math.min(...vs) * 0.9, Math.max(...vs) * 1.1]).range([lw, x1]) : scaleLinear().domain([Math.min(0, ...vs), Math.max(...vs)]).nice(5).range([lw, x1]);
      let lx = -1e9; for (const t of m.y.log ? logTicks(x, 6) : x.ticks(Math.max(3, Math.floor((x1 - lw) / (S * 7))))) { out += `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${f(top)}" y2="${f(y1)}" stroke="var(--line)"/>`; if (x(t) - lx > S * 3.6) { out += text(x(t), y1 + S * 1.4, tick(t), { size: S * 0.92, anchor: 'middle' }); lx = x(t); } }
      const b = scaleBand<number>().domain(rows.map((_, i) => i)).range([top, y1]).padding(0.3);
      rows.forEach((r, i) => { const [v, lo, hi] = r.values as number[], c = r.color ?? pal[0], cy = b(i)! + b.bandwidth() / 2, h = Math.min(b.bandwidth(), S * 0.75); out += text(lw - S * 0.7, cy + S * 0.35, clip(r.name, S, lw - S * 0.7), { size: Math.min(S, b.bandwidth() * 1.3), anchor: 'end', fill: 'var(--text)' }) + (lo != null && hi != null ? `<rect x="${f(x(lo))}" y="${f(cy - h / 2)}" width="${f(Math.max(1, x(hi) - x(lo)))}" height="${f(h)}" rx="${f(h / 2)}" fill="${c}" fill-opacity="0.28"/>` : '') + `<circle cx="${f(x(v))}" cy="${f(cy)}" r="${f(Math.max(3.4, h * 0.5))}" fill="${c}" stroke="var(--surface)" stroke-width="1.5"/><rect x="${f(lw)}" y="${f(b(i)!)}" width="${f(x1 - lw)}" height="${f(b.bandwidth())}" fill="transparent"${tip([r.name, val(v, m.y), ...(lo != null && hi != null ? [`Interval ${compact(lo, m.y.decimals)} to ${compact(hi, m.y.decimals)}`] : ['No published interval'])])}/>`; });
    }
  } else if (m.type === 'pyramid') {
    // rows: [male, female, compared male, compared female], youngest first
    const rows = m.rows ?? []; if (!rows.length) none(); else {
      const ks = m.keys ?? ['Men and boys', 'Women and girls'], cmp = rows.some(r => r.values[2] != null), all = rows.flatMap(r => r.values.filter((v): v is number => v != null)), mx = Math.max(...all); unitLine(m.y, cmp ? `. Outline: ${ks[2] ?? 'comparison'}` : ''); top += S * 1.5;
      const y1 = bottom - S * 1.7, mid = W0 / 2, g = S * 2.6, half = mid - g - pad - S * 1.2, sc = scaleLinear().domain([0, m.yMax ?? mx]).nice(4).range([0, half]), b = scaleBand<number>().domain(rows.map((_, i) => i)).range([y1, top]).padding(0.14);
      out += text(mid - g - half / 2, top - S * 0.6, ks[0], { size: S * 1.02, anchor: 'middle', fill: 'var(--text)', weight: 560 }) + text(mid + g + half / 2, top - S * 0.6, ks[1], { size: S * 1.02, anchor: 'middle', fill: 'var(--text)', weight: 560 });
      for (const t of sc.ticks(3)) for (const d of [-1, 1]) { const q = mid + d * (g + sc(t)); out += `<line x1="${f(q)}" x2="${f(q)}" y1="${f(top)}" y2="${f(y1)}" stroke="var(--line)"/>` + (t || d > 0 ? text(q, y1 + S * 1.4, tick(t), { size: S * 0.9, anchor: 'middle' }) : text(q, y1 + S * 1.4, '0', { size: S * 0.9, anchor: 'middle' })); }
      rows.forEach((r, i) => { const [a, c, a2, c2] = r.values, y = b(i)!, h = b.bandwidth(); out += text(mid, y + h / 2 + S * 0.32, r.name, { size: Math.min(S * 0.95, h * 1.05), anchor: 'middle' });
        ([[-1, a, a2, 'var(--s5)', ks[0]], [1, c, c2, 'var(--s1)', ks[1]]] as [number, number | null, number | null | undefined, string, string][]).forEach(([d, v, w, col, n]) => { if (v == null) return; const L = sc(v), X = d < 0 ? mid - g - L : mid + g; out += `<rect x="${f(X)}" y="${f(y)}" width="${f(Math.max(0.5, L))}" height="${f(h)}" rx="2" fill="${col}"${tip([`${n}, ages ${r.name}`, val(v, m.y), ...(w != null ? [`${ks[2] ?? 'Comparison'}: ${val(w, m.y)}`] : [])])}/>`; if (w != null) { const l = sc(w); out += `<path d="M${f(mid + d * g)} ${f(y - b.step() * 0.07)}H${f(mid + d * (g + l))}V${f(y + h + b.step() * 0.07)}H${f(mid + d * g)}" fill="none" stroke="var(--text)" stroke-width="1.3" pointer-events="none"/>`; } }); });
    }
  }
  const label = `${m.title ?? m.y.label}. ${m.subtitle ?? ''}`.trim();
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}" role="img" aria-label="${esc(label)}" font-family="'IBM Plex Sans Variable','Helvetica Neue',Arial,sans-serif">${o.frame ? `<rect width="${W0}" height="${H0}" fill="var(--surface)"/>` : ''}${out}</svg>`, hover, colors };
}
/** Height that keeps marks readable for a given width and amount of data. */
export function idealHeight(m: ChartModel, w: number): number {
  const n = (m.rows ?? []).length, k = m.keys?.length ?? 1;
  if (m.type === 'bar') return 110 + n * 24; if (m.type === 'stacked') return 150 + n * 30; if (m.type === 'grouped') return 130 + n * Math.max(30, 17 * k); if (m.type === 'heatmap') return 170 + n * 26; if (m.type === 'box') return 120 + (m.groups?.length ?? 1) * 46;
  if (m.type === 'interval') return 120 + n * 26; if (m.type === 'pyramid') return Math.max(420, Math.min(620, w * 0.72)); if (m.type === 'slope') return Math.max(380, 130 + n * 26); if (m.type === 'small') { const c = Math.max(1, Math.min(m.series!.length, Math.floor(w / 190))); return 60 + Math.ceil(m.series!.length / c) * 170; }
  // On phones the legend takes several lines, so the plot needs extra height below it.
  const lg = w < 520 ? new Set((m.dots ?? []).map(d => d.group).filter(Boolean)).size * 20 : 0;
  return lg + Math.round(Math.max(320, Math.min(500, w * (w < 520 ? 0.95 : 0.52))));
}
/** The same numbers as a table, for screen readers, copying and checking. */
export function chartTable(m: ChartModel): { head: string[]; rows: (string | number | null)[][] } {
  if (m.series) { const ys = [...new Set(m.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b), maps = m.series.map(s => new Map(s.pts)); const bs = m.series.map(s => (s.band?.length ? new Map(s.band.map(b => [b[0], b])) : null)); return { head: ['Year', ...m.series.flatMap((s, i) => [s.name, ...(bs[i] ? [`${s.name}, low`, `${s.name}, high`] : [])])], rows: ys.map(y => [y, ...maps.flatMap((q, i) => [q.get(y) ?? null, ...(bs[i] ? [bs[i]!.get(y)?.[1] ?? null, bs[i]!.get(y)?.[2] ?? null] : [])])]) }; }
  if (m.type === 'interval') return { head: ['Name', m.y.label, 'Low', 'High'], rows: (m.rows ?? []).map(r => [r.name, ...r.values]) };
  if (m.type === 'pyramid') { const ks = m.keys ?? ['Men and boys', 'Women and girls'], n = Math.max(...(m.rows ?? []).map(r => r.values.length), 0); return { head: ['Age', ks[0], ks[1], ...(n > 2 ? [`${ks[2]}, ${ks[0].toLowerCase()}`, `${ks[2]}, ${ks[1].toLowerCase()}`] : [])], rows: (m.rows ?? []).map(r => [r.name, ...r.values]) }; }
  if (m.dots) return { head: ['Name', m.x!.label, m.y.label, ...(m.type === 'bubble' ? ['Population'] : []), ...(m.dots.some(d => d.group) ? ['Group'] : [])], rows: m.dots.map(d => [d.name, d.x, d.y, ...(m.type === 'bubble' ? [d.r ?? null] : []), ...(m.dots!.some(q => q.group) ? [d.group ?? ''] : [])]) };
  if (m.groups) return { head: ['Group', 'Name', m.y.label], rows: m.groups.flatMap(g => g.values.map(v => [g.name, v.name, v.v])) };
  return { head: ['Name', ...(m.keys?.length ? m.keys.map(k => k || m.y.label) : [m.y.label])], rows: (m.rows ?? []).map(r => [r.name, ...r.values]) };
}
