/** Safe file writers: CSV, JSON, XLSX, PNG, SVG and PDF, all made in the browser. */
import { zipSync, strToU8 } from 'fflate';
import { resolveVars, type Theme } from './tokens';
import { esc } from './format';
export type Cell = string | number | null | undefined;
/** Text that a spreadsheet would run as a formula gets a leading apostrophe. Numbers are never touched. */
export const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
export function toCSV(head: string[], rows: Cell[][]): string {
  const c = (v: Cell) => { if (v === null || v === undefined) return ''; if (typeof v === 'number') return Number.isFinite(v) ? String(v) : ''; const s = safe(v); return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  return [head, ...rows].map(r => r.map(c).join(',')).join('\r\n') + '\r\n';
}
export function toXLSX(sheets: { name: string; head: string[]; rows: Cell[][] }[]): Uint8Array {
  const col = (i: number): string => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  const strip = (s: string) => esc(s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''));
  const sheet = (s: (typeof sheets)[0]) => `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${[s.head, ...s.rows].map((r, i) => `<row r="${i + 1}">${r.map((v, j) => v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${col(j)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(j)}${i + 1}" t="inlineStr"${i ? '' : ' s="1"'}><is><t xml:space="preserve">${strip(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${strip(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/styles.xml': strToU8(`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" applyFont="1" xfId="0"/></cellXfs></styleSheet>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheet(s)); });
  return zipSync(files, { level: 6 });
}
/** A one-page PDF that holds a JPEG. */
export function toPDF(jpg: Uint8Array, w: number, h: number): Uint8Array {
  const pw = 792, ph = Math.round((792 * h) / w), enc = new TextEncoder(), parts: Uint8Array[] = [], off: number[] = []; let n = 0;
  const add = (b: string | Uint8Array) => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); n += u.length; }, obj = (i: number, b: string) => { off[i] = n; add(`${i} 0 obj\n${b}\nendobj\n`); };
  add('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>'); obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pw} ${ph}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
  off[4] = n; add(`4 0 obj\n<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`); add(jpg); add('\nendstream\nendobj\n');
  const c = `q ${pw} 0 0 ${ph} 0 0 cm /I Do Q`; obj(5, `<</Length ${c.length}>>\nstream\n${c}\nendstream`);
  const x = n; add(`xref\n0 6\n0000000000 65535 f \n${off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  const out = new Uint8Array(n); let p = 0; for (const u of parts) { out.set(u, p); p += u.length; } return out;
}
export function save(name: string, data: string | Uint8Array | Blob, type = 'text/plain') {
  const b = data instanceof Blob ? data : new Blob([typeof data === 'string' ? data : (data as BlobPart)], { type }), u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
}
let fontCss: Promise<string> | null = null;
/** Embeds the typeface, so the picture looks the same on a machine that does not have it. */
export function standalone(svg: string, theme: Theme, fontUrl: string): Promise<string> {
  fontCss ??= fetch(fontUrl).then(r => r.arrayBuffer()).then(b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return `<style>@font-face{font-family:'IBM Plex Sans Variable';font-weight:100 900;src:url(data:font/woff2;base64,${btoa(s)}) format('woff2')}</style>`; }).catch(() => '');
  return fontCss.then(css => resolveVars(svg, theme).replace(/ data-tip="[^"]*"/g, '').replace(/(<svg[^>]*>)/, `$1${css}`));
}
export async function raster(svg: string, w: number, h: number, scale: number, type: 'image/png' | 'image/jpeg'): Promise<Blob> {
  const img = new Image(), u = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try { await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('The picture could not be drawn.')); img.src = u; }); await img.decode().catch(() => {}); await new Promise(r => setTimeout(r, 60));
    const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('The picture could not be saved.'))), type, 0.95)); } finally { URL.revokeObjectURL(u); }
}
