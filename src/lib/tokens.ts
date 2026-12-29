export type Theme = 'dark' | 'light';
/** One source for every colour. The layout turns this into CSS variables; exports use the values directly. */
export const TOKENS: Record<Theme, Record<string, string>> = {
  light: {
    bg: '#F6F9FA', surface: '#FFFFFF', raised: '#EAF1F2', line: '#D3DFE2', text: '#102327', muted: '#50656B',
    accent: '#006D72', 'accent-text': '#006D72', 'on-accent': '#FFFFFF', button: '#006D72', cyan: '#2268BC', violet: '#7658C7', coral: '#C93F4E', pos: '#0F7359', warn: '#8A5A00', crit: '#B5303F',
    s1: '#008F80', s2: '#A86200', s3: '#7658C7', s4: '#D9505F', s5: '#2268BC', s6: '#5B8E1F', s7: '#BF4A93', s8: '#8A7A00', ctx: '#9DAEB3',
    nodata: '#E4EAEC', 'nodata-ink': '#B7C4C8', border: '#FFFFFF', ocean: '#EEF4F6',
    q0: '#D5ECEA', q1: '#A9D7D3', q2: '#75BDB8', q3: '#3F9F9B', q4: '#157E7D', q5: '#045C60', q6: '#033C41',
    d0: '#A32F3E', d1: '#DE5966', d2: '#F1B4B9', d3: '#DDE4E6', d4: '#9CCFCB', d5: '#2E918E', d6: '#00565B',
  },
  dark: {
    bg: '#050D11', surface: '#0B181E', raised: '#11242B', line: '#21383F', text: '#F0F7F8', muted: '#A8BBC1',
    accent: '#47D9C5', 'accent-text': '#47D9C5', 'on-accent': '#04211F', button: '#0E8379', cyan: '#6AB3FF', violet: '#AC94FF', coral: '#FF858D', pos: '#47D9A5', warn: '#F0BE6A', crit: '#FF858D',
    s1: '#1FA694', s2: '#C98A2E', s3: '#9279E8', s4: '#EC6F79', s5: '#4A90E2', s6: '#6AA84A', s7: '#D069B0', s8: '#A79A2C', ctx: '#5A7078',
    nodata: '#16262C', 'nodata-ink': '#33484F', border: '#050D11', ocean: '#08161B',
    q0: '#0F3A3C', q1: '#125255', q2: '#176E6E', q3: '#1F8D89', q4: '#33AFA4', q5: '#62D1C2', q6: '#B3F0E5',
    d0: '#FFA3A9', d1: '#E2606C', d2: '#7E3E46', d3: '#3B4C52', d4: '#1B5C5C', d5: '#2AA296', d6: '#8BE8D8',
  },
};
export const cssVars = (t: Theme) => Object.entries(TOKENS[t]).map(([k, v]) => `--${k}:${v}`).join(';');
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Replace every var(--x), and every mix of two colours, by its value, so an exported file stands on its own. */
export const resolveVars = (svg: string, t: Theme) => svg.replace(/var\(--([\w-]+)\)/g, (m, k) => TOKENS[t][k] ?? m)
  .replace(/color-mix\(in oklab, (#\w{6}) (\d+)%, (#\w{6})\)/g, (_, a, p, b) => '#' + hex(a).map((v, i) => Math.round((v * +p + hex(b)[i] * (100 - +p)) / 100).toString(16).padStart(2, '0')).join(''));
