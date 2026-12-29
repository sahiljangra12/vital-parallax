// Scientific release gate. It stops a release when a study draws a medical conclusion without a named qualified reviewer,
// when a study shown as descriptive contains advice or a claim of cause, or when required files are missing.
// usage: node scripts/release-gate.mjs [investigations dir] [article dir] [dist dir]
import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
/** Wording that no descriptive study may use. Sentences that deny such a claim are fine. */
const CLAIMS = [[/\b(patients?|people|you|adults|women|men) (should|must|need to) (take|stop|start|avoid|use|receive)\b/i, 'medical advice'], [/\b(prevents|cures|treats|heals)\b/i, 'treatment claim'], [/\b(reduces|lowers|raises|increases) (your|the|their) (risk|chance|odds) of\b/i, 'claim about personal risk'], [/\b(proves|proven|demonstrates) that\b/i, 'claim of proof'], [/\b(clinically (proven|validated|effective)|FDA[- ]approved|medically certified)\b/i, 'clinical validation claim'], [/\b(diagnos(e|es|is) of (you|your)|your diagnosis)\b/i, 'diagnosis']];
const DENIES = /\b(not|no|cannot|never|nor|without|neither|none)\b/i;
const plain = t => t.replace(/^---[\s\S]*?---/, '').replace(/<[^>]+>/g, ' ').replace(/\{[^{}]*\}/g, ' ').replace(/\s+/g, ' ');
export function check(id, review, article, files) {
  const bad = []; if (!review || !['descriptive', 'consequential'].includes(review.level)) bad.push('review.json is missing or has no level');
  else if (review.level === 'consequential' && !(review.reviewed_by && review.reviewer_role && review.date)) bad.push('draws a medical conclusion, and no qualified reviewer is named');
  for (const f of ['data.csv.gz', 'results.json', 'analyze.py', 'provenance.json', 'PROTOCOL.md']) if (!files.includes(f)) bad.push(`${f} is missing`);
  if (!article) bad.push('the article is missing'); else { const t = plain(article); if (!/Limits/.test(article)) bad.push('the article has no section on limits'); if (review?.level !== 'consequential') for (const s of t.split(/(?<=[.!?])\s+/)) for (const [r, n] of CLAIMS) if (r.test(s) && !DENIES.test(s)) bad.push(`${n}: “${s.trim().slice(0, 160)}”`); }
  return bad;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [R = 'research/investigations', A = 'src/components/research', D = 'dist'] = process.argv.slice(2); let fail = 0, n = 0;
  for (const id of readdirSync(R).filter(d => /^VP-\d{4}-\d{3}$/.test(d))) { n++; const f = readdirSync(join(R, id)), rv = f.includes('review.json') ? JSON.parse(readFileSync(join(R, id, 'review.json'), 'utf8')) : null, a = join(A, `S${+id.slice(-3)}.astro`), out = check(id, rv, existsSync(a) ? readFileSync(a, 'utf8') : '', f), shown = existsSync(join(D, 'research', id, 'index.html'));
    // An unreviewed consequential study may wait in the repository. It may not be in the built site.
    const held = rv?.level === 'consequential' && !rv.reviewed_by; if (held && !shown) { console.log(`${id}: held back, waiting for a qualified reviewer`); continue; } if (out.length) { fail++; console.log(`${id}: BLOCKED\n  - ${out.join('\n  - ')}`); } else console.log(`${id}: may be published (${rv.level}${rv.reviewed_by ? `, reviewed by ${rv.reviewed_by}` : ', no outside review'})`); }
  if (!n) { console.error('no studies found'); process.exit(2); } if (fail) { console.error(`${fail} of ${n} studies are blocked`); process.exit(1); }
}
