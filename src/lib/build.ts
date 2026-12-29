/** Turns a small, saveable specification into a chart model, and lists every reason to be careful with it. */
import type { Entity, IndicatorDoc, Meta, Pt } from './types';
import type { ChartModel, ChartType, Axis } from './chart';
import { PALETTES } from './chart';
import { at, band, interval, points } from './series';
import { indexTo, ols, StatError } from './stats';
export type Transform = 'level' | 'index' | 'growth' | 'person';
export interface Spec {
  v: 1; type: ChartType; ind: string[]; ent: string[]; from?: number; to?: number; year?: number; t?: Transform; base?: number; log?: boolean; logx?: boolean; title?: string; subtitle?: string;
  notes?: { x: number; text: string }[]; palette?: string; legend?: boolean; labels?: boolean; ymin?: number; ymax?: number; by?: 'region' | 'income' | 'none'; n?: number; order?: 'high' | 'low'; fit?: boolean; source?: boolean; aspect?: string;
}
export const TYPES: Record<ChartType, { name: string; ind: [number, number]; need: string; time: boolean }> = {
  line: { name: 'Line', ind: [1, 1], need: 'One indicator, any countries', time: true }, area: { name: 'Area', ind: [1, 1], need: 'One indicator, few countries', time: true }, small: { name: 'Small multiples', ind: [1, 1], need: 'One indicator, up to 12 countries', time: true },
  bar: { name: 'Ranking bars', ind: [1, 1], need: 'One indicator in one year', time: false }, grouped: { name: 'Grouped bars', ind: [1, 3], need: 'Two years, or indicators with the same unit', time: false }, stacked: { name: 'Composition', ind: [2, 6], need: 'Parts of one whole with the same unit', time: false },
  scatter: { name: 'Scatter', ind: [2, 2], need: 'Two indicators in one year', time: false }, bubble: { name: 'Bubble', ind: [2, 2], need: 'Two indicators, sized by population', time: false }, histogram: { name: 'Histogram', ind: [1, 1], need: 'One indicator, all countries', time: false }, box: { name: 'Box plot', ind: [1, 1], need: 'One indicator, grouped', time: false }, heatmap: { name: 'Heatmap', ind: [1, 1], need: 'One indicator across years', time: true }, slope: { name: 'Slope', ind: [1, 1], need: 'Two years compared', time: true }, interval: { name: 'Interval plot', ind: [1, 1], need: 'One indicator with published uncertainty', time: false }, pyramid: { name: 'Population pyramid', ind: [1, 1], need: 'One place in one year', time: false },
};
export const axis = (m: Meta | { title: string; unit: string; kind: any; decimals: number }, log = false): Axis => ({ label: m.title.replace(/ \((current|constant)[^)]*\)$/, ''), unit: m.unit, kind: m.kind, decimals: m.decimals, log });
export const sourceLine = (ms: Meta[], src: Record<string, string>) => { const by = [...new Map(ms.map(m => [m.source + m.release, m])).values()]; return `Source: ${by.map(m => `${src[m.source] ?? m.source} (${['wdi', 'hnp'].includes(m.source) ? `updated ${m.release}` : m.release})`).join('; ')}. Chart: VitalParallax.`; };
export const adjText = (a: string) => (a.startsWith('age-standardized: see') ? 'age-standardized by its source' : a.startsWith('age-standardized') ? `age-standardized to the ${a.split(': ')[1]}` : a === 'crude' ? 'crude, with no adjustment for age' : a === 'crude' ? 'crude' : a === 'n/a' ? 'not adjusted for age' : a.startsWith('period life table') ? `based on a ${a}`.replace(', adjusted', ' and adjusted') : { ratio: 'a ratio, with no adjustment for age', probability: 'a probability, so age mix plays no part', risk: 'a risk, so age mix plays no part' }[a] ?? a);
const EST: Record<string, string> = { modelled: 'Modelled estimates', survey: 'Survey estimates', admin: 'Official records', mixed: 'Surveys, records and models combined' };
/** What an exported chart must say about itself: who is counted, the age adjustment and how the value was made. */
export const aboutLine = (ms: Meta[]) => ms.slice(0, 3).map(m => `${ms.length > 1 ? m.title + ': ' : ''}${m.num}${/^None/.test(m.den) ? '' : `, divided by: ${m.den[0].toLowerCase() + m.den.slice(1)}`}. Values are ${adjText(m.adj)}. ${EST[m.est] ?? ''}${m.n_intervals ? ' with published uncertainty intervals' : ''}.`).join(' ') + ' Population statistics cannot tell a person their own risk.';
/** Why two indicators should not share one axis, or null when they can. */
export function clash(a: Meta, b: Meta): string | null {
  if (a.kind !== b.kind && a.kind.startsWith('money') && b.kind.startsWith('money')) return `${a.title} and ${b.title} use different price bases, so their levels cannot be compared.`;
  const std = (m: Meta) => /^age-standardized/.test(m.adj); if (a.adj !== b.adj && (std(a) || std(b))) return `${a.title} is ${adjText(a.adj)}, and ${b.title} is ${adjText(b.adj)}. Values with different age adjustment must not be compared side by side.`;
  if (a.unit !== b.unit) return `${a.title} is in ${a.unit}, and ${b.title} is in ${b.unit}. They cannot share one axis.`;
  return null;
}
const INC = ['High income', 'Upper middle income', 'Lower middle income', 'Low income', 'Not classified'];
export function build(s: Spec, docs: Record<string, IndicatorDoc>, ents: Map<string, Entity>, src: Record<string, string>): { model: ChartModel | null; warnings: string[]; error?: string } {
  const warnings: string[] = [], D = s.ind.map(i => docs[i]).filter(Boolean), T = TYPES[s.type], fail = (error: string) => ({ model: null, warnings, error });
  if (!T) return fail('Unknown chart type.'); if (!D.length) return fail('Choose an indicator.');
  if (D.length < T.ind[0]) return fail(`This chart needs ${T.ind[0]} indicators. ${T.need}.`);
  const M = D.map(d => d.meta), m = M[0], d = D[0], name = (c: string) => ents.get(c)?.name ?? c, E = s.ent.filter(c => ents.has(c)), eco = [...ents.values()].filter(e => e.type !== 'aggregate');
  const lo = Math.min(...M.map(x => x.first_year)), hi = Math.max(...M.map(x => x.last_year)), from = s.from ?? lo, to = s.to ?? hi; if (from > to) return fail('The first year is after the last year.');
  const all = [...M, ...(s.t === 'person' || s.type === 'bubble' ? [docs['population-total']?.meta].filter(Boolean) as Meta[] : [])], base: Partial<ChartModel> = { source: s.source === false ? undefined : sourceLine(all, src), about: aboutLine(M), colors: PALETTES[s.palette ?? 'standard'] ?? PALETTES.standard, legend: s.legend, labels: s.labels, yMin: s.ymin, yMax: s.ymax, annotations: s.notes, subtitle: s.subtitle };
  const notes: string[] = []; const caution = M.flatMap(x => ((x as any).cautions ?? []) as { entity: string; note: string }[]).filter(c => c.entity === '*' || E.includes(c.entity)); for (const c of caution) warnings.push(c.note);
  if (m.kind === 'money-nominal' && T.time && !['index', 'growth'].includes(s.t ?? '')) warnings.push('These are current prices, so part of any rise is inflation. Choose a constant-price indicator for real change.');
  if (m.id === 'maternal-mortality-national' && E.length > 1) warnings.push('Each country reports this by its own method, so levels are not comparable between countries.');
  if (E.some(c => ents.get(c)!.type === 'aggregate') && E.some(c => ents.get(c)!.type !== 'aggregate')) warnings.push('The selection mixes countries with groups of countries. Group values are the source’s own averages or totals.');
  const pop = docs['population-total'];
  let ax = axis(m, s.log);
  const get = (c: string): Pt[] => {
    let p = points(d.data[c], s.t === 'growth' ? from - 1 : from, to);
    if (s.t === 'person') p = p.flatMap(([y, v]) => { const n = at(pop?.data[c], y); return n ? [[y, v / n] as Pt] : []; });
    if (s.t === 'growth') p = p.flatMap(([y, v], i) => (i && y - p[i - 1][0] === 1 && p[i - 1][1] > 0 ? [[y, (v / p[i - 1][1] - 1) * 100] as Pt] : []));
    return p;
  };
  if (s.t === 'person') { if (m.kind !== 'count' && !(m.kind.startsWith('money') && false)) return fail('Per-person values need a total, such as a number of deaths. This indicator is already a rate or share.'); if (!pop) return fail('Loading population.'); ax = { ...ax, label: `${m.title} per person`, unit: m.kind === 'count' ? `${m.unit} per person` : m.unit, decimals: m.kind === 'count' ? 3 : 0, kind: m.kind === 'count' ? 'rate' : m.kind }; }
  if (s.t === 'growth') { if (['growth', 'balance'].includes(m.kind)) return fail('This indicator is already a rate of change or can be negative, so a further growth rate is not meaningful.'); if (m.unit.startsWith('%')) warnings.push('This shows the percentage change of a percentage. For most readers the change in percentage points is clearer.'); ax = { label: `Yearly change of ${m.title}`, unit: '% per year', kind: 'growth', decimals: 1 }; }
  if (s.type === 'line' || s.type === 'area' || s.type === 'small') {
    if (!E.length) return fail('Choose at least one country or region.');
    let list = E.slice(0, s.type === 'small' ? 12 : 8); if (E.length > list.length) warnings.push(`Only the first ${list.length} selections are drawn, because more lines are hard to tell apart.`);
    const missing = list.filter(c => !points(d.data[c], from, to).length); if (missing.length) warnings.push(`No observations in this period for ${missing.map(name).join(', ')}.`); list = list.filter(c => !missing.includes(c));
    let se: { id: string; name: string; pts: Pt[]; band?: [number, number, number][] }[] = list.map(c => ({ id: c, name: name(c), pts: get(c), ...(!s.t || s.t === 'level' ? { band: list.length <= 4 ? band(d.data[c], from, to) : undefined } : {}) })); if (se.some(x => x.band?.length)) notes.push('Shaded bands are the uncertainty intervals published by the source.');
    if (m.adj === 'crude' && E.length > 1 && ['mortality', 'chronic'].some(t => m.topics.includes(t))) warnings.push('This is a crude value. Part of any gap between countries comes from their different age structure.');
    if (s.t === 'index') {
      if (['growth', 'balance'].includes(m.kind)) return fail('An index needs values that cannot be negative.');
      const years = se.map(x => new Set(x.pts.map(p => p[0]))), common = [...(years[0] ?? [])].filter(y => years.every(q => q.has(y))), by = s.base !== undefined && common.includes(s.base) ? s.base : Math.min(...common); if (!common.length) return fail('These series have no year in common, so they cannot share a base year.');
      if (s.base !== undefined && by !== s.base) warnings.push(`Not every series has a value in ${s.base}. The base year is ${by} instead.`);
      try { se = se.map(x => ({ ...x, pts: indexTo(x.pts, by) })); } catch (e) { return fail((e as StatError).message); } ax = { label: `${m.title}, index`, unit: `${by} = 100`, kind: 'index', decimals: 1, log: s.log };
    }
    if (s.log && se.some(x => x.pts.some(p => p[1] <= 0))) { ax.log = false; warnings.push('A logarithmic axis needs values above zero, so a linear axis is used.'); }
    const ends = se.map(x => x.pts.at(-1)?.[0]).filter(Boolean) as number[]; if (ends.length > 1 && Math.max(...ends) !== Math.min(...ends)) warnings.push(`The latest observations differ by country, from ${Math.min(...ends)} to ${Math.max(...ends)}.`);
    const ys = se.flatMap(x => x.pts.map(p => p[0]));
    return { model: { ...base, type: s.type, y: ax, series: se, title: s.title ?? `${ax.label}${se.length <= 3 && se.length ? ', ' + se.map(x => x.name).join(', ').replace(/, ([^,]*)$/, ' and $1') : ''}`, subtitle: s.subtitle ?? (ys.length ? `${Math.min(...ys)} to ${Math.max(...ys)}` : ''), notes }, warnings };
  }
  const best = (ds: IndicatorDoc[]) => { let y = Math.min(...ds.map(q => q.meta.ref_year)); return y; }, year = s.year ?? best(D), val = (q: IndicatorDoc, c: string) => { const v = at(q.data[c], year); if (s.t === 'person' && v !== null) { const n = at(pop?.data[c], year); return n ? v / n : null; } return v; };
  if (s.type === 'slope' || (s.type === 'grouped' && D.length === 1)) {
    if (!E.length) return fail('Choose at least one country or region.'); const a = s.from ?? Math.max(lo, year - 20), b = s.to ?? year; if (a === b) return fail('Choose two different years.'); const list = E.slice(0, s.type === 'slope' ? 12 : 15), rows = list.map(c => ({ id: c, name: name(c), values: [at(d.data[c], a), at(d.data[c], b)] })), miss = rows.filter(r => r.values.includes(null));
    if (miss.length) warnings.push(`No value in ${a} or ${b} for ${miss.map(r => r.name).join(', ')}.`); return { model: { ...base, type: s.type, y: axis(m), rows, keys: [String(a), String(b)], title: s.title ?? `${m.title}, ${a} and ${b}` }, warnings };
  }
  if (s.type === 'heatmap') { if (!E.length) return fail('Choose at least one country or region.'); const ys = Array.from({ length: to - from + 1 }, (_, i) => from + i); return { model: { ...base, type: 'heatmap', y: axis(m), rows: E.slice(0, 20).map(c => ({ id: c, name: name(c), values: ys.map(y => at(d.data[c], y)) })), keys: ys.map(String), title: s.title ?? `${m.title}, ${from} to ${to}` }, warnings }; }
  if (s.type === 'bar') {
    const pool = E.length ? E : eco.map(e => e.code), rows = pool.map(c => ({ id: c, name: name(c), values: [val(d, c)] })), have = rows.filter(r => r.values[0] !== null).sort((a, b) => (s.order === 'low' ? 1 : -1) * (a.values[0]! - b.values[0]!)), cut = E.length ? have : have.slice(0, s.n ?? 15);
    if (E.length && have.length < E.length) warnings.push(`No value in ${year} for ${rows.filter(r => r.values[0] === null).map(r => r.name).join(', ')}.`); if (!E.length) notes.push(`${have.length} of ${eco.length} economies have a value in ${year}. The others are left out of the ranking.`);
    return { model: { ...base, type: 'bar', y: ax, rows: cut, keys: [String(year)], title: s.title ?? (E.length ? `${ax.label}, ${year}` : `${s.order === 'low' ? 'Lowest' : 'Highest'} values: ${ax.label}`), subtitle: s.subtitle ?? (E.length ? undefined : `${year}. ${have.length} economies with data`), notes }, warnings: [...warnings, ...notes] };
  }
  if (s.type === 'stacked' || s.type === 'grouped') {
    for (const q of M.slice(1)) { const c = clash(m, q); if (c) return fail(c); } if (!E.length) return fail('Choose at least one country or region.'); const rows = E.slice(0, 15).map(c => ({ id: c, name: name(c), values: D.map(q => at(q.data[c], year)) }));
    if (s.type === 'stacked') { if (!['share', 'ratio', 'count'].includes(m.kind)) return fail('A composition needs parts of one whole, such as shares of GDP or of the population.'); const t = rows.filter(r => !r.values.includes(null)).map(r => r.values.reduce((a: number, v) => a + v!, 0)); if (m.unit.startsWith('%') && t.some(v => v > 103)) return fail('These shares overlap and add up to more than 100%, so stacking them would mislead.'); if (rows.some(r => r.values.includes(null))) warnings.push('Some parts have no data in this year, so those bars are incomplete.'); if (m.unit.startsWith('%') && t.some(v => v < 97)) warnings.push('The parts do not add up to 100%. The rest is not covered by the chosen indicators.'); }
    return { model: { ...base, type: s.type, y: { ...axis(m), label: s.type === 'stacked' ? 'Share' : m.title.split(',')[0] }, rows, keys: M.map(q => q.title), title: s.title ?? `${M.map(q => q.title).join(', ')}, ${year}` }, warnings };
  }
  if (s.type === 'histogram' || s.type === 'box') {
    const vals = eco.map(e => ({ e, v: val(d, e.code) })).filter((x): x is { e: Entity; v: number } => x.v !== null); if (vals.length < 5) return fail(`Only ${vals.length} countries have a value in ${year}. Choose another year.`);
    const key = (e: Entity) => (s.by === 'income' ? e.income_name : e.region_name) ?? 'Not classified', gs = s.type === 'histogram' ? [{ name: 'All', values: vals.map(x => ({ name: x.e.name, v: x.v })) }] : [...new Set(vals.map(x => key(x.e)))].map(g => ({ name: g, values: vals.filter(x => key(x.e) === g).map(x => ({ name: x.e.name, v: x.v })) })).sort((a, b) => (s.by === 'income' ? INC.indexOf(a.name) - INC.indexOf(b.name) : 0) || b.values.length - a.values.length);
    warnings.push('Every country counts once here, whatever its population.'); return { model: { ...base, type: s.type, y: ax, groups: gs, title: s.title ?? `${ax.label}: spread across countries, ${year}`, subtitle: s.subtitle ?? `${vals.length} countries and economies` }, warnings };
  }
  if (s.type === 'interval') {
    if (!m.n_intervals) return fail(`The source publishes no uncertainty interval for ${m.title}. Choose an indicator that has one.`);
    const pool = E.length ? E : eco.map(e => e.code), all2 = pool.map(c => ({ id: c, name: name(c), v: at(d.data[c], year), i: interval(d.data[c], year) })).filter((q): q is { id: string; name: string; v: number; i: [number, number] | null } => q.v !== null).sort((a, b) => (s.order === 'low' ? 1 : -1) * (a.v - b.v)), cut = E.length ? all2 : all2.slice(0, s.n ?? 15); if (!cut.length) return fail(`No values for ${year}.`);
    warnings.push('When two intervals overlap widely, the order of the two countries is uncertain.'); return { model: { ...base, type: 'interval', y: ax, rows: cut.map(q => ({ id: q.id, name: q.name, values: [q.v, q.i?.[0] ?? null, q.i?.[1] ?? null] })), title: s.title ?? `${ax.label}, ${year}` }, warnings };
  }
  if (s.type === 'pyramid') return fail('Loading the age structure.');
  // scatter and bubble
  const [X, Y] = [D[0], D[1]], need = s.type === 'bubble', dots = eco.map(e => ({ e, x: at(X.data[e.code], year), y: at(Y.data[e.code], year), r: need ? at(pop?.data[e.code], year) : 1 })).filter(q => q.x !== null && q.y !== null && q.r !== null);
  if (dots.length < 5) return fail(`Only ${dots.length} countries have both values in ${year}. Choose another year.`);
  const lx = !!s.logx && dots.every(q => q.x! > 0), ly = !!s.log && dots.every(q => q.y! > 0); if ((s.logx && !lx) || (s.log && !ly)) warnings.push('A logarithmic axis needs values above zero, so a linear axis is used.');
  let fit = null; if (s.fit && !ly) try { const r = ols(dots.map(q => q.y!), [dots.map(q => (lx ? Math.log10(q.x!) : q.x!))]); fit = { a: r.coef[0], b: r.coef[1] }; } catch { /* too few points for a line */ }
  warnings.push('Each dot is one country. A pattern here is an association and does not show that one measure causes the other.'); if (X.meta.unit.includes('GDP') && Y.meta.unit.includes('GDP')) warnings.push('Both measures are divided by GDP, which can create a pattern on its own.');
  const big = new Set(E.length ? E : !pop ? [] : [...dots].sort((a, b) => (at(pop?.data[b.e.code], year) ?? 0) - (at(pop?.data[a.e.code], year) ?? 0)).slice(0, 8).map(q => q.e.code));
  return { model: { ...base, type: s.type, x: axis(X.meta, lx), y: axis(Y.meta, ly), dots: dots.map(q => ({ id: q.e.code, name: q.e.name, x: q.x!, y: q.y!, r: q.r!, label: big.has(q.e.code), group: s.by === 'none' ? '' : (s.by === 'income' ? q.e.income_name : q.e.region_name) ?? 'Not classified' })), fit, fitLogX: lx, title: s.title ?? `${Y.meta.title} and ${X.meta.title}`, subtitle: s.subtitle ?? `${year}, ${dots.length} countries and economies${need ? `. Circle area shows population` : ''}`, notes: [`${eco.length - dots.length} economies lack one of the two values in ${year}.`] }, warnings };
}
export const encode = (s: Spec) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Reads a specification from outside. Anything unknown or malformed is dropped, never trusted. */
export function decode(t: string | object): Spec | null {
  try {
    const o: any = typeof t === 'string' ? JSON.parse(t.trim().startsWith('{') ? t : new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))) : t, q = o?.specification ?? o;
    if (!q || typeof q !== 'object' || !(q.type in TYPES) || !Array.isArray(q.ind)) return null;
    const n = (v: unknown, a = -1e18, b = 1e18) => (typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b ? v : undefined), yr = (v: unknown) => { const x = n(v, 1700, 2100); return x === undefined ? undefined : Math.round(x); }, st = (v: unknown, l: number) => (typeof v === 'string' ? v.slice(0, l) : undefined), bo = (v: unknown) => (typeof v === 'boolean' ? v : undefined), one = <X extends string>(v: unknown, a: X[]) => (a.includes(v as X) ? (v as X) : undefined);
    return { v: 1, type: q.type, ind: q.ind.filter((x: unknown) => typeof x === 'string' && /^[a-z0-9-]{2,60}$/.test(x)).slice(0, 6), ent: (Array.isArray(q.ent) ? q.ent : []).filter((x: unknown) => typeof x === 'string' && /^[A-Z]{3}$/.test(x)).slice(0, 20), from: yr(q.from), to: yr(q.to), year: yr(q.year), t: one(q.t, ['level', 'index', 'growth', 'person']), base: yr(q.base), log: bo(q.log), logx: bo(q.logx), title: st(q.title, 200), subtitle: st(q.subtitle, 300), notes: (Array.isArray(q.notes) ? q.notes : []).filter((x: any) => yr(x?.x) && typeof x?.text === 'string').slice(0, 8).map((x: any) => ({ x: yr(x.x)!, text: x.text.slice(0, 80) })), palette: q.palette in PALETTES ? q.palette : undefined, legend: bo(q.legend), labels: bo(q.labels), ymin: n(q.ymin), ymax: n(q.ymax), by: one(q.by, ['region', 'income', 'none']), n: n(q.n, 1, 60), order: one(q.order, ['high', 'low']), fit: bo(q.fit), source: bo(q.source), aspect: st(q.aspect, 20) };
  } catch { return null; }
}
