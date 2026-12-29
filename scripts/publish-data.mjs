// Verified snapshot -> optimised public files under public/data/v1. Written in JavaScript on purpose, so the Python
// pipeline and the published files can be compared as two separate implementations (tests/scientific).
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const S = process.env.SNAPSHOT_DIR ?? 'snapshot/current', O = 'public/data/v1';
const J = f => JSON.parse(readFileSync(`${S}/${f}`, 'utf8'));
const man = J('manifest.json');
for (const [f, h] of Object.entries(man.files)) if (createHash('sha256').update(readFileSync(`${S}/${f}`)).digest('hex') !== h) throw new Error(`integrity check failed: ${f}`);
const ents = J('entities.json'), cat = J('catalog.json'), val = J('validation.json'), quar = J('quarantine.json');
// Published uncertainty intervals, kept beside the values they belong to.
const ivl = {};
if (existsSync(`${S}/intervals.csv.gz`)) for (const l of gunzipSync(readFileSync(`${S}/intervals.csv.gz`)).toString('utf8').split('\n').slice(1)) { if (!l) continue; const [i, e, y, lo, hi] = l.split(','); ((ivl[i] ??= {})[e] ??= {})[y] = [+lo, +hi]; }
const cross = existsSync(`${S}/crosscheck.json`) ? J('crosscheck.json') : { tests: [] };
const rules = JSON.parse(readFileSync('registry/data-rules.json', 'utf8'));
// Of the World Bank's 79 groups, publish the analytical regions, the income groups and a few widely used ones.
const KEEP = new Set(['AFE', 'AFW', 'ARB', 'EUU', 'LDC', 'OED', 'SST', 'FCV', 'LMY']);
const src = JSON.parse(readFileSync('registry/sources.json', 'utf8')), SRCN = Object.fromEntries(src.map(s => [s.id, s.attribution]));
const keep = e => ents[e].type !== 'aggregate' || ents[e].group !== 'other' || KEEP.has(e);
const obs = {};
const lines = gunzipSync(readFileSync(`${S}/observations.csv.gz`)).toString('utf8').split('\n');
for (let i = 1; i < lines.length; i++) {
  if (!lines[i]) continue;
  const [ind, e, y, v] = lines[i].split(',');
  if (!keep(e)) continue;
  ((obs[ind] ??= {})[e] ??= []).push([+y, +v]);
}
// 10 significant digits: more than any source reports, and enough for exact population counts.
const r = v => +v.toPrecision(10);
const pack = pts => { const s = pts[0][0], n = pts.at(-1)[0] - s + 1, v = Array(n).fill(null); for (const [y, x] of pts) v[y - s] = r(x); return { s, v }; };
rmSync('public/data', { recursive: true, force: true });
for (const d of ['indicators', 'countries', 'validation', 'csv']) mkdirSync(`${O}/${d}`, { recursive: true });
const W = (f, o) => writeFileSync(`${O}/${f}`, JSON.stringify(o));
const used = new Set(), byEntity = {}, light = [];
const cell = v => /[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
for (const c of cat) {
  const data = {};
  const has = !!ivl[c.id] && Object.keys(ivl[c.id]).length > 0;
  let csv = `entity_code,entity,entity_type,year,value${has ? ',low,high' : ''},unit,source,release\n`; const tail = [cell(c.unit), cell(SRCN[c.source]), cell(String(c.release))].join(',');
  // Reference year: the latest year with at least 75% of the best country coverage. Rankings and map defaults use it.
  const cov = {};
  for (const e of Object.keys(obs[c.id]).sort()) {
    used.add(e); data[e] = pack(obs[c.id][e]); const iv = ivl[c.id]?.[e];
    if (iv) { data[e].l = data[e].v.map((_, k) => iv[data[e].s + k]?.[0] ?? null); data[e].h = data[e].v.map((_, k) => iv[data[e].s + k]?.[1] ?? null); for (const k of ['l', 'h']) data[e][k] = data[e][k].map(x => (x === null ? null : r(x))); }
    (byEntity[e] ??= {})[c.id] = data[e];
    for (const [y, v] of obs[c.id][e]) {
      if (ents[e].type !== 'aggregate') cov[y] = (cov[y] ?? 0) + 1;
      csv += [e, cell(ents[e].name), ents[e].type, y, v, ...(has ? iv?.[y] ?? ['', ''] : [])].join(',') + ',' + tail + '\n';
    }
  }
  c.n_obs = Object.values(obs[c.id]).reduce((a, v) => a + v.length, 0);
  const best = Math.max(...Object.values(cov));
  c.ref_year = Math.max(...Object.keys(cov).map(Number).filter(y => cov[y] >= 0.75 * best));
  c.ref_n = cov[c.ref_year];
  c.cautions = rules.cautions.filter(x => x.indicators.includes(c.id)).map(({ entity, note }) => ({ entity, note }));
  c.withheld = (val[c.id].withheld ?? []).length;
  W(`indicators/${c.id}.json`, { schema: 1, version: man.version, meta: c, coverage: cov, data });
  W(`validation/${c.id}.json`, val[c.id]);
  writeFileSync(`${O}/csv/${c.id}.csv`, csv);
  light.push(Object.fromEntries(['id', 'source', 'code', 'topics', 'title', 'unit', 'kind', 'decimals', 'first_year', 'last_year', 'ref_year', 'ref_n', 'n_countries', 'n_obs', 'release', 'retrieved', 'license', 'adj', 'num', 'den', 'est', 'n_intervals'].map(k => [k, c[k]])));
}
const all = Object.values(ents).filter(e => used.has(e.code)).sort((a, b) => a.name.localeCompare(b.name));
for (const e of all) if (e.type !== 'aggregate') W(`countries/${e.code}.json`, { schema: 1, version: man.version, entity: e, indicators: byEntity[e.code] });
W('manifest.json', { ...man, base: 'data/v1', n_published: light.reduce((a, l) => a + l.n_obs, 0) }); W('releases.json', man.history.slice().reverse());
W('countries.json', all.filter(e => e.type !== 'aggregate')); W('regions.json', all.filter(e => e.type === 'aggregate'));
W('indicators.json', light); W('sources.json', src); W('quarantine.json', quar); W('crosscheck.json', cross);
console.log(`published ${light.length} indicators, ${all.filter(e => e.type !== 'aggregate').length} economies, version ${man.version}`);

// ---- datasets with their own shape ----
const SP = process.env.SPECIAL_DIR ?? 'snapshot/special', idx = JSON.parse(readFileSync(`${SP}/index.json`, 'utf8')); mkdirSync(`${O}/special/pyramid`, { recursive: true });
const sp = {}; for (const [k, m] of Object.entries(idx)) { const b = readFileSync(`${SP}/${k}.json.gz`); if (createHash('sha256').update(b).digest('hex') !== m.sha256) throw new Error(`integrity check failed: ${k}`); sp[k] = JSON.parse(gunzipSync(b).toString('utf8')); }
W('special/index.json', idx);
if (sp.pyramids) sp.pyramids.ages = sp.pyramids.ages.map(a => a.replace(/\b0(\d)/g, '$1')); if (sp.baltimore) for (const h of sp.baltimore.hpsa) h.name = h.name.replace(/&amp;/g, '&');
if (sp.pyramids) { const { data, ...head } = sp.pyramids, names = {}; for (const [e, d] of Object.entries(data)) { if (!ents[e] || !keep(e)) continue; names[e] = ents[e].name; W(`special/pyramid/${e}.json`, { ...head, entity: e, name: ents[e].name, ...d }); } W('special/pyramids.json', { ...head, names }); 
  let c = 'entity_code,entity,year,status,sex,age_group,population\n'; for (const e of Object.keys(names)) { const d = data[e]; for (let i = 0; i < d.f.length; i += 5) head.ages.forEach((a, k) => { const y = d.s + i, st = y > head.last_estimate ? 'projection' : 'estimate'; c += `${e},${cell(names[e])},${y},${st},female,${a},${d.f[i][k]}\n${e},${cell(names[e])},${y},${st},male,${a},${d.m[i][k]}\n`; }); } writeFileSync(`${O}/csv/population-by-age-every-5-years.csv`, c); }
for (const k of ['quintiles', 'europe', 'us_history', 'forecasts', 'baltimore']) if (sp[k]) W(`special/${k}.json`, sp[k]);
if (sp.quintiles) { let c = 'measure,unit,country_code,country,survey_year,poorest,second,middle,fourth,richest\n'; for (const d of Object.values(sp.quintiles.data)) for (const [e, y, ...q] of d.rows) c += [cell(d.title), cell(d.unit), e, cell(ents[e]?.name ?? e), y, ...q].join(',') + '\n'; writeFileSync(`${O}/csv/health-by-wealth-group.csv`, c); }
if (sp.europe) { let c = 'geo,country,year,poorest,second,middle,fourth,richest,all\n'; for (const [g, y, ...q] of sp.europe.rows) c += [g, cell(sp.europe.names[g]), y, ...q.map(v => v ?? '')].join(',') + '\n'; writeFileSync(`${O}/csv/unmet-need-by-income-europe.csv`, c); }
if (sp.us_history) { const d = sp.us_history.data; let c = 'series,group,year,value\n'; for (const [k, rows] of Object.entries(d.life)) for (const [y, a, b] of rows) c += `life expectancy at birth (years),${k},${y},${a}\nage-adjusted death rate per 100000,${k},${y},${b}\n`; for (const [k, rows] of Object.entries(d.causes)) for (const [y, v] of rows) c += `age-adjusted death rate per 100000,${cell(k)},${y},${v}\n`; writeFileSync(`${O}/csv/us-mortality-since-1900.csv`, c); }
if (sp.baltimore) { const b = sp.baltimore, M = Object.keys(b.measures); let c = ['tract', 'population', 'median_income', 'median_income_moe90', 'poverty_pct', 'poverty_moe90', 'no_vehicle_pct', 'no_vehicle_moe90', 'uninsured_pct', 'uninsured_moe90', ...M.flatMap(m => [m + '_pct', m + '_low95', m + '_high95'])].join(',') + '\n';
  for (const f of b.tracts.features) { const a = b.tract_acs[f.id] ?? {}, p = b.tract_places[f.id] ?? {}; c += [f.id, a.pop, a.income, a.income_moe, a.poverty, a.poverty_moe, a.no_vehicle, a.no_vehicle_moe, a.uninsured, a.uninsured_moe, ...M.flatMap(m => p[m] ?? ['', '', ''])].map(v => v ?? '').join(',') + '\n'; } writeFileSync(`${O}/csv/baltimore-tracts.csv`, c); }
if (sp.forecasts) { const r = sp.forecasts.results; let c = 'comparison,model,forecasts,wis,relative_wis,relative_log_wis,mae,rmse,bias,coverage50,coverage95\n'; const add = (n, x) => { for (const q of x?.rows ?? []) c += [n, q.model, q.n, q.wis, q.rel_wis, q.rel_lwis, q.mae, q.rmse, q.bias, q.c50, q.c95].join(',') + '\n'; }; for (const [k, x] of Object.entries(r.seasons)) add(`season ${k}`, x); for (const [k, x] of Object.entries(r.horizons)) add(`all seasons, horizon ${k}`, x); for (const [k, x] of Object.entries(r.trio)) add(`2026-27 with Trio, horizon ${k}`, x); writeFileSync(`${O}/csv/flusight-scores.csv`, c); }
console.log('special datasets:', Object.keys(sp).join(', '));
