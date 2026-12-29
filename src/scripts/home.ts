/** The moving dots on the home page. One dot stands for a fixed number of real people. Scene 0 is decorative, scenes 1 to 3 are drawn from data. */
import { json } from './util';
interface Home { n: number; mapRatio: number; map: string; pyr: string; pyrMax: number; life: string; lifeFrom: number; lifeMax: number; hiMap: string; hiPyr: string; hiLife: string; ages: string[] }
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0)), u16 = (s: string) => new Uint16Array(bytes(s).buffer);
const cine = document.querySelector<HTMLElement>('.cine')!, cv = cine.querySelector('canvas')!, g = cv.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)');
const axes = [...cine.querySelectorAll<SVGSVGElement>('.ax')], sleep = document.querySelector<HTMLButtonElement>('#cine-pause')!;
let D: Home, X: Float32Array[] = [], hi: Uint8Array[] = [], W = 0, H = 0, ph: Float32Array, dirty = true, paused = false, seen = true, col = { a: '#006D72', c: '#C93F4E' };
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), clamp = (v: number) => Math.max(0, Math.min(1, v));
/** Free area for the figures: right of the text on wide screens, above it on phones. */
function box() { const wide = W > 900; return wide ? { x: W * 0.4, y: H * 0.13, w: W * 0.56, h: H * 0.74 } : { x: 22, y: 84, w: W - 44, h: H * 0.46 - 60 }; }
function layout() {
  const r = cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * q); cv.height = Math.round(H * q); g.setTransform(q, 0, 0, q, 0, 0); const b = box(), n = D.n, m = u16(D.map), p = u16(D.pyr), l = u16(D.life);
  const wide = W > 900, mw = wide ? Math.min(W * 0.66, b.h / D.mapRatio) : Math.min(b.w + 30, b.h / D.mapRatio), mh = mw * D.mapRatio, mx = wide ? W - mw - W * 0.015 : (W - mw) / 2, my = wide ? (H - mh) / 2 : b.y + (b.h - mh) / 2, A = new Float32Array(2 * n), B = new Float32Array(2 * n), C = new Float32Array(2 * n);
  // Pyramid: three rows of dots per age group, so the bars keep a readable shape.
  const rows = 3, ah = (b.h - 40) / D.ages.length, mid = b.x + b.w / 2, step = Math.min((b.w / 2 - 34) / Math.ceil(D.pyrMax / rows), ah / rows * 1.05);
  // Life expectancy: columns one year wide, several dots across.
  const yrs = 37, cw = b.w / yrs, per = Math.max(2, Math.round(Math.sqrt((D.lifeMax * cw) / b.h * 1.0))), dy = Math.min(cw / per, (b.h - 30) / Math.ceil(D.lifeMax / per));
  for (let i = 0; i < n; i++) {
    A[2 * i] = mx + (m[2 * i] / 65535) * mw; A[2 * i + 1] = my + (m[2 * i + 1] / 65535) * mh;
    const k = p[2 * i] >> 1, s = p[2 * i] & 1 ? 1 : -1, j = p[2 * i + 1]; B[2 * i] = mid + s * (30 + step * (Math.floor(j / rows) + 0.5)); B[2 * i + 1] = b.y + b.h - 26 - (k + 0.5) * ah + ((j % rows) - 1) * ah * 0.29;
    const y = l[2 * i], z = l[2 * i + 1]; C[2 * i] = y === 255 ? -20 : b.x + y * cw + ((z % per) + 0.5) * (cw / per); C[2 * i + 1] = b.y + b.h - 28 - (Math.floor(z / per) + 0.5) * dy;
  }
  X = [new Float32Array(2 * n), A, B, C]; ribbon(0); axis(b, ah, mid, cw, step, rows); dirty = true;
}
/** Decorative opening: a slow ribbon of dots. It shows no measurement. */
function ribbon(t: number) { const R = X[0], n = D.n, wide = W > 900; for (let i = 0; i < n; i++) { const u = (ph[3 * i] + t * 0.000004) % 1, v = ph[3 * i + 1], x = wide ? W * (0.46 + 0.6 * u) : u * (W + 80) - 40, c = wide ? H * (1.16 - 1.04 * u) : H * 0.25, tw = Math.sin(u * 7.2 + t * 0.00016 + 0.6), th = (wide ? H * 0.15 : H * 0.09) * (0.35 + 0.65 * Math.abs(tw)); R[2 * i] = x; R[2 * i + 1] = c + Math.sin(u * 5.1 - t * 0.0001) * H * 0.045 + v * th * (tw < 0 ? -1 : 1); } }
function axis(b: { x: number; y: number; w: number; h: number }, ah: number, mid: number, cw: number, step: number, rows: number) {
  const T = (x: number, y: number, s: string, a = 'middle') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}">${s}</text>`; for (const a of axes) a.setAttribute('viewBox', `0 0 ${W} ${H}`);
  axes[1].innerHTML = D.ages.map((a, k) => (k % 2 === 0 ? T(mid, b.y + b.h - 26 - (k + 0.5) * ah + 4, a) : '')).join('') + T(mid - step * D.pyrMax / rows / 2 - 30, b.y + b.h, 'Men and boys') + T(mid + step * D.pyrMax / rows / 2 + 30, b.y + b.h, 'Women and girls');
  axes[2].innerHTML = [55, 60, 65, 70, 75, 80, 85].map(y => T(b.x + (y - D.lifeFrom) * cw, b.y + b.h - 6, String(y))).join('') + `<line x1="${b.x}" x2="${b.x + b.w}" y1="${b.y + b.h - 26}" y2="${b.y + b.h - 26}"/>` + T(b.x + b.w / 2, b.y + b.h + 14, 'Life expectancy at birth in the country, years');
}
const progress = () => { const r = cine.getBoundingClientRect(); return Math.max(0, Math.min(3, -r.top / innerHeight)); };
let base = 0, last = 0, at = -1;
function frame(now: number) {
  if (!seen || document.hidden) { last = 0; return; } requestAnimationFrame(frame); if (W <= 900 && last && now - last < 32 && progress() < 0.98) return; const f = progress(), live = f < 0.98 && !still.matches && !paused; if (last && live) base += Math.min(60, now - last); last = now; if (!live && !dirty && Math.abs(f - at) < 0.0005) return; if (live) ribbon(base); at = f; dirty = false; draw(f);
}
function draw(f: number) {
  let k = Math.min(2, Math.floor(f)), t = clamp((f - k - 0.22) / 0.6); if (still.matches) t = t < 0.5 ? 0 : 1; const A = X[k], B = X[k + 1], n = D.n, r = (W > 900 ? 1.75 : 1.25) * (f > 2 ? 1 - 0.18 * t : 1), moving = t > 0 && t < 1, small = W <= 900; g.clearRect(0, 0, W, H);
  // Colour marks the fact named in the text beside each scene.
  const near = t > 0.5 ? k + 1 : k, mark = near === 0 ? null : hi[near - 1]; for (const pass of [0, 1]) { g.fillStyle = pass ? col.c : col.a; g.globalAlpha = near === 0 ? 0.62 : 0.86; g.beginPath(); for (let i = 0; i < n; i++) { if ((mark ? mark[i] : ph[3 * i + 2] < 0.12 ? 1 : 0) !== pass) continue; const e = moving ? ease(clamp((t - ph[3 * i + 2] * 0.35) / 0.65)) : t, x = A[2 * i] + (B[2 * i] - A[2 * i]) * e, y = A[2 * i + 1] + (B[2 * i + 1] - A[2 * i + 1]) * e; if (small) g.rect(x - r, y - r, 2 * r, 2 * r); else { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); } } g.fill(); } g.globalAlpha = 1;
  const sc = k + t; axes.forEach((a, i) => { a.style.opacity = String(clamp(1 - Math.abs(sc - (i + 1)) * 6)); }); cine.dataset.scene = String(Math.round(sc));
}
const colors = () => { const s = getComputedStyle(document.documentElement); col = { a: s.getPropertyValue('--accent').trim(), c: s.getPropertyValue('--coral').trim() }; dirty = true; };
(async () => {
  try { D = await json<Home>('data/v1/home.json'); } catch { cine.classList.add('plain'); return; }
  hi = [bytes(D.hiMap), bytes(D.hiPyr), bytes(D.hiLife)]; let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; ph = Float32Array.from({ length: 3 * D.n }, (_, i) => (i % 3 === 1 ? (R() + R() + R()) / 1.5 - 1 : R())); colors(); layout();
  new ResizeObserver(() => layout()).observe(cv); new MutationObserver(colors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  new IntersectionObserver(e => { const was = seen; seen = e[0].isIntersecting; if (seen && !was) requestAnimationFrame(frame); }).observe(cine); document.addEventListener('visibilitychange', () => { if (!document.hidden) requestAnimationFrame(frame); }); still.addEventListener('change', () => { dirty = true; sleep.hidden = still.matches; });
  sleep.hidden = still.matches; sleep.onclick = () => { paused = !paused; sleep.setAttribute('aria-pressed', String(paused)); sleep.textContent = paused ? 'Play motion' : 'Pause motion'; }; requestAnimationFrame(frame); cine.dataset.ready = '1';
})();
