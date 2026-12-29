import { readFileSync } from 'node:fs';
const J = (id: string, f: string) => JSON.parse(readFileSync(`research/investigations/${id}/${f}`, 'utf8'));
export const results = (id: string) => J(id, 'results.json'); export const provenance = (id: string) => J(id, 'provenance.json');
const a = results('VP-2026-001'), b = results('VP-2026-002'), c = results('VP-2026-003'), d = results('VP-2026-004'), e = results('VP-2026-005'); const f1 = (v: number) => v.toFixed(1), r0 = (v: number) => Math.round(v);
export const STATUS = 'Computations verified. Expert review pending';
/** level: 'descriptive' studies describe published statistics. A 'consequential' study draws a medical conclusion and stays unpublished until review.by names a qualified person (scripts/release-gate.mjs). */
export interface Study { id: string; title: string; series: string; question: string; status: string; date: string; finding: string; topics: string[]; level: 'descriptive' | 'consequential'; review: { by: string | null; date: string | null } }
const rev = (id: string) => { const r = J(id, 'review.json'); return { level: r.level as Study['level'], review: { by: r.reviewed_by as string | null, date: r.date as string | null } }; };
export const STUDIES: Study[] = [
  { id: 'VP-2026-001', series: 'The Economics of Health', title: 'Countries that spend more live longer, but spending growth tells us little', question: 'How do health spending and life expectancy vary across countries, and does the pattern hold over time?', status: STATUS, date: '2026-12-29', topics: ['expenditure', 'life'], ...rev('VP-2026-001'),
    finding: `Across ${a.main.n} countries, twice the spending goes with about ${f1(a.main.per_doubling[0])} more years of life. National income explains most of that, and countries where spending grew faster gained barely more.` },
  { id: 'VP-2026-002', series: 'Behind the Numbers', title: 'Why Japan has a higher death rate than Kenya', question: 'How does population aging change comparisons of the crude death rate?', status: STATUS, date: '2026-12-29', topics: ['mortality', 'population'], ...rev('VP-2026-002'),
    finding: `Between 2000 and 2019, ${b.change.both_up} of ${b.change.n} countries and economies saw life expectancy and the crude death rate rise together. Aging explains the contradiction.` },
  { id: 'VP-2026-003', series: 'Understanding the Evidence', title: 'How far ahead can flu forecasts see?', question: 'How accurately did published FluSight forecasts perform at each horizon?', status: STATUS, date: '2026-12-29', topics: ['mortality'], ...rev('VP-2026-003'),
    finding: `The CDC ensemble had ${r0(100 * (1 - c.weekly.ratio_of_weekly_means))}% less error than a simple baseline and did better in ${c.weekly.weeks_ensemble_better} of ${c.weekly.n} weeks. Its 95% ranges were too narrow three weeks ahead.` },
  { id: 'VP-2026-004', series: 'The Geography of Care', title: 'Close to a clinic, far from care: access in Baltimore', question: 'How do published access indicators vary across Baltimore neighborhoods?', status: STATUS, date: '2026-12-29', topics: ['performance', 'equity', 'infrastructure'], ...rev('VP-2026-004'),
    finding: `Residents of the poorest tracts live nearer to a community health center than residents of the least poor ones. Yet ${r0(d.fifths[4].no_vehicle[0])}% of households there have no vehicle, and ${r0(d.fifths[4].hpsa_primary)}% of people live in a designated shortage area.` },
  { id: 'VP-2026-005', series: 'Behind the Numbers', title: 'The health data the world does not have', question: 'How do missing observations affect international health comparisons?', status: STATUS, date: '2026-12-29', topics: ['equity', 'maternal'], ...rev('VP-2026-005'),
    finding: `Models give nearly every country a recent value. Measured indicators reach about ${r0((e.mean_recent.measured.LIC + e.mean_recent.measured.LMC + e.mean_recent.measured.UMC + e.mean_recent.measured.HIC) / 4)}% of countries, and dropping the gaps would make the world look safer than it is.` },
];
export const released = STUDIES.filter(s => s.level === 'descriptive' || !!s.review.by);
