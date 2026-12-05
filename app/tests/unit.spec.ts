import { expect, test } from '@playwright/test';

process.env.TZ = 'Asia/Ulaanbaatar';

const { localDate, nextStreak, previousLocalDate } = await import('../src/lib/store');
const { cappedDayProgress, scoreLesson } = await import('../src/lib/lesson-scoring');

test('streak advances across the Ulaanbaatar calendar-day boundary', () => {
  const justBeforeMidnight = new Date('2024-01-01T15:59:59.999Z');
  const midnight = new Date('2024-01-01T16:00:00.000Z');
  const today = localDate(midnight);
  const yesterday = previousLocalDate(midnight);

  expect(localDate(justBeforeMidnight)).toBe('2024-01-01');
  expect(today).toBe('2024-01-02');
  expect(yesterday).toBe('2024-01-01');
  expect(nextStreak(4, yesterday, today, yesterday)).toBe(5);
  expect(nextStreak(5, today, today, yesterday)).toBe(5);
  expect(nextStreak(5, '2023-12-31', today, yesterday)).toBe(1);
});

test('21-day progress stops at the goal', () => {
  expect(cappedDayProgress(20)).toBe(20);
  expect(cappedDayProgress(21)).toBe(21);
  expect(cappedDayProgress(25)).toBe(21);
});

test('lesson score applies miss accuracy and write-page XP', () => {
  expect(scoreLesson(4, 0, false)).toEqual({ xp: 15, acc: 100 });
  expect(scoreLesson(4, 2, true)).toEqual({ xp: 25, acc: 67 });
});
