/** The same value ranges as pipeline/validate.py, for display. tests/unit checks that both agree. */
export function bounds(kind: string, unit: string): [number, number] {
  if (kind === 'share') return [0, 100]; if (['count', 'ratio', 'rate'].includes(kind) || kind.startsWith('money')) return [0, Infinity]; if (kind === 'years') return [0, 120]; if (kind === 'growth') return [-200, Infinity];
  if (kind === 'index') { const m = unit.match(/\((\d+)[–-](\d+)\)$/); return m && +m[2] <= 100 ? [+m[1], +m[2]] : [0, Infinity]; } return [-Infinity, Infinity];
}
