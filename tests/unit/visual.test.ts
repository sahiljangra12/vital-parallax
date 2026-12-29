/** Visual regression of the chart engine. The input is fixed and invented, so only a change in drawing can change the result. Update on purpose with: npx vitest run -u */
import { expect, it } from 'vitest'; import { renderChart, type ChartModel } from '@/lib/chart';
const y = { label: 'Example', unit: '%', kind: 'share' as const, decimals: 1 }, M: Record<string, ChartModel> = {
  line: { type: 'line', y, series: [{ id: 'a', name: 'A', pts: [[2000, 10], [2010, 30], [2020, 45]], band: [[2000, 8, 12], [2010, 25, 35], [2020, 40, 50]] }, { id: 'b', name: 'B', pts: [[2000, 60], [2020, 20]] }], source: 'Source: example.' },
  bar: { type: 'bar', y, rows: [{ id: 'a', name: 'A', values: [40] }, { id: 'b', name: 'B', values: [15] }, { id: 'c', name: 'C', values: [null] }], keys: ['2020'] },
  interval: { type: 'interval', y, rows: [{ id: 'a', name: 'A', values: [40, 30, 55] }, { id: 'b', name: 'B', values: [15, 12, 19] }], keys: ['v', 'l', 'h'] },
  pyramid: { type: 'pyramid', y, rows: [{ id: '0', name: '0–4', values: [6, 5.8] }, { id: '1', name: '5–9', values: [5, 5.1] }] },
  box: { type: 'box', y, groups: [{ name: 'G', values: [1, 2, 3, 4, 9, 30].map((v, i) => ({ name: 'N' + i, v })) }] },
};
it.each(Object.keys(M))('%s keeps its drawing', k => { for (const w of [320, 900]) expect(renderChart(M[k], { width: w, height: 360 }).svg).toMatchSnapshot(); });
