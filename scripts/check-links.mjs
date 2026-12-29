// Opens every public site listed in src/content/projects.ts and fails if one does not answer. Read only.
import { readFileSync } from 'node:fs';
const urls = [...new Set(readFileSync(new URL('../src/content/projects.ts', import.meta.url), 'utf8').match(/https:\/\/[^'"`\s]+/g) ?? [])];
if (!urls.length) { console.error('no addresses found'); process.exit(1); }
let bad = 0;
for (const u of urls) {
  let s = 'no answer';
  for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); s = r.status; if (r.ok) break; } catch (e) { s = e.message; } await new Promise(r => setTimeout(r, 3000)); }
  if (s !== 200) bad++;
  console.log(`${s === 200 ? 'ok' : 'FAILED'} ${u} ${s}`);
}
process.exit(bad ? 1 : 0);
