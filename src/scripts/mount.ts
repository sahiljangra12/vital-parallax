/** Makes a chart live: fits its width, adds hover, keyboard reading, a table view and exports. */
import { renderChart, idealHeight, chartTable, type ChartModel, type Hover } from '@/lib/chart';
import { esc, num, slugDate, withUnit } from '@/lib/format';
import { raster, save, standalone, toCSV, toPDF, toXLSX } from '@/lib/files';
import { $$, say, theme } from './util';
import fontUrl from '@fontsource-variable/ibm-plex-sans/files/ibm-plex-sans-latin-wght-normal.woff2?url';
export const FONT = fontUrl;
export const safeName = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'chart';
const PREFIX = 'vitalparallax-';
export interface ExportOpt { width?: number; height?: number; scale?: number; font?: number }
export async function exportChart(m: ChartModel, f: string, spec?: unknown, o: ExportOpt = {}) {
  const w = o.width ?? 1000, h = o.height ?? Math.max(560, idealHeight(m, w) + 130), name = PREFIX + safeName(m.title ?? 'chart'), t = chartTable(m);
  if (f === 'csv') { save(`${name}.csv`, '\ufeff' + toCSV([...t.head, 'Unit', 'Source', 'About'], t.rows.map(r => [...r, m.y.unit, m.source ?? '', m.about ?? ''])), 'text/csv;charset=utf-8'); }
  else if (f === 'xlsx') save(`${name}.xlsx`, toXLSX([{ name: 'Data', head: t.head, rows: t.rows }, { name: 'About', head: ['Field', 'Value'], rows: [['Title', m.title ?? ''], ['Subtitle', m.subtitle ?? ''], ['Measure', m.y.label], ['Unit', m.y.unit], ['Source', m.source ?? ''], ['About', m.about ?? ''], ['Exported', slugDate(new Date().toISOString())], ...(m.notes ?? []).map(n => ['Note', n])] }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  else if (f === 'json') save(`${name}.json`, JSON.stringify({ title: m.title, measure: m.y.label, unit: m.y.unit, source: m.source, about: m.about, columns: t.head, rows: t.rows, ...(spec ? { specification: spec } : {}) }, null, 1), 'application/json');
  else { const svg = await standalone(renderChart(m, { width: w, height: h, font: o.font ?? 15, frame: true }).svg, theme(), FONT);
    if (f === 'svg') save(`${name}.svg`, svg, 'image/svg+xml'); else if (f === 'pdf') { const b = await raster(svg, w, h, 2.4, 'image/jpeg'); save(`${name}.pdf`, toPDF(new Uint8Array(await b.arrayBuffer()), Math.round(w * 2.4), Math.round(h * 2.4)), 'application/pdf'); } else save(`${name}.png`, await raster(svg, w, h, o.scale ?? (f === 'png-hd' ? 4 : 2), 'image/png')); }
  say('File saved');
}
export function tableHTML(m: ChartModel) { const t = chartTable(m), d = m.y.decimals; return `<div class="tbl fix" tabindex="0" role="region" aria-label="Data table"><table><caption>${esc(m.title ?? m.y.label)}${m.y.unit ? `, ${esc(m.y.unit)}` : ''}</caption><thead><tr>${t.head.map((h, i) => `<th scope="col"${i ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((v, i) => (i ? `<td class="n">${typeof v === 'number' ? num(v, d) : v === null ? 'No data' : esc(v)}</td>` : `<th scope="row">${esc(v)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`; }
export class LiveChart {
  model!: ChartModel; hover: Hover | null = null; colors: Record<string, string> = {}; plot: HTMLElement; tip: HTMLElement; spec?: () => unknown; view: 'chart' | 'table' = 'chart'; private w = 0; at = -1;
  constructor(public el: HTMLElement, public o: { bar?: boolean; head?: boolean; height?: number; spec?: () => unknown } = {}) {
    this.plot = el.querySelector('.plot') ?? el.appendChild(Object.assign(document.createElement('div'), { className: 'plot' })); this.spec = o.spec; this.fixed = !!el.querySelector('script[type="application/json"]');
    this.tip = Object.assign(document.createElement('div'), { className: 'tip' }); this.tip.setAttribute('aria-hidden', 'true');
    new ResizeObserver(() => { const w = Math.round(this.plot.clientWidth); if (w && Math.abs(w - this.w) > 1 && this.model) this.draw(); }).observe(this.plot);
    this.plot.addEventListener('pointermove', e => this.move(e)); this.plot.addEventListener('pointerdown', e => this.move(e)); this.plot.addEventListener('pointerleave', () => this.hide());
    this.plot.addEventListener('keydown', e => { if (!this.hover || !['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(e.key)) return; e.preventDefault(); const y = this.hover.years; if (e.key === 'Escape') return this.hide(); this.at = e.key === 'Home' ? 0 : e.key === 'End' ? y.length - 1 : Math.max(0, Math.min(y.length - 1, this.at < 0 ? y.length - 1 : this.at + (e.key === 'ArrowRight' ? 1 : -1))); this.year(y[this.at], true); });
    if (o.bar !== false) this.bar();
  }
  set(m: ChartModel) { this.model = m; if (this.o.head !== false && !this.fixed) { const put = (c: string, t: string | undefined, tag: string, before: boolean) => { let e = this.el.querySelector<HTMLElement>(':scope>.' + c); if (!e) { e = document.createElement(tag); e.className = c; before ? this.el.insertBefore(e, this.plot) : this.plot.after(e); } e.textContent = t ?? ''; e.hidden = !t; }; put('ttl', m.title, 'h2', true); put('sub', m.subtitle, 'p', true); put('src', m.source, 'p', false); } this.draw(); }
  private fixed = false;
  draw() {
    this.w = Math.round(this.plot.clientWidth) || 720; this.plot.style.aspectRatio = ''; if (this.view === 'table') { this.plot.innerHTML = tableHTML(this.model); return; }
    const { title, subtitle, source, ...bare } = this.model, h = this.o.height ?? idealHeight(this.model, this.w), r = renderChart(bare as ChartModel, { width: this.w, height: h, font: this.w < 480 ? 12.5 : 13 });
    this.plot.innerHTML = r.svg; this.hover = r.hover; this.colors = r.colors; const svg = this.plot.querySelector('svg')!; svg.setAttribute('aria-label', `${title ?? this.model.y.label}. ${subtitle ?? ''} ${this.hover ? 'Use the arrow keys to read values year by year.' : 'A table with the same values is available below the chart.'}`); if (this.hover) { svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'application'); svg.setAttribute('aria-roledescription', 'chart'); } this.plot.append(this.tip);
  }
  hide() { this.tip.classList.remove('on'); this.plot.querySelector('.cross')?.remove(); this.at = -1; }
  place(x: number, y: number) { const t = this.tip, W = this.plot.clientWidth, w = t.offsetWidth, h = t.offsetHeight; t.style.transform = `translate(${Math.max(0, Math.min(W - w, x + 14 + w > W ? x - w - 14 : x + 14))}px,${Math.max(-8, y - h - 10 < 0 ? y + 16 : y - h - 10)}px)`; t.classList.add('on'); }
  move(e: PointerEvent) {
    if (this.view === 'table') return; const b = this.plot.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, m = (e.target as Element).closest?.('[data-tip]');
    if (m) { const [a, ...r] = m.getAttribute('data-tip')!.split('\n'); this.tip.innerHTML = `<b>${esc(a)}</b>${r.filter(Boolean).map(esc).join('<br>')}`; return this.place(x, y); }
    if (this.hover) { const h = this.hover, v = h.from + ((x - h.x0) / (h.x1 - h.x0)) * (h.to - h.from); if (x < h.x0 - 20 || x > h.x1 + 30 || y < h.y0 - 10 || y > h.y1 + 24) return this.hide(); const yr = h.years.reduce((a, c) => (Math.abs(c - v) < Math.abs(a - v) ? c : a)); this.at = h.years.indexOf(yr); this.year(yr, false, y); } else this.hide();
  }
  year(yr: number, speak: boolean, py = 40) {
    const h = this.hover!, x = h.x0 + ((yr - h.from) / (h.to - h.from || 1)) * (h.x1 - h.x0), svg = this.plot.querySelector('svg')!; svg.querySelector('.cross')?.remove(); svg.insertAdjacentHTML('beforeend', `<line class="cross" x1="${x}" x2="${x}" y1="${h.y0}" y2="${h.y1}" stroke="var(--muted)" stroke-width="1"/>`);
    const it = this.model.series!.map(s => ({ s, v: s.pts.find(p => p[0] === yr)?.[1] })).filter(q => q.v !== undefined).sort((a, b) => b.v! - a.v!), a = this.model.y, f = (v: number) => withUnit(v, a.unit, a.kind, a.decimals);
    this.tip.innerHTML = `<b>${yr}</b>${it.map(q => `<i style="background:${this.colors[q.s.id]}"></i>${esc(q.s.name)}: ${esc(f(q.v!))}`).join('<br>')}`; this.place(x, py); if (speak) say(`${yr}. ${it.map(q => `${q.s.name} ${f(q.v!)}`).join('. ')}`);
  }
  bar() {
    const d = document.createElement('div'); d.className = 'bar'; d.innerHTML = `<button class="btn sm" data-a="view" aria-pressed="false">Show table</button><div class="pop"><button class="btn sm" data-a="open" aria-haspopup="true" aria-expanded="false">Download</button><div hidden>${[['png', 'PNG image'], ['png-hd', 'PNG, high resolution'], ['svg', 'SVG image'], ['pdf', 'PDF'], ['csv', 'CSV data'], ['xlsx', 'Excel workbook'], ['json', 'JSON data']].map(([k, n]) => `<button data-f="${k}">${n}</button>`).join('')}</div></div>${document.fullscreenEnabled ? '<button class="btn sm" data-a="full">Fullscreen</button>' : ''}`;
    this.el.append(d); const pop = d.querySelector<HTMLElement>('.pop>div')!, op = d.querySelector<HTMLElement>('[data-a=open]')!, close = () => { pop.hidden = true; op.setAttribute('aria-expanded', 'false'); };
    d.addEventListener('click', async e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      if (b.dataset.a === 'view') { this.view = this.view === 'chart' ? 'table' : 'chart'; b.textContent = this.view === 'chart' ? 'Show table' : 'Show chart'; b.setAttribute('aria-pressed', String(this.view === 'table')); this.draw(); }
      else if (b.dataset.a === 'open') { pop.hidden = !pop.hidden; op.setAttribute('aria-expanded', String(!pop.hidden)); if (!pop.hidden) { pop.querySelector('button')!.focus(); const r = pop.getBoundingClientRect(); pop.style.left = r.right > innerWidth - 8 ? `${innerWidth - 8 - r.right}px` : '0'; } }
      else if (b.dataset.a === 'full') document.fullscreenElement ? document.exitFullscreen() : this.el.requestFullscreen();
      else if (b.dataset.f) { close(); try { await exportChart(this.model, b.dataset.f, this.spec?.()); } catch (x) { say(x instanceof Error ? x.message : 'The file could not be saved'); } } });
    document.addEventListener('click', e => { if (!d.contains(e.target as Node)) close(); }); d.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { close(); op.focus(); } });
  }
}
let done = false;
export function mountAll() {
  if (done) return; done = true;
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const el = e.target as HTMLElement, m = JSON.parse(el.querySelector('script[type="application/json"]')!.textContent!); const spec = el.dataset.spec; new LiveChart(el, { height: el.dataset.h ? +el.dataset.h : undefined, spec: spec ? () => spec : undefined }).set(m); }), { rootMargin: '300px' });
  $$('[data-chart]').forEach(e => io.observe(e));
}
