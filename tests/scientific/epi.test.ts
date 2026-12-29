/** Biostatistics against SciPy (epi.json), and inputs that must be refused. verify.R repeats the same values in R. */
import { describe, expect, it } from 'vitest'; import X from './epi.json'; import * as E from '@/lib/epi'; import { gaps } from '@/lib/equity';
const T = (e: E.Est) => [e.value, e.low, e.high], near = (a: number[], b: number[]) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThanOrEqual(Math.max(1e-12, Math.abs(b[i]) * 1e-9))), no = (f: () => unknown) => expect(f).toThrow(E.InputError);
describe('agrees with SciPy', () => {
  it('proportion, risk ratio, odds ratio and risk difference', () => { for (const t of X.two) { const [a, n1, c, n0] = t.in; near(T(E.proportion(a, n1)), t.wilson); near(T(E.riskRatio(a, n1, c, n0)), t.rr); near(T(E.oddsRatio(a, n1, c, n0)), t.or); near(T(E.riskDifference(a, n1, c, n0)), t.rd); } });
  it('rate ratio', () => { for (const t of X.rates) near(T(E.rateRatio(t.in[0], t.in[1], t.in[2], t.in[3])), t.irr); });
  it('age standardization', () => { for (const t of X.std) { const r = E.standardize(t.d.map((d, i) => ({ deaths: d, people: t.n[i], weight: t.w[i] }))); near([r.crude, ...T(r.adjusted)], [t.crude, ...t.adj]); } });
  it('weighted average leaves a missing value out with its population', () => { for (const t of X.wm) { const r = E.weightedMean(t.v, t.w); near([r.value], [t.value]); expect(r).toMatchObject({ used: 3, missing: 1 }); expect(r.covered).toBeCloseTo(1930 / 2020, 12); } });
  it('slope and concentration index', () => { for (const t of X.gap) { const g = gaps(t.y); near([g.slope, g.concentration!].map(v => v + 1), [t.slope, t.conc].map(v => v + 1)); } });
});
describe('meaning', () => {
  it('percentage points and percent change are kept apart', () => { expect(E.change(40, 50)).toEqual({ points: 10, percent: 25 }); expect(E.change(0, 5)).toEqual({ points: 5, percent: null }); });
  it('standardizing to a population’s own age mix gives back the crude rate', () => { const s = [[60, 40000], [45, 38000], [110, 18000], [200, 4000]].map(([d, n]) => ({ deaths: d, people: n, weight: n })), r = E.standardize(s); expect(r.adjusted.value).toBeCloseTo(r.crude, 14); });
  it('the paradox: lower rates at every age, higher crude rate', () => { const w = [26, 40, 26, 8], old = [10000, 20000, 30000, 40000], young = [40000, 35000, 20000, 5000], r = [0.001, 0.001, 0.006, 0.05], A = E.standardize(r.map((q, i) => ({ deaths: q * 0.8 * old[i], people: old[i], weight: w[i] }))), B = E.standardize(r.map((q, i) => ({ deaths: q * young[i], people: young[i], weight: w[i] }))); expect(A.crude).toBeGreaterThan(B.crude); expect(A.adjusted.value).toBeLessThan(B.adjusted.value); expect(A.adjusted.value / B.adjusted.value).toBeCloseTo(0.8, 10); });
  it('standard populations are complete', () => { expect(E.STANDARDS.esp.w.reduce((a, b) => a + b, 0)).toBe(100000); expect(Math.abs(E.STANDARDS.who.w.reduce((a, b) => a + b, 0) - 100)).toBeLessThan(0.1); expect(E.STANDARDS.who.w.length).toBe(18); });
});
describe('refuses invalid denominators and impossible counts', () => {
  it('zero or negative denominators', () => { no(() => E.proportion(1, 0)); no(() => E.rate(1, 0)); no(() => E.rate(1, -5)); no(() => E.riskRatio(1, 0, 1, 10)); no(() => E.rateRatio(1, 10, 1, 0)); no(() => E.standardize([{ deaths: 1, people: 0, weight: 1 }, { deaths: 1, people: 5, weight: 1 }])); no(() => E.weightedMean([1], [0])); });
  it('more cases than people, negatives and empty cells', () => { no(() => E.proportion(5, 4)); no(() => E.proportion(-1, 4)); no(() => E.riskRatio(0, 10, 1, 10)); no(() => E.oddsRatio(10, 10, 1, 10)); no(() => E.standardize([{ deaths: 9, people: 5, weight: 1 }, { deaths: 1, people: 5, weight: 1 }])); no(() => E.proportion(NaN, 4)); no(() => E.weightedMean([1, 2], [1])); no(() => E.change(NaN, 1)); });
});
