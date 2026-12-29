import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
const dir = '.github/workflows/', files = readdirSync(dir).filter(f => f.endsWith('.yml'));
describe('workflows', () => {
  // The first deployments reported a passing live check that had tested nothing, because a pipe hid the failure.
  it.each(files)('%s stops when a piped command fails', f => { expect(readFileSync(dir + f, 'utf8')).toMatch(/\ndefaults:\n {2}run:\n {4}shell: bash\n/); });
  it('the live check fails when it is given no address', () => { expect(spawnSync('node', ['scripts/smoke.mjs', '']).status).toBe(2); });
});
