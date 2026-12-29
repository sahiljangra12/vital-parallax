// Natural Earth 1:50m (public domain) -> simplified TopoJSON keyed by ISO 3166-1 alpha-3, matching World Bank codes.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { quantize } from 'topojson-client';
import iso from 'i18n-iso-countries';
const w = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
delete w.objects.land;
const pre = presimplify(w);
let t = simplify(pre, quantile(pre, 0.55));
t = quantize(t, 1e4);
const special = { Kosovo: 'XKX', 'Ashmore and Cartier Is.': 'X-Ashmore' }; // the second shares Australia's code in the source file
for (const g of t.objects.countries.geometries) {
  const name = g.properties.name;
  g.id = special[name] ?? (g.id ? iso.numericToAlpha3(String(g.id).padStart(3, '0')) : undefined) ?? `X-${name.replace(/\W+/g, '')}`;
  g.properties = { name };
}
mkdirSync('public/geography', { recursive: true });
writeFileSync('public/geography/world.json', JSON.stringify(t));
console.log('geography:', t.objects.countries.geometries.length, 'shapes');
