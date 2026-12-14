import test from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { providers, outage } from './providers.js';
import { createTracker } from './tracker.js';
const track = createTracker(providers);

test('fresh data is verified', async () => assert.equal((await track('ocean', 'CSQU3054383')).state, 'VERIFIED'));
test('old event is stale', async () => assert.equal((await track('air', '098-76543213')).state, 'STALE'));
test('bad check digit is rejected', async () => assert.equal((await track('ocean', 'CSQU3054384')).state, 'UNAVAILABLE'));
test('outage without history is unavailable', async () => {
  outage.add('courier');
  assert.equal((await track('courier', 'TEST-001')).state, 'UNAVAILABLE');
  outage.delete('courier');
});
test('outage after success returns stale cached data', async () => {
  await track('air', '176-12345675'); outage.add('air');
  const r = await track('air', '176-12345675');
  assert.equal(r.state, 'STALE'); assert.equal(r.data.status, 'ARRIVED');
  outage.delete('air');
});

const odd = { id: 'odd', valid: () => true,
  track: async () => ({ status: 'UNKNOWN', location: 'BLR', eventTime: new Date().toISOString() }) };

test('unrecognised status is unverified', async () =>
  assert.equal((await createTracker([odd])('odd', 'X1')).state, 'UNVERIFIED'));

test('unrecognised status is not reused after a restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'trk-'));
  const log = join(dir, 'history.jsonl');
  await createTracker([odd], log)('odd', 'X1');
  const down = { ...odd, track: async () => { throw new Error('down'); } };
  assert.equal((await createTracker([down], log)('odd', 'X1')).state, 'UNAVAILABLE');
  rmSync(dir, { recursive: true });
});
