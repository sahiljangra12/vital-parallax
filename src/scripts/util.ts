import type { Entity, IndicatorDoc, Light, Packed } from '@/lib/types';
export const base = () => document.body.dataset.base ?? '/';
export const link = (p: string) => base() + p;
const cache = new Map<string, Promise<any>>();
export function json<T>(p: string): Promise<T> {
  if (!cache.has(p)) cache.set(p, fetch(link(p)).then(r => { if (!r.ok) throw new Error(`Could not load ${p} (${r.status})`); return r.json(); }).catch(e => { cache.delete(p); throw e; }));
  return cache.get(p)!;
}
export const lights = () => json<Light[]>('data/v1/indicators.json');
export const economies = () => json<Entity[]>('data/v1/countries.json');
export const groups = () => json<Entity[]>('data/v1/regions.json');
export const indicator = (id: string) => { if (!/^[a-z0-9-]+$/.test(id)) return Promise.reject(new Error('Unknown indicator')); return json<IndicatorDoc>(`data/v1/indicators/${id}.json`); };
export const countryDoc = (c: string) => json<{ entity: Entity; indicators: Record<string, Packed> }>(`data/v1/countries/${c}.json`);
export const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s)!;
export const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
export const params = () => new URLSearchParams(location.search);
export function setParams(o: Record<string, string | number | undefined | null>) { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); const s = p.toString().replace(/%2C/g, ','); history.replaceState(null, '', location.pathname + (s ? '?' + s : '')); }
export const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark') as 'light' | 'dark';
export const store = { get<T>(k: string, d: T): T { try { const v = localStorage.getItem('vp-' + k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k: string, v: unknown): boolean { try { localStorage.setItem('vp-' + k, JSON.stringify(v)); return true; } catch { return false; } }, del(k: string) { try { localStorage.removeItem('vp-' + k); } catch {} } };
let live: HTMLElement | null = null;
/** Short message for everyone, read out by screen readers. */
export function say(t: string) { if (!live) { live = document.createElement('div'); live.setAttribute('role', 'status'); live.style.cssText = 'position:fixed;left:50%;bottom:calc(22px + env(safe-area-inset-bottom));transform:translateX(-50%);background:var(--raised);border:1px solid var(--line);border-radius:10px;padding:10px 18px;z-index:90;box-shadow:0 10px 34px rgb(0 0 0/.4);transition:opacity .2s;max-width:calc(100vw - 32px)'; document.body.append(live); } live.textContent = t; live.style.opacity = '1'; clearTimeout((live as any)._t); (live as any)._t = setTimeout(() => { live!.style.opacity = '0'; }, 2600); }
export async function copy(t: string, msg = 'Link copied') { try { await navigator.clipboard.writeText(t); say(msg); } catch { prompt('Copy this text', t); } }
export const codes = (s: string | null, ok: (c: string) => boolean, max = 12) => [...new Set((s ?? '').toUpperCase().split(',').filter(c => /^[A-Z]{3}$/.test(c) && ok(c)))].slice(0, max);
export const err = (el: HTMLElement, e: unknown) => { el.innerHTML = ''; const p = document.createElement('p'); p.className = 'note bad'; p.textContent = `${e instanceof Error ? e.message : 'Something went wrong'}. Check your connection and reload the page.`; el.append(p); };
