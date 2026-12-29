import type { Kind } from './types';
const nf = (d: number, min = d) => new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: d });
const minus = (s: string) => s.replace('-', '−');
export function num(v: number | null | undefined, d = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'No data';
  if (v !== 0 && Math.abs(v) < 0.5 * 10 ** -d) return minus(new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 }).format(v));
  return minus(nf(d).format(v));
}
/** Short form for axes and tiles: 1.45 billion, 27.4 trillion. */
export function compact(v: number, d = 1): string {
  const a = Math.abs(v);
  for (const [n, w] of [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million']] as const) if (a >= n) return minus(nf(a / n < 10 ? 2 : 1, 0).format(v / n)) + w;
  return num(v, a >= 1000 ? 0 : d);
}
export function tick(v: number): string {
  const a = Math.abs(v);
  for (const [n, w] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e4, 'K']] as const) if (a >= n) { const m = n === 1e4 ? 1e3 : n; return minus(new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(v / m)) + w; }
  return minus(new Intl.NumberFormat('en-US', { maximumFractionDigits: 6, maximumSignificantDigits: 6 }).format(v));
}
export const isMoney = (k: Kind) => k.startsWith('money');
export const isPercent = (unit: string) => /^%/.test(unit);
/** Value with its unit, as read in a sentence or a tile. */
export function withUnit(v: number | null | undefined, unit: string, kind: Kind, d = 1, short = true): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'No data';
  const n = short ? compact(v, d) : num(v, d);
  if (isMoney(kind)) return (v < 0 ? '−$' : '$') + n.replace('−', '');
  if (isPercent(unit)) return `${n}%`;
  return kind === 'index' ? n : `${n} ${unit}`;
}
export const slugDate = (iso: string) => new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'America/New_York' }).format(new Date(iso));
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Change between two observations. Units that are already percentages change by percentage points, never by "percent". */
export function change(now: number, before: number, unit: string, kind: Kind) {
  const abs = now - before;
  const points = isPercent(unit) || kind === 'growth';
  const pct = !points && kind !== 'balance' && kind !== 'index' && before > 0 ? (abs / before) * 100 : null;
  return { abs, pct, points };
}
export function changeText(now: number, before: number, unit: string, kind: Kind, d = 1): string {
  const c = change(now, before, unit, kind), sign = (x: number) => (x > 0 ? '+' : '');
  if (c.points) return `${sign(c.abs)}${num(c.abs, Math.max(d, 1))} points`;
  if (c.pct !== null) return `${sign(c.pct)}${num(c.pct, 1)}%`;
  return `${sign(c.abs)}${num(c.abs, d)}`;
}
