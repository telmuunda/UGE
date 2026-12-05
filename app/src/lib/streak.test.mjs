import test from 'node:test';
import assert from 'node:assert/strict';
import { localDate, mergeActivityStreak, previousLocalDate, streakForActivity } from './streak.mjs';

test('same-day activity keeps the current streak', () => {
  assert.equal(streakForActivity(4, '2026-12-06', '2026-12-06'), 4);
});

test('activity on the next local calendar day increments the streak', () => {
  assert.equal(streakForActivity(4, '2026-12-05', '2026-12-06'), 5);
});

test('a missed local calendar day resets the streak', () => {
  assert.equal(streakForActivity(4, '2026-12-04', '2026-12-06'), 1);
});

test('the first qualifying activity starts a streak at one', () => {
  assert.equal(streakForActivity(0, '', '2026-12-06'), 1);
});

test('migration counts each consecutive memory-only activity day', () => {
  assert.deepEqual(
    mergeActivityStreak(2, '2026-12-01', ['2026-12-03', '2026-12-02', '2026-12-04']),
    { streak: 5, lastDay: '2026-12-04' },
  );
});

test('local dates cross month and year boundaries', () => {
  assert.equal(previousLocalDate('2026-01-01'), '2025-12-31');
  assert.equal(streakForActivity(4, '2025-12-31', '2026-01-01'), 5);
  assert.equal(previousLocalDate('2024-03-01'), '2024-02-29');
  assert.equal(localDate(new Date('2025-12-31T15:59:59.000Z')), '2025-12-31');
  assert.equal(localDate(new Date('2025-12-31T16:00:00.000Z')), '2026-01-01');
});
