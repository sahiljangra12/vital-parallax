import { quantile } from './stats';
import { tick } from './format';
export type Method = 'quantile' | 'equal' | 'continuous' | 'log' | 'diverging';
export interface Scale { method: Method; color: (v: number) => string; breaks: number[]; colors: string[]; lo: number; hi: number; note: string }
const SEQ = ['var(--q0)', 'var(--q1)', 'var(--q2)', 'var(--q3)', 'var(--q4)', 'var(--q5)', 'var(--q6)'];
const DIV = ['var(--d0)', 'var(--d1)', 'var(--d2)', 'var(--d3)', 'var(--d4)', 'var(--d5)', 'var(--d6)'];
export const METHODS: Record<Method, string> = { quantile: 'Quantile', equal: 'Equal intervals', continuous: 'Continuous', log: 'Logarithmic', diverging: 'Diverging' };
/** Which methods make sense for these values. The interface disables the others and says why. */
export function valid(m: Method, vals: number[], center?: number): string | null {
  if (m === 'log' && vals.some(v => v <= 0)) return 'A logarithmic scale needs values above zero.';
  if (m === 'diverging' && center === undefined) return 'This indicator has no natural midpoint to diverge from.';
  if (m === 'diverging' && !(vals.some(v => v < center!) && vals.some(v => v > center!))) return 'All values lie on one side of the midpoint.';
  return null;
}
const nice = (lo: number, hi: number, n: number) => Array.from({ length: n - 1 }, (_, i) => lo + ((hi - lo) * (i + 1)) / n);
const dedupe = (b: number[]) => b.filter((v, i) => i === 0 || v > b[i - 1]);
export function classify(vals: number[], m: Method, center = 0): Scale {
  if (!vals.length) return { method: m, color: () => SEQ[0], breaks: [], colors: [SEQ[0]], lo: 0, hi: 0, note: 'No data' };
  const lo = Math.min(...vals), hi = Math.max(...vals), why = valid(m, vals, center);
  if (why) m = 'quantile';
  let breaks: number[], colors = SEQ, note: string;
  if (m === 'equal') { breaks = nice(lo, hi, 7); note = 'Seven classes of equal width.'; }
  else if (m === 'log') { const a = Math.log10(lo), b = Math.log10(hi); breaks = nice(a, b, 7).map(v => 10 ** v); note = 'Seven classes of equal width on a logarithmic scale.'; }
  else if (m === 'diverging') {
    // Outer breaks come from the 90th percentile of distance to the midpoint, so one extreme does not flatten the map.
    const d = quantile(vals.map(v => Math.abs(v - center)), 0.9) || 1;
    breaks = [-0.75, -0.4, -0.08, 0.08, 0.4, 0.75].map(k => center + k * d); colors = DIV; note = `Classes spread out from ${tick(center)}. Orange is below, blue is above.`;
  } else if (m === 'continuous') { breaks = nice(lo, hi, 7); note = 'Colour follows the value without steps.'; }
  else { breaks = dedupe([1, 2, 3, 4, 5, 6].map(i => quantile(vals, i / 7))); colors = breaks.length < 6 ? SEQ.slice(0, breaks.length + 1) : SEQ; note = 'Each colour holds about the same number of countries.'; }
  const step = (v: number) => { let i = 0; while (i < breaks.length && v >= breaks[i]) i++; return colors[Math.min(i, colors.length - 1)]; };
  const cont = (v: number) => {
    const t = hi === lo ? 0 : Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 6, i = Math.min(5, Math.floor(t));
    return `color-mix(in oklab, ${SEQ[i + 1]} ${Math.round((t - i) * 100)}%, ${SEQ[i]})`;
  };
  return { method: m, color: m === 'continuous' ? cont : step, breaks, colors, lo, hi, note };
}
/** Natural reference value for a diverging scale, where one exists. */
export function centerOf(kind: string, unit: string): number | undefined {
  if (kind === 'growth' || kind === 'balance') return 0;
  if (/1 = parity/.test(unit)) return 1;
  if (/= 100\)/.test(unit)) return 100;
  return undefined;
}
