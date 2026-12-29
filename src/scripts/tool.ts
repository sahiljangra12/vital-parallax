/** Shared by Compare and Chart Studio: loads what a specification needs, builds the model and shows its warnings. */
import { economies, groups, indicator, json, lights, store } from './util';
import { build, type Spec } from '@/lib/build';
import type { Entity, IndicatorDoc, Light, Source } from '@/lib/types';
export interface Ctx { L: Light[]; E: Entity[]; G: Entity[]; M: Map<string, Entity>; src: Record<string, string>; docs: Record<string, IndicatorDoc> }
export async function context(): Promise<Ctx> { const [L, E, G, S] = await Promise.all([lights(), economies(), groups(), json<Source[]>('data/v1/sources.json')]); return { L, E, G, M: new Map([...E, ...G].map(e => [e.code, e])), src: Object.fromEntries(S.map(s => [s.id, s.attribution])), docs: {} }; }
export async function make(x: Ctx, s: Spec) { const need = [...s.ind, ...(s.t === 'person' || s.type === 'bubble' || s.type === 'scatter' ? ['population-total'] : [])].filter(i => x.L.some(l => l.id === i)); await Promise.all([...new Set(need)].map(async i => { x.docs[i] ??= await indicator(i); })); return build({ ...s, ind: s.ind.filter(i => x.docs[i]) }, x.docs, x.M, x.src); }
export function warn(el: HTMLElement, w: string[], error?: string) { el.innerHTML = ''; for (const t of [...(error ? [error] : []), ...w]) { const p = document.createElement('p'); p.className = 'note' + (t === error ? ' bad' : ''); p.textContent = t; el.append(p); } el.hidden = !el.childElementCount; }
export interface Saved { id: string; kind: 'chart' | 'comparison'; name: string; url: string; at: string }
export function remember(kind: Saved['kind'], name: string, url: string) { const a = store.get<Saved[]>('saved', []).filter(s => s.url !== url); a.unshift({ id: Math.random().toString(36).slice(2, 9), kind, name: name.slice(0, 160), url, at: new Date().toISOString() }); return store.set('saved', a.slice(0, 100)); }
export function visit(name: string, url: string) { const a = store.get<{ name: string; url: string }[]>('recent', []).filter(s => s.url !== url); a.unshift({ name, url }); store.set('recent', a.slice(0, 12)); }
