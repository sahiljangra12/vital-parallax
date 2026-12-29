import type { Meta, Source } from '@/lib/types';
const y = (r: string) => (String(r).match(/\d{4}/) ?? [''])[0];
export const cite = (m: Meta, s: Source, u: string, version: string) => { const t = `${m.official_name} [${m.code}]`, d = m.retrieved.slice(0, 10); return {
  text: `${s.publisher}. ${s.name}: ${t}. Release ${m.release}. Retrieved ${d}. Accessed through VitalParallax, data version ${version}, ${u}`,
  bib: `@misc{vitalparallax_${m.id.replace(/-/g, '_')},\n  author = {{${s.publisher}}},\n  title = {${t}},\n  howpublished = {${s.name}, release ${m.release}},\n  year = {${y(m.release)}},\n  note = {Retrieved ${d}. Accessed through VitalParallax, data version ${version}},\n  url = {${m.source_url}}\n}`,
  ris: `TY  - DATA\nAU  - ${s.publisher}\nTI  - ${t}\nT2  - ${s.name}\nPY  - ${y(m.release)}\nET  - ${m.release}\nY2  - ${d}\nUR  - ${m.source_url}\nN1  - Accessed through VitalParallax, data version ${version}\nER  -` }; };
