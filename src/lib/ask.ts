/** Deterministic question parser. It finds the place, indicator, period and task in a sentence, and asks when a word has several meanings. */
import type { Entity, Light } from './types';
export type Intent = 'value' | 'trend' | 'compare' | 'rank' | 'relate' | 'download';
export interface Choice { label: string; id: string; note?: string }
export interface Parsed {
  text: string; entities: Entity[]; indicators: Light[]; from?: number; to?: number; intent: Intent; order: 'high' | 'low'; limit: number; group?: Entity;
  ambiguousIndicator?: Choice[]; ambiguousEntity?: { word: string; choices: Choice[] }; corrected: string[]; suggestions: Light[];
}
export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/₂/g, '2').replace(/[’']s\b/g, '').replace(/\bu\.s\.a?\.?/g, 'usa').replace(/\bu\.k\.?/g, 'uk').replace(/&/g, ' and ').replace(/[^a-z0-9.%-]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
const ALIAS: Record<string, string> = {
  usa: 'USA', america: 'USA', 'united states of america': 'USA', 'the states': 'USA', uk: 'GBR', britain: 'GBR', 'great britain': 'GBR', england: 'GBR', russia: 'RUS', 'south korea': 'KOR', 'north korea': 'PRK', iran: 'IRN', egypt: 'EGY', venezuela: 'VEN', syria: 'SYR', yemen: 'YEM', laos: 'LAO', vietnam: 'VNM', 'viet nam': 'VNM', turkey: 'TUR', turkiye: 'TUR', 'ivory coast': 'CIV', 'cape verde': 'CPV', czechia: 'CZE', 'czech republic': 'CZE', slovakia: 'SVK', kyrgyzstan: 'KGZ', macedonia: 'MKD', swaziland: 'SWZ', eswatini: 'SWZ', burma: 'MMR', myanmar: 'MMR', 'hong kong': 'HKG', macau: 'MAC', macao: 'MAC', palestine: 'PSE', gaza: 'PSE', 'west bank': 'PSE', bahamas: 'BHS', gambia: 'GMB', micronesia: 'FSM', brunei: 'BRN', uae: 'ARE', emirates: 'ARE', drc: 'COD', 'dr congo': 'COD', 'democratic republic of congo': 'COD', 'democratic republic of the congo': 'COD', 'republic of congo': 'COG', 'republic of the congo': 'COG', holland: 'NLD', 'east timor': 'TLS', bharat: 'IND', ksa: 'SAU', 'saint lucia': 'LCA', 'saint kitts': 'KNA', 'saint vincent': 'VCT', somalia: 'SOM', nauru: 'NRU', 'puerto rico': 'PRI',
  world: 'WLD', global: 'WLD', globally: 'WLD', worldwide: 'WLD', 'south asia': 'SAS', 'sub-saharan africa': 'SSF', 'sub saharan africa': 'SSF', 'latin america': 'LCN', 'east asia': 'EAS', 'north america': 'NAC', 'european union': 'EUU', eu: 'EUU', eurozone: 'EMU', 'euro area': 'EMU', oecd: 'OED', 'middle east': 'MEA', 'arab world': 'ARB', 'low income countries': 'LIC', 'low income': 'LIC', 'high income countries': 'HIC', 'high income': 'HIC', 'lower middle income': 'LMC', 'upper middle income': 'UMC', 'least developed countries': 'LDC', 'europe and central asia': 'ECS',
};
const UNSURE: Record<string, [string, string][]> = {
  congo: [['COD', ''], ['COG', '']], korea: [['KOR', ''], ['PRK', '']], africa: [['SSF', 'Main World Bank region south of the Sahara'], ['AFE', ''], ['AFW', '']], europe: [['EUU', 'The 27 member states'], ['ECS', 'Wider region, including Türkiye and Central Asia'], ['EMU', 'Members that use the euro']], asia: [['EAS', ''], ['SAS', '']], 'virgin islands': [['VIR', ''], ['VGB', '']],
};
/** Phrases with exactly one sensible reading. Longest match wins. */
const SYN: [string, string][] = [
  ['poorest countries', 'gdp-per-capita-ppp'], ['poorest country', 'gdp-per-capita-ppp'], ['poorest nations', 'gdp-per-capita-ppp'], ['poorest economies', 'gdp-per-capita-ppp'], ['richest countries', 'gdp-per-capita-ppp'], ['richest country', 'gdp-per-capita-ppp'], ['richest nations', 'gdp-per-capita-ppp'], ['richest economies', 'gdp-per-capita-ppp'], ['wealthiest countries', 'gdp-per-capita-ppp'], ['wealthiest country', 'gdp-per-capita-ppp'], ['wealthiest nations', 'gdp-per-capita-ppp'], ['wealthiest economies', 'gdp-per-capita-ppp'],
  ['population growth', 'population-growth'], ['population density', 'population-density'], ['urban population', 'urban-population'], ['urbanization', 'urban-population'], ['urbanisation', 'urban-population'], ['population', 'population-total'],
  ['how many people live', 'population-total'], ['people live in', 'population-total'], ['fertility', 'fertility-rate'], ['births per woman', 'fertility-rate'], ['birth rate', 'birth-rate'], ['crude death rate', 'death-rate'],
  ['migration', 'net-migration'], ['elderly', 'population-65-plus'], ['old people', 'population-65-plus'], ['older people', 'population-65-plus'], ['aging', 'population-65-plus'], ['aging population', 'population-65-plus'], ['ageing population', 'population-65-plus'], ['older population', 'population-65-plus'], ['ageing', 'population-65-plus'],
  ['over 65', 'population-65-plus'], ['dependency ratio', 'dependency-ratio'], ['teenage births', 'adolescent-fertility'], ['life expectancy', 'life-expectancy'], ['how long do people live', 'life-expectancy'], ['live longest', 'life-expectancy'],
  ['healthy life expectancy', 'healthy-life-expectancy'], ['hale', 'healthy-life-expectancy'], ['life expectancy of women', 'life-expectancy-female'], ['female life expectancy', 'life-expectancy-female'], ['male life expectancy', 'life-expectancy-male'], ['life expectancy of men', 'life-expectancy-male'],
  ['life expectancy at 60', 'life-expectancy-60'], ['infant mortality', 'infant-mortality'], ['child mortality', 'under5-mortality'], ['under-5 mortality', 'under5-mortality'], ['under five mortality', 'under5-mortality'], ['child survival', 'under5-mortality'],
  ['neonatal mortality', 'neonatal-mortality'], ['newborn mortality', 'neonatal-mortality'], ['newborn deaths', 'neonatal-mortality'], ['maternal mortality', 'maternal-mortality'], ['maternal deaths', 'maternal-mortality'], ['mothers dying', 'maternal-mortality'],
  ['skilled birth attendance', 'skilled-birth'], ['skilled birth', 'skilled-birth'], ['prenatal care', 'prenatal-care'], ['antenatal care', 'prenatal-care'], ['contraception', 'modern-contraception-demand'], ['family planning', 'modern-contraception-demand'],
  ['low birthweight', 'low-birthweight'], ['breastfeeding', 'breastfeeding'], ['measles vaccination', 'immunization-measles'], ['measles immunization', 'immunization-measles'], ['measles', 'immunization-measles'], ['dtp3', 'immunization-dpt'],
  ['dpt', 'immunization-dpt'], ['hepatitis b', 'immunization-hepb'], ['birth registration', 'birth-registration'], ['death registration', 'death-registration'], ['doctors', 'physicians'], ['physicians', 'physicians'],
  ['nurses', 'nurses'], ['hospital beds', 'hospital-beds'], ['beds', 'hospital-beds'], ['dentists', 'dentists'], ['pharmacists', 'pharmacists'], ['surgeons', 'surgical-workforce'],
  ['surgery', 'surgical-procedures'], ['hospitals', 'hospital-density'], ['community health workers', 'community-health-workers'], ['mri', 'mri-units'], ['ct scanners', 'ct-units'], ['radiotherapy', 'radiotherapy-units'],
  ['out-of-pocket spending', 'out-of-pocket-share'], ['out of pocket spending', 'out-of-pocket-share'], ['out-of-pocket', 'out-of-pocket-share'], ['out of pocket', 'out-of-pocket-share'], ['government health spending', 'government-health-share'], ['public health spending', 'government-health-share'],
  ['private health spending', 'private-health-share'], ['foreign aid for health', 'external-health-share'], ['gdp per capita', 'gdp-per-capita-ppp'], ['gdp per person', 'gdp-per-capita-ppp'], ['gdp', 'gdp-per-capita-ppp'], ['income', 'gdp-per-capita-ppp'],
  ['universal health coverage', 'uhc-index'], ['uhc', 'uhc-index'], ['health coverage', 'uhc-index'], ['access to healthcare', 'uhc-index'], ['healthcare access', 'uhc-index'], ['access to care', 'uhc-index'],
  ['catastrophic health spending', 'catastrophic-10'], ['financial hardship', 'financial-hardship'], ['tuberculosis', 'tuberculosis-incidence'], ['tb', 'tuberculosis-incidence'], ['malaria', 'malaria-incidence'], ['road deaths', 'road-traffic-deaths'],
  ['road traffic deaths', 'road-traffic-deaths'], ['traffic deaths', 'road-traffic-deaths'], ['poisoning', 'poisoning-deaths'], ['chronic disease deaths', 'deaths-ncd-share'], ['noncommunicable disease', 'premature-ncd-mortality'], ['premature mortality', 'premature-ncd-mortality'],
  ['premature deaths', 'premature-ncd-mortality'], ['treatable mortality', 'treatable-mortality-eu'], ['preventable mortality', 'preventable-mortality-eu'], ['high blood pressure', 'hypertension'], ['blood pressure', 'hypertension'], ['hypertension', 'hypertension'],
  ['smoking', 'tobacco'], ['tobacco', 'tobacco'], ['alcohol', 'alcohol'], ['drinking alcohol', 'alcohol'], ['physical inactivity', 'inactivity'], ['inactivity', 'inactivity'],
  ['suicide', 'suicide-rate-std'], ['suicide rate', 'suicide-rate-std'], ['psychiatrists', 'psychiatrists'], ['psychologists', 'psychologists'], ['life satisfaction', 'life-satisfaction-eu'], ['depression', 'depressive-symptoms-eu'],
  ['depressive symptoms', 'depressive-symptoms-eu'], ['undernourishment', 'undernourishment'], ['hunger', 'undernourishment'], ['food insecurity', 'food-insecurity'], ['stunting', 'stunting'], ['wasting', 'wasting'],
  ['child overweight', 'child-overweight'], ['vitamin a', 'vitamin-a'], ['iodized salt', 'iodized-salt'], ['pm2.5', 'pm25-exposure'], ['fine particles', 'pm25-exposure'], ['air pollution deaths', 'air-pollution-deaths'],
  ['deaths from air pollution', 'air-pollution-deaths'], ['handwashing', 'handwashing'], ['clean cooking', 'clean-cooking'], ['slums', 'slum-population'], ['gini', 'gini'], ['inequality', 'gini'],
  ['income inequality', 'gini'], ['poverty', 'poverty-extreme'], ['extreme poverty', 'poverty-extreme'], ['literacy', 'literacy'], ['unemployment', 'unemployment'], ['jobless', 'unemployment'],
  ['research spending', 'rd-spending'], ['research and development', 'rd-spending'], ['researchers', 'researchers'], ['journal articles', 'journal-articles'], ['scientific publications', 'journal-articles'],
];
/** Phrases that professionals use for several different measures. The interface shows the choices instead of picking one. */
const M0: Record<string, [string, string][]> = {
  'mortality': [['death-rate', 'Everyone, not adjusted for age'], ['under5-mortality', 'Children before age five'], ['maternal-mortality', 'Women, from causes tied to pregnancy or birth'], ['premature-ncd-mortality', 'Dying between 30 and 70 from four chronic diseases'], ['adult-mortality-male', 'Men aged 15 to 60'], ['adult-mortality-female', 'Women aged 15 to 60']],
  'health spending': [['health-spending-gdp', 'Share of the economy'], ['health-spending-pc-ppp', 'Per person, adjusted for prices. Best for comparing countries'], ['out-of-pocket-share', 'What patients pay directly']],
  'diabetes': [['diabetes', 'Ages 20 to 79, International Diabetes Federation'], ['diabetes-who', 'Adults 18 and over, WHO']],
  'obesity': [['obesity', 'Adjusted for age. Best for comparing countries'], ['obesity-crude', 'Share of adults who live with obesity']],
  'hiv': [['hiv-prevalence', 'Adults living with HIV'], ['hiv-incidence', 'New infections in a year'], ['hiv-treatment', 'People on treatment']],
  'anemia': [['anemia-women', 'Women aged 15 to 49'], ['anemia-children', 'Children under five']],
  'vaccination': [['immunization-dpt', 'Diphtheria, tetanus and pertussis, third dose'], ['immunization-measles', 'Measles, first dose'], ['immunization-measles-2', 'Measles, second dose'], ['immunization-hepb', 'Hepatitis B, third dose']],
  'air pollution': [['pm25-exposure', 'What people breathe outdoors'], ['air-pollution-deaths', 'Deaths that a risk model attributes to it']],
  'water': [['drinking-water-basic', 'Basic service'], ['drinking-water-safe', 'Safely managed, a stricter standard']],
  'sanitation': [['sanitation-basic', 'Basic service'], ['sanitation-safe', 'Safely managed, a stricter standard']],
  'mental health': [['psychiatrists', 'Psychiatrists per person'], ['mental-health-budget', 'Share of the health budget'], ['suicide-rate-std', 'Suicide deaths, adjusted for age']],
  'malnutrition': [['undernourishment', 'People without enough food energy'], ['stunting', 'Children too short for their age'], ['wasting', 'Children too thin for their height'], ['child-overweight', 'Children with too much weight']],
  'health': [['life-expectancy', 'How long people live'], ['uhc-index', 'Coverage of essential services'], ['health-spending-pc-ppp', 'Money spent per person']],
};
const MULTI: Record<string, [string, string][]> = { ...M0, 'death rate': M0['mortality'], 'mortality rate': M0['mortality'], 'deaths': M0['mortality'], 'death': M0['mortality'], 'health expenditure': M0['health spending'], 'healthcare spending': M0['health spending'], 'healthcare expenditure': M0['health spending'], 'spending on health': M0['health spending'], 'healthcare costs': M0['health spending'], 'health costs': M0['health spending'], 'immunization': M0['vaccination'], 'immunisation': M0['vaccination'], 'vaccines': M0['vaccination'], 'vaccine': M0['vaccination'], 'vaccination coverage': M0['vaccination'], 'drinking water': M0['water'], 'safe water': M0['water'], 'clean water': M0['water'], 'aids': M0['hiv'] };
/** Questions about one person's health. The site has no answer to them, so it says so and points to care. */
export function personal(raw: string): 'crisis' | 'symptom' | null {
  const q = ` ${norm(raw)} `;
  if (/\b(kill myself|end my life|want to die|hurt myself|harm myself|suicidal|take my own life)\b/.test(q)) return 'crisis';
  if (/\b(i have|i feel|i am|i m|im|my (chest|head|stomach|heart|baby|child|son|daughter|mother|father|husband|wife|blood|sugar|pressure|test|result|results|symptoms?|pain|doctor|risk|chance|chances|medicine|medication|dose))\b/.test(q) || /\b(should i|can i take|how much .* should .* take|dose|dosage|diagnose|diagnosis|symptoms?|treatment for|cure for|side effects?|prescription)\b/.test(q)) return 'symptom';
  return null;
}
/** Words that ask for a cause. Comparisons of countries cannot answer them. */
export const asksCause = (raw: string) => /\b(cause|causes|caused|because of|due to|effect of|impact of|lead to|leads to|does .* (improve|reduce|increase|raise|lower)|make people)\b/.test(norm(raw));
export function lev(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp: number[] = [];
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1); } pp = p; p = c; }
  return p[b.length];
}
const STOP = new Set('the a an of in on for and or to is was are were what which show me compare with between from since until by versus vs how has have had been changed change over time last year years countries country highest lowest most least top bottom rank ranking share rate per capita data download trend trends chart graph map current latest total average history did does do many much people live region regions world does health'.split(' '));
export class Asker {
  names = new Map<string, Entity>(); byCode = new Map<string, Entity>(); ind = new Map<string, Light>(); syn = new Map<string, string>(); vocab: string[];
  constructor(ents: Entity[], inds: Light[]) {
    for (const e of ents) this.byCode.set(e.code, e);
    for (const e of ents) { const n = norm(e.name); this.names.set(n, e); this.names.set(n.replace(/\b(rep|republic|islamic|dem|arab|fed|sts|rb|pdr)\b/g, '').replace(/\s+/g, ' ').trim(), e); if (e.type !== 'aggregate') this.names.set(e.code.toLowerCase(), e); }
    for (const w of ['and', 'are', 'can', 'mar', 'per', 'tha', 'fin', 'pan', 'sen', 'ton', 'gab', 'men', 'bel', 'nor', 'mus', 'cub', 'rus', '']) if (!ents.some(e => norm(e.name) === w)) this.names.delete(w);
    for (const w of Object.keys(UNSURE)) this.names.delete(w); // “Congo, Rep.” must not claim the plain word Congo
    for (const [a, c] of Object.entries(ALIAS)) { const e = this.byCode.get(c); if (e) this.names.set(a, e); }
    for (const i of inds) { this.ind.set(i.id, i); this.syn.set(norm(i.title), i.id); this.syn.set(i.code.toLowerCase(), i.id); }
    for (const [w, id] of SYN) if (this.ind.has(id)) this.syn.set(w, id);
    this.vocab = [...new Set([...this.names.keys(), ...this.syn.keys(), ...Object.keys(MULTI), ...Object.keys(UNSURE)].flatMap(k => k.split(' ')).filter(w => w.length >= 5))];
  }
  parse(raw: string, force: { indicator?: string; entity?: string } = {}): Parsed {
    let q = ` ${norm(raw)} `; const corrected: string[] = [], known = new Set(this.vocab);
    q = ` ${q.trim().split(' ').map(w => { if (w.length < 5 || known.has(w) || STOP.has(w) || /\d/.test(w) || known.has(w.replace(/s$/, '')) || known.has(w + 's')) return w; const m = this.vocab.map(v => [lev(w, v, w.length >= 8 ? 2 : 1), v] as const).filter(x => x[0] <= (w.length >= 8 ? 2 : 1)).sort((a, b) => a[0] - b[0])[0]; if (m && m[0] > 0) { corrected.push(`${w} → ${m[1]}`); return m[1]; } return w; }).join(' ')} `;
    const out: Parsed = { text: raw, entities: [], indicators: [], intent: 'value', order: /\b(lowest|least|smallest|fewest|bottom|worst|poorest)\b/.test(q) ? 'low' : 'high', limit: 10, corrected, suggestions: [] };
    // Period
    const ys = [...q.matchAll(/\b(1[89]\d\d|20\d\d)\b/g)].map(m => +m[1]);
    if (/\b(since|after|from)\s+(1[89]\d\d|20\d\d)\b/.test(q) && ys.length === 1) out.from = ys[0]; else if (/\b(until|before|to)\s+(1[89]\d\d|20\d\d)\b/.test(q) && ys.length === 1) out.to = ys[0]; else if (ys.length >= 2) { out.from = Math.min(...ys); out.to = Math.max(...ys); } else if (ys.length === 1) out.from = out.to = ys[0];
    const lim = q.match(/\b(?:top|bottom)\s+(\d{1,2})\b|\b(\d{1,2})\s+(?:highest|lowest|largest|smallest|most|least)\b/); if (lim) out.limit = Math.max(1, Math.min(50, +(lim[1] ?? lim[2])));
    let rest = q; const eat = (w: string) => { rest = rest.replace(` ${w} `, '  '); };
    // Indicators first, so "Internet access" is gone before places are matched. Longest phrase wins.
    const phrases = [...this.syn.keys(), ...Object.keys(MULTI)].sort((a, b) => b.length - a.length);
    if (force.indicator && this.ind.has(force.indicator)) out.indicators.push(this.ind.get(force.indicator)!);
    for (const p of phrases) {
      const hit = [p, p + 's', p.replace(/s$/, '')].find(w => rest.includes(` ${w} `)); if (!hit) continue;
      const multi = !this.syn.has(p) || (MULTI[p] && !SYN.some(s => s[0] === p) && norm(this.ind.get(this.syn.get(p)!)?.title ?? '') !== p);
      if (multi) { const ch = MULTI[p].filter(c => this.ind.has(c[0])); eat(hit); if (!out.indicators.length && !out.ambiguousIndicator) out.ambiguousIndicator = ch.map(([id, note]) => ({ id, note, label: this.ind.get(id)!.title })); else if (out.indicators.length && !force.indicator && ch.length) { out.indicators.push(this.ind.get(ch[0][0])!); } continue; }
      const id = this.syn.get(p)!; eat(hit); if (!force.indicator && !out.indicators.some(i => i.id === id)) out.indicators.push(this.ind.get(id)!);
    }
    if (out.ambiguousIndicator && out.indicators.length && !force.indicator) { out.indicators.push(this.ind.get(out.ambiguousIndicator[0].id)!); delete out.ambiguousIndicator; }
    if (force.indicator) delete out.ambiguousIndicator;
    // Places
    const places = [...this.names.keys(), ...Object.keys(UNSURE)].filter(Boolean).sort((a, b) => b.length - a.length), found: { at: number; e: Entity }[] = [];
    for (const n of places) { const at = q.indexOf(` ${n} `); if (at < 0 || !rest.includes(` ${n} `)) continue; const u = UNSURE[n]; eat(n);
      if (u && !this.names.has(n)) { const f = force.entity && u.some(x => x[0] === force.entity) ? this.byCode.get(force.entity) : undefined; if (f) found.push({ at, e: f }); else out.ambiguousEntity ??= { word: n, choices: u.filter(x => this.byCode.has(x[0])).map(([id, note]) => ({ id, note, label: this.byCode.get(id)!.name })) }; }
      else { const e = this.names.get(n)!; if (!found.some(x => x.e.code === e.code)) found.push({ at, e }); } }
    out.entities = found.sort((a, b) => a.at - b.at).map(x => x.e);
    // Task
    const rank = /\b(highest|lowest|most|least|largest|smallest|biggest|top|bottom|fewest|rank|ranking|which countries|what countries|best|worst|richest|poorest)\b/.test(q);
    const group = out.entities.length === 1 && out.entities[0].type === 'aggregate' ? out.entities[0] : undefined;
    if (/\b(download|csv|export|excel)\b/.test(q)) { out.intent = 'download'; out.group = group; }
    else if (out.indicators.length >= 2 && out.entities.length < 2) { out.intent = 'relate'; out.group = group; }
    else if (rank && (out.entities.length === 0 || group)) { out.intent = 'rank'; out.group = group; out.entities = []; }
    else if (out.entities.length >= 2) out.intent = 'compare';
    else if (/\b(trend|trends|over time|history|historical|changed|change|since|evolution|growth of)\b/.test(q) || (out.from !== undefined && out.from !== out.to)) out.intent = 'trend';
    if (!out.indicators.length && !out.ambiguousIndicator) { const ws = rest.split(' ').filter(w => w.length > 3 && !STOP.has(w)); out.suggestions = [...this.ind.values()].map(i => [ws.filter(w => norm(i.title + ' ' + i.unit + ' ' + i.topics.join(' ')).includes(w.replace(/s$/, ''))).length, i] as const).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 6).map(x => x[1]); }
    return out;
  }
}
