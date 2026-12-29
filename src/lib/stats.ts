/** Statistics used in the browser. Checked against SciPy reference values in tests/scientific. */
export class StatError extends Error {}
const need = (x: number[], n: number, what: string) => { if (x.length < n) throw new StatError(`${what} needs at least ${n} observations; there are ${x.length}.`); };
export const sum = (x: number[]) => { let s = 0, c = 0; for (const v of x) { const y = v - c, t = s + y; c = t - s - y; s = t; } return s; };
export const mean = (x: number[]) => { need(x, 1, 'A mean'); return sum(x) / x.length; };
export const variance = (x: number[]) => { need(x, 2, 'A variance'); const m = mean(x); return sum(x.map(v => (v - m) ** 2)) / (x.length - 1); };
export const sd = (x: number[]) => Math.sqrt(variance(x));
/** Linear interpolation between order statistics (type 7, the default in R and NumPy). */
export function quantile(x: number[], p: number) { need(x, 1, 'A quantile'); const s = [...x].sort((a, b) => a - b), h = (s.length - 1) * p, i = Math.floor(h); return s[i] + (h - i) * ((s[i + 1] ?? s[i]) - s[i]); }
export const median = (x: number[]) => quantile(x, 0.5);
export function cagr(a: number, b: number, years: number) {
  if (years <= 0) throw new StatError('A growth rate needs two different years.');
  if (a <= 0 || b <= 0) throw new StatError('Compound growth is not defined for zero or negative values.');
  return ((b / a) ** (1 / years) - 1) * 100;
}
export function indexTo(pts: [number, number][], base: number): [number, number][] {
  const b = pts.find(p => p[0] === base)?.[1];
  if (b === undefined) throw new StatError(`There is no observation in the base year ${base}.`);
  if (b <= 0) throw new StatError('An index needs a positive base value.');
  return pts.map(([y, v]) => [y, (v / b) * 100]);
}
function lgamma(z: number): number {
  const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lgamma(1 - z);
  z -= 1; let x = 0.99999999999980993; g.forEach((v, i) => { x += v / (z + i + 1); });
  const t = z + 7.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
/** Regularised incomplete beta function by continued fraction. */
function ibeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0; if (x >= 1) return 1;
  if (x > (a + 1) / (a + b + 2)) return 1 - ibeta(1 - x, b, a);
  const front = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)) / a, tiny = 1e-300;
  let f = 1, c = 1, d = 0;
  for (let i = 0; i <= 400; i++) {
    const m = i >> 1, n = i === 0 ? 1 : i % 2 === 0 ? (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m)) : -((a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1));
    d = 1 + n * d; if (Math.abs(d) < tiny) d = tiny; d = 1 / d; c = 1 + n / c; if (Math.abs(c) < tiny) c = tiny;
    f *= c * d; if (Math.abs(1 - c * d) < 1e-14) break;
  }
  return front * (f - 1);
}
export const tTwoSided = (t: number, df: number) => ibeta(df / (df + t * t), df / 2, 0.5);
export function tQuantile(p: number, df: number) { let lo = 0, hi = 1e4; const a = 2 * (1 - p); for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; tTwoSided(m, df) > a ? (lo = m) : (hi = m); } return (lo + hi) / 2; }
export function pearson(x: number[], y: number[]) {
  if (x.length !== y.length) throw new StatError('The two variables have different lengths.');
  need(x, 4, 'A correlation');
  const mx = mean(x), my = mean(y), sxx = sum(x.map(v => (v - mx) ** 2)), syy = sum(y.map(v => (v - my) ** 2));
  if (sxx === 0 || syy === 0) throw new StatError('One of the variables is constant, so a correlation is not defined.');
  const r = Math.max(-1, Math.min(1, sum(x.map((v, i) => (v - mx) * (y[i] - my))) / Math.sqrt(sxx * syy))), n = x.length;
  const z = Math.atanh(Math.min(0.999999999, Math.max(-0.999999999, r))), se = 1.959963984540054 / Math.sqrt(n - 3);
  return { r, n, lo: Math.tanh(z - se), hi: Math.tanh(z + se) };
}
export function ranks(x: number[]) { const o = x.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]), r = Array(x.length).fill(0); for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r as number[]; }
export const spearman = (x: number[], y: number[]) => pearson(ranks(x), ranks(y));
function invert(a: number[][]) {
  const n = a.length, m = a.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-10) throw new StatError('The explanatory variables are perfectly related to each other, so their effects cannot be separated.');
    [m[c], m[p]] = [m[p], m[c]]; const d = m[c][c]; m[c] = m[c].map(v => v / d);
    for (let r = 0; r < n; r++) if (r !== c) { const f = m[r][c]; m[r] = m[r].map((v, k) => v - f * m[c][k]); }
  }
  return m.map(r => r.slice(n));
}
/** Ordinary least squares with an intercept and HC3 robust standard errors. X is a list of columns. */
export function ols(y: number[], X: number[][]) {
  const n = y.length, k = X.length + 1; need(y, Math.max(10, 5 * k), 'A regression');
  const mu = X.map(mean), s = X.map(sd); if (s.some(v => v === 0)) throw new StatError('An explanatory variable is constant.');
  const Z = y.map((_, i) => [1, ...X.map((c, j) => (c[i] - mu[j]) / s[j])]); // standardise for a stable inverse
  const A = Array.from({ length: k }, (_, a) => Array.from({ length: k }, (_, b) => sum(Z.map(r => r[a] * r[b]))));
  const inv = invert(A), xty = Array.from({ length: k }, (_, a) => sum(Z.map((r, i) => r[a] * y[i]))), b = inv.map(r => sum(r.map((v, j) => v * xty[j])));
  const fit = Z.map(r => sum(r.map((v, j) => v * b[j]))), e = y.map((v, i) => v - fit[i]), my = mean(y), tss = sum(y.map(v => (v - my) ** 2));
  if (tss === 0) throw new StatError('The outcome is constant.');
  const h = Z.map(r => sum(r.map((v, a) => v * sum(inv[a].map((w, c) => w * r[c])))));
  const M = A.map((r, a) => r.map((_, c) => sum(Z.map((q, i) => (q[a] * q[c] * e[i] ** 2) / (1 - Math.min(h[i], 0.9999)) ** 2))));
  const mul = (p: number[][], q: number[][]) => p.map(r => q[0].map((_, j) => sum(r.map((v, i) => v * q[i][j]))));
  const V = mul(mul(inv, M), inv), T = Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === 0 ? (j === 0 ? 1 : -mu[j - 1] / s[j - 1]) : i === j ? 1 / s[i - 1] : 0)));
  const coef = T.map(r => sum(r.map((v, j) => v * b[j]))), W = mul(mul(T, V), T[0].map((_, j) => T.map(r => r[j]))), df = n - k, q = tQuantile(0.975, df), rss = sum(e.map(v => v * v));
  return { n, df, coef, se: W.map((r, i) => Math.sqrt(r[i])), ci: coef.map((c, i) => [c - q * Math.sqrt(W[i][i]), c + q * Math.sqrt(W[i][i])] as [number, number]), r2: 1 - rss / tss, fitted: fit, resid: e };
}
/** Lag-1 autocorrelation of residuals; near 1 means the yearly observations repeat each other. */
export function lag1(e: number[]) { const m = mean(e), d = sum(e.map(v => (v - m) ** 2)); return d === 0 ? 0 : sum(e.slice(1).map((v, i) => (v - m) * (e[i] - m))) / d; }
export function linearTrend(pts: [number, number][]) { need(pts.map(p => p[1]), 8, 'A trend'); const r = ols(pts.map(p => p[1]), [pts.map(p => p[0])]); return { slope: r.coef[1], r2: r.r2, rho: lag1(r.resid), n: r.n }; }
export function describe(x: number[]) { return { n: x.length, mean: mean(x), sd: x.length > 1 ? sd(x) : NaN, variance: x.length > 1 ? variance(x) : NaN, min: Math.min(...x), q1: quantile(x, 0.25), median: median(x), q3: quantile(x, 0.75), max: Math.max(...x) }; }
