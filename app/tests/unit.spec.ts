import { expect, test } from '@playwright/test';

process.env.TZ = 'Asia/Ulaanbaatar';

const { localDate, previousLocalDate, streakForActivity } = await import('../src/lib/streak.mjs');
const { cappedDayProgress, scoreLesson } = await import('../src/lib/lesson-scoring');

test('streak advances across the Ulaanbaatar calendar-day boundary', () => {
  const justBeforeMidnight = new Date('2024-01-01T15:59:59.999Z');
  const midnight = new Date('2024-01-01T16:00:00.000Z');
  const today = localDate(midnight);
  const yesterday = previousLocalDate(today);

  expect(localDate(justBeforeMidnight)).toBe('2024-01-01');
  expect(today).toBe('2024-01-02');
  expect(yesterday).toBe('2024-01-01');
  expect(streakForActivity(4, yesterday, today)).toBe(5);
  expect(streakForActivity(5, today, today)).toBe(5);
  expect(streakForActivity(5, '2023-12-31', today)).toBe(1);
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

test('cookie consent migrates legacy progress only after a verified save', async () => {
  const cookies = new Map<string, string>();
  const localValues = new Map<string, string>([['uge.v1', JSON.stringify({
    name: 'Legacy learner',
    className: '10а',
    xp: 125,
    streak: 3,
    lastDay: '2026-12-03',
    days: ['2026-12-01', '2026-12-02', '2026-12-03'],
    done: ['u1l1'],
  })]]);
  const reads: string[] = [];
  let failProgressWrites = false;
  const cookieDocument = {
    get cookie() { return [...cookies].map(([name, value]) => `${name}=${value}`).join('; '); },
    set cookie(raw: string) {
      const [pair, ...attributes] = raw.split(';').map((part) => part.trim());
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (failProgressWrites && name.startsWith('uge.state.')) return;
      if (attributes.includes('Max-Age=0')) cookies.delete(name);
      else cookies.set(name, value);
    },
  };

  Object.defineProperty(globalThis, 'document', { configurable: true, value: cookieDocument });
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { protocol: 'https:', search: '' } });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key: string) { reads.push(key); return localValues.get(key) ?? null; },
      setItem(key: string, value: string) { localValues.set(key, value); },
      removeItem(key: string) { localValues.delete(key); },
    },
  });

  const { getCookieConsent, setCookieConsent } = await import('../src/lib/cookies');
  const { enableStatePersistence, getState } = await import('../src/lib/store');
  expect(getCookieConsent()).toBe(null);
  expect(getState().name).not.toBe('Legacy learner');
  expect(reads).toEqual([]);

  setCookieConsent('accepted');
  enableStatePersistence();
  expect(localValues.has('uge.v1')).toBe(false);
  const [, generation, count] = /^([ab]):([1-8])$/.exec(cookies.get('uge.state.meta')!)!;
  const saved = JSON.parse(decodeURIComponent(Array.from({ length: Number(count) }, (_, index) => cookies.get(`uge.state.${generation}.${index}`)).join(''))) as { name: string; streak: number; done: string[] };
  expect(saved).toMatchObject({ name: 'Legacy learner', streak: 3, done: ['u1l1'] });

  setCookieConsent('rejected');
  expect([...cookies]).toEqual([['uge.consent', 'rejected']]);

  localValues.set('uge.v1', JSON.stringify({ name: 'Keep this legacy copy' }));
  setCookieConsent('accepted');
  failProgressWrites = true;
  expect(() => enableStatePersistence()).toThrow();
  expect(localValues.get('uge.v1')).toBe(JSON.stringify({ name: 'Keep this legacy copy' }));
});
