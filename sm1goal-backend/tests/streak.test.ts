import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countStreak, streakTimeZone } from '../src/lib/streak';

test('streak starts today or yesterday and ignores duplicate and future days', () => {
  const today = '2026-12-04';
  assert.equal(countStreak([], today), 0);
  assert.equal(countStreak(['2026-12-04'], today), 1);
  assert.equal(countStreak(['2026-12-03', '2026-12-02'], today), 2);
  assert.equal(countStreak(['2026-12-02'], today), 0);
  assert.equal(countStreak(['2026-12-05', '2026-12-04', '2026-12-04', '2026-12-03', '2026-12-01'], today), 2);
});
test('streak crosses month, year and DST boundaries using calendar days', () => {
  assert.equal(countStreak(['2027-01-01', '2026-12-31', '2026-12-30'], '2027-01-01'), 3);
  assert.equal(countStreak(['2026-03-30', '2026-03-29', '2026-03-28'], '2026-03-30'), 3);
  assert.equal(streakTimeZone.parse('Europe/Warsaw'), 'Europe/Warsaw');
  assert.throws(() => streakTimeZone.parse('invalid/timezone'));
});
