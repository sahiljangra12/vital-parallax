/** Summary measures of inequality across ranked, equally sized groups. References: Wagstaff et al. 1991; Mackenbach and Kunst 1997. */
export interface Gap { absolute: number; ratio: number | null; slope: number; relativeSlope: number | null; concentration: number | null; mean: number }
export function gaps(v: number[]): Gap {
  if (v.length < 2 || v.some(x => !Number.isFinite(x))) throw new Error('Every group needs a value.');
  const n = v.length, r = v.map((_, i) => (i + 0.5) / n), m = v.reduce((a, b) => a + b, 0) / n, rm = 0.5, cov = v.reduce((a, x, i) => a + (x - m) * (r[i] - rm), 0) / n, vr = r.reduce((a, x) => a + (x - rm) ** 2, 0) / n, slope = cov / vr;
  return { absolute: v[n - 1] - v[0], ratio: v[0] > 0 ? v[n - 1] / v[0] : null, slope, relativeSlope: m > 0 ? slope / m : null, concentration: m > 0 ? (2 * cov) / m : null, mean: m };
}
