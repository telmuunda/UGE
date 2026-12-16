export function scoreLesson(total: number, misses: number, includesWritePage: boolean) {
  return {
    xp: 15 + (includesWritePage ? 10 : 0),
    acc: Math.round((total / (total + misses)) * 100),
  };
}

export function cappedDayProgress(days: number) {
  return Math.min(21, days);
}
