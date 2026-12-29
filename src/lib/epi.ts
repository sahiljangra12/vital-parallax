/** Population-level measures with intervals. Every function checks its inputs and refuses impossible ones. References are in docs/BIOSTATISTICS.md. */
export class InputError extends Error {}
const Z = 1.959963984540054;
const whole = (n: string, v: number) => { if (!Number.isFinite(v) || v < 0) throw new InputError(`${n} must be zero or more.`); };
const denom = (n: string, v: number) => { if (!Number.isFinite(v) || v <= 0) throw new InputError(`${n} must be above zero.`); };
export interface Est { value: number; low: number; high: number }
/** Wilson score interval for a proportion. Stays between 0 and 1 even for small samples. */
export function proportion(x: number, n: number): Est { whole('The number of cases', x); denom('The number of people', n); if (x > n) throw new InputError('There cannot be more cases than people.'); const p = x / n, d = 1 + Z ** 2 / n, c = (p + Z ** 2 / (2 * n)) / d, h = (Z * Math.sqrt((p * (1 - p)) / n + Z ** 2 / (4 * n * n))) / d; return { value: p, low: Math.max(0, c - h), high: Math.min(1, c + h) }; }
/** Rate per person-time, interval on the log scale from the Poisson variance. */
export function rate(x: number, t: number): Est { whole('The number of events', x); denom('Person-time', t); if (x === 0) return { value: 0, low: 0, high: -Math.log(0.025) / t }; const r = x / t, s = Math.exp(Z / Math.sqrt(x)); return { value: r, low: r / s, high: r * s }; }
const cells = (a: number, n1: number, c: number, n0: number) => { for (const [n, v] of [['Cases in group 1', a], ['Cases in group 2', c]] as const) whole(n, v); denom('Group 1', n1); denom('Group 2', n0); if (a > n1 || c > n0) throw new InputError('There cannot be more cases than people in a group.'); };
/** Risk ratio with the usual log interval (Katz). */
export function riskRatio(a: number, n1: number, c: number, n0: number): Est { cells(a, n1, c, n0); if (!a || !c) throw new InputError('A ratio needs at least one case in each group.'); const v = a / n1 / (c / n0), s = Math.sqrt(1 / a - 1 / n1 + 1 / c - 1 / n0); return { value: v, low: v * Math.exp(-Z * s), high: v * Math.exp(Z * s) }; }
/** Difference between two risks (Wald). */
export function riskDifference(a: number, n1: number, c: number, n0: number): Est { cells(a, n1, c, n0); const p = a / n1, q = c / n0, s = Math.sqrt((p * (1 - p)) / n1 + (q * (1 - q)) / n0); return { value: p - q, low: p - q - Z * s, high: p - q + Z * s }; }
/** Odds ratio with the Woolf interval. */
export function oddsRatio(a: number, n1: number, c: number, n0: number): Est { cells(a, n1, c, n0); const b = n1 - a, d = n0 - c; if (!a || !b || !c || !d) throw new InputError('An odds ratio needs people with and without the outcome in both groups.'); const v = (a * d) / (b * c), s = Math.sqrt(1 / a + 1 / b + 1 / c + 1 / d); return { value: v, low: v * Math.exp(-Z * s), high: v * Math.exp(Z * s) }; }
export function rateRatio(x1: number, t1: number, x0: number, t0: number): Est { whole('Events in group 1', x1); whole('Events in group 2', x0); denom('Person-time in group 1', t1); denom('Person-time in group 2', t0); if (!x1 || !x0) throw new InputError('A ratio needs at least one event in each group.'); const v = x1 / t1 / (x0 / t0), s = Math.sqrt(1 / x1 + 1 / x0); return { value: v, low: v * Math.exp(-Z * s), high: v * Math.exp(Z * s) }; }
/** Two different ways to say how a percentage moved. */
export function change(before: number, after: number) { if (![before, after].every(Number.isFinite)) throw new InputError('Enter two numbers.'); return { points: after - before, percent: before === 0 ? null : ((after - before) / before) * 100 }; }
export interface Stratum { deaths: number; people: number; weight: number }
/** Direct age standardization: age-specific rates averaged with the weights of a standard population. */
export function standardize(s: Stratum[]): { crude: number; adjusted: Est } { if (s.length < 2) throw new InputError('Use at least two age groups.'); for (const g of s) { whole('Deaths', g.deaths); denom('People', g.people); whole('A weight', g.weight); if (g.deaths > g.people) throw new InputError('There cannot be more deaths than people in an age group.'); } const W = s.reduce((a, g) => a + g.weight, 0); denom('The sum of the weights', W); const r = s.reduce((a, g) => a + (g.weight / W) * (g.deaths / g.people), 0), v = s.reduce((a, g) => a + (g.weight / W) ** 2 * (g.deaths / g.people ** 2), 0), h = Z * Math.sqrt(v); return { crude: s.reduce((a, g) => a + g.deaths, 0) / s.reduce((a, g) => a + g.people, 0), adjusted: { value: r, low: Math.max(0, r - h), high: r + h } }; }
/** Average weighted by population. A missing value is left out together with its weight. It never counts as zero. */
export function weightedMean(v: (number | null)[], w: (number | null)[]): { value: number; used: number; missing: number; covered: number } { if (v.length !== w.length || !v.length) throw new InputError('Every value needs a population.'); let s = 0, W = 0, all = 0, used = 0; v.forEach((x, i) => { const q = w[i]; if (q === null || !Number.isFinite(q) || q < 0) throw new InputError('Every population must be zero or more.'); all += q; if (x === null) return; if (!Number.isFinite(x)) throw new InputError('Values must be numbers.'); s += x * q; W += q; used++; }); denom('The population with a value', W); return { value: s / W, used, missing: v.length - used, covered: W / all }; }
/** Standard populations. WHO World Standard 2000–2025 (Ahmad et al. 2001) and European Standard Population 2013 (Eurostat), by five-year age group from 0–4, last group open. */
export const STANDARDS = {
  who: { name: 'WHO World Standard', w: [8.86, 8.69, 8.6, 8.47, 8.22, 7.93, 7.61, 7.15, 6.59, 6.04, 5.37, 4.55, 3.72, 2.96, 2.21, 1.52, 0.91, 0.635] },
  esp: { name: 'European Standard Population 2013', w: [5000, 5500, 5500, 5500, 6000, 6000, 6500, 7000, 7000, 7000, 7000, 6500, 6000, 5500, 5000, 4000, 2500, 2500] },
};
