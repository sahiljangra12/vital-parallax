import { describe, expect, it } from 'vitest'; import R from './reference.json'; import * as S from '@/lib/stats';
const c = (a: number, b: number, d = 9) => expect(a).toBeCloseTo(b, d);
describe('against SciPy and NumPy', () => {
  it('mean, variance and quantiles', () => { c(S.mean(R.x), R.mean); c(S.variance(R.x), R.var); [0.1, 0.25, 0.5, 0.9].forEach((p, i) => c(S.quantile(R.x, p), R.q[i])); });
  it('correlations and interval', () => { const p = S.pearson(R.x, R.y); c(p.r, R.pearson); c(p.lo, R.lo, 6); c(p.hi, R.hi, 6); c(S.spearman(R.x, R.y).r, R.spearman); });
  it('regression with HC3 errors', () => { const r = S.ols(R.y, [R.x, R.z]); r.coef.forEach((v, i) => c(v, R.coef[i], 8)); r.se.forEach((v, i) => c(v, R.se[i], 8)); c(r.r2, R.r2, 8); });
  it('t distribution', () => { for (const [t, d, p] of R.t) c(S.tTwoSided(t, d), p, 9); for (const [p, d, q] of R.tq) c(S.tQuantile(p, d), q, 6); });
});
describe('refuses what is not defined', () => {
  const T = (f: () => unknown) => expect(f).toThrow(S.StatError);
  it('empty, constant, short and singular input', () => { T(() => S.mean([])); T(() => S.variance([1])); T(() => S.pearson([1, 1, 1, 1], [1, 2, 3, 4])); T(() => S.pearson([1, 2], [1, 2])); T(() => S.pearson([1, 2, 3, 4], [1, 2, 3])); T(() => S.ols(R.y, [R.x, R.x.map(v => 2 * v)])); T(() => S.ols([1, 2, 3], [[1, 2, 3]])); T(() => S.ols(R.y, [R.x.map(() => 5)])); });
  it('growth and index of zero or negative values', () => { T(() => S.cagr(0, 5, 3)); T(() => S.cagr(-2, 5, 3)); T(() => S.cagr(2, 5, 0)); T(() => S.indexTo([[2000, 0], [2001, 3]], 2000)); T(() => S.indexTo([[2000, 1]], 1999)); });
  it('worked examples', () => { c(S.cagr(100, 200, 10), 7.177346253629313); expect(S.indexTo([[2000, 50], [2001, 75]], 2000)).toEqual([[2000, 100], [2001, 150]]); expect(S.ranks([3, 1, 3, 2])).toEqual([3.5, 1, 3.5, 2]); });
});
