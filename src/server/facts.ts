/** Sentences for country pages, built by fixed rules from the data. They describe values and never judge a country. */
import { points, latest, at, interval } from '@/lib/series'; import { num, withUnit } from '@/lib/format'; import type { Entity, Packed } from '@/lib/types'; import { doc, entity, rank } from './db';
export const the = (n: string) => (/^(United|Netherlands|Philippines|Maldives|Bahamas|Gambia|Marshall|Solomon|Channel|Cayman|Faroe|Isle|Virgin|Turks|British)/.test(n) ? 'the ' + n : n); export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export function overview(e: Entity, I: Record<string, Packed>): string[] {
  const out: string[] = [], N = cap(the(e.name)), L = (i: string) => latest(I[i]);
  const l = L('life-expectancy'), l0 = l && points(I['life-expectancy']).find(q => q[0] >= l[0] - 20), h = L('healthy-life-expectancy');
  if (l) out.push(`Life expectancy at birth was ${num(l[1], 1)} years in ${l[0]}${l0 && l0[0] < l[0] ? `, compared with ${num(l0[1], 1)} in ${l0[0]}` : ''}.${h ? ` WHO puts healthy life expectancy at ${num(h[1], 1)} years in ${h[0]}.` : ''}`);
  const s = L('health-spending-pc-ppp'), sg = L('health-spending-gdp'), o = L('out-of-pocket-share'); if (s && sg) out.push(`Health spending was $${num(s[1], 0)} per person in ${s[0]}, adjusted for price levels, or ${num(sg[1], 1)}% of GDP in ${sg[0]}.${o ? ` Households paid ${num(o[1], 0)}% of it directly in ${o[0]}.` : ''}`);
  const m = L('maternal-mortality'), mi = m && interval(I['maternal-mortality-who'], m[0]), u = L('under5-mortality'); if (m && u) out.push(`Maternal mortality was estimated at ${num(m[1], 0)} deaths per 100,000 live births in ${m[0]}${mi ? ` (interval ${num(mi[0], 0)} to ${num(mi[1], 0)})` : ''}. Under-five mortality was ${num(u[1], 1)} per 1,000 live births in ${u[0]}.`);
  const p = L('population-total'), a = L('population-65-plus'), rg = e.region && a ? at(doc('population-65-plus').data[e.region], a[0]) : null; if (p && a) out.push(`${N} had ${withUnit(p[1], '', 'count', 0).trim()} people in ${p[0]}. ${num(a[1], 1)}% were 65 or older${rg !== null ? `, against ${num(rg, 1)}% across ${entity(e.region!).name}` : ''}.`);
  return out;
}
export const KEY = ['life-expectancy', 'healthy-life-expectancy', 'under5-mortality', 'maternal-mortality', 'health-spending-pc-ppp', 'physicians'];
export { rank };
