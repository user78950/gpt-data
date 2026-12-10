import test from 'node:test';
import assert from 'node:assert/strict';
import { isTenderOpen } from './tender-time.mjs';

const now = new Date('2026-12-10T09:00:00+09:00');
test('filters a closed tender using Korea time', () => {
  assert.equal(isTenderOpen('2026-12-09 12:00:00', now), false);
  assert.equal(isTenderOpen('2026-12-10 10:00:00', now), true);
  assert.equal(isTenderOpen(null, now), true);
});
