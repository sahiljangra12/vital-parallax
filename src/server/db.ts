/** Build-time access to the published data files. */
import { readFileSync, existsSync } from 'node:fs';
import type { Entity, IndicatorDoc, Light, Packed, Source } from '@/lib/types';
const J = <T>(f: string): T => JSON.parse(readFileSync(`public/data/v1/${f}`, 'utf8'));
const cache = new Map<string, unknown>();
const once = <T>(k: string, f: () => T): T => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k) as T; };
export const manifest = () => once('man', () => J<any>('manifest.json'));
export const lights = () => once('lights', () => J<Light[]>('indicators.json'));
export const light = (id: string) => lights().find(l => l.id === id)!;
export const economies = () => once('eco', () => J<Entity[]>('countries.json'));
export const groups = () => once('grp', () => J<Entity[]>('regions.json'));
export const entity = (c: string) => once('emap', () => new Map([...economies(), ...groups()].map(e => [e.code, e]))).get(c)!;
export const sources = () => once('src', () => J<Source[]>('sources.json'));
export const doc = (id: string) => once(`d:${id}`, () => J<IndicatorDoc>(`indicators/${id}.json`));
export const validation = (id: string) => J<any>(`validation/${id}.json`);
export const quarantine = () => J<any[]>('quarantine.json');
export const crosscheck = () => J<{ tests: any[] }>('crosscheck.json').tests;
export const releases = () => J<any[]>('releases.json');
export const backlog = () => JSON.parse(readFileSync('registry/coverage-backlog.json', 'utf8')) as { id: string; code: string; topic: string; title: string; reason: string; url?: string }[];
export const country = (c: string) => J<{ entity: Entity; indicators: Record<string, Packed> }>(`countries/${c}.json`).indicators;
/** Share of the ranking that a value beats, in the reference year. Balance measures have no better or worse end, so they get no rank. */
export function rank(id: string, code: string): { rank: number; of: number; year: number } | null {
  const l = light(id); if (l.kind === 'balance' || l.ref_n < 60) return null;
  const list = once(`r:${id}`, () => { const d = doc(id).data; return economies().map(e => [e.code, d[e.code]?.v[l.ref_year - d[e.code].s] ?? null] as const).filter(x => x[1] !== null).sort((a, b) => b[1]! - a[1]!); });
  const me = list.find(x => x[0] === code); if (!me) return null;
  return { rank: list.filter(x => x[1]! > me[1]!).length + 1, of: list.length, year: l.ref_year };
}
export const geo = () => once('geo', () => JSON.parse(readFileSync('public/geography/world.json', 'utf8')));
export const has = (f: string) => existsSync(f);
export const geoLow = () => once('geol', () => JSON.parse(readFileSync('node_modules/world-atlas/countries-110m.json', 'utf8')));
/** Datasets with a shape of their own. Null when the pipeline has not published one yet, so a page can leave the section out. */
export const special = <T = any>(id: string): T | null => once(`s:${id}`, () => (existsSync(`public/data/v1/special/${id}.json`) ? J<T>(`special/${id}.json`) : null));
export const specialIndex = () => once('sidx', () => J<Record<string, any>>('special/index.json'));
export const evidence = () => once('ev', () => JSON.parse(readFileSync('registry/evidence.json', 'utf8')) as any[]);
