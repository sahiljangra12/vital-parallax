/** Every page of this site, for searches that no country, indicator or topic name answers. */
import { json } from './util';
import { correct, searchLoose, words, type Entry } from '@/family/search-core';
let list: Promise<{ all: Entry[]; vocab: Set<string> }> | null = null;
const load = () => (list ??= json<Entry[]>('site-index.json').then(l => { const all = l.filter(e => !/^(country|region|indicator)\/./.test(e.u)); return { all, vocab: new Set(all.flatMap(e => words(`${e.t} ${e.g} ${e.d}`))) }; }).catch(e => { list = null; throw e; }));
/** Pages that match, after one typing slip has been put right. Empty when the list cannot be loaded. */
export async function related(q: string, n: number, skip: string[] = []): Promise<Entry[]> { try { const { all, vocab } = await load(); return searchLoose(all, correct(q, vocab) ?? q).hits.map(h => h.e).filter(e => e.u && !skip.includes(e.u)).slice(0, n); } catch { return []; } }
