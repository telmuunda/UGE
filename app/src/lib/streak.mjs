export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function previousLocalDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return localDate(new Date(year, month - 1, day - 1));
}

export function streakForActivity(streak, lastDay, today) {
  if (lastDay === today) return streak;
  return lastDay === previousLocalDate(today) ? streak + 1 : 1;
}

export function mergeActivityStreak(streak, lastDay, activityDays) {
  let mergedStreak = streak;
  let mergedLastDay = lastDay;
  const days = [...new Set(activityDays)].sort();
  for (const day of days) {
    if (day <= mergedLastDay) continue;
    mergedStreak = streakForActivity(mergedStreak, mergedLastDay, day);
    mergedLastDay = day;
  }
  return { streak: mergedStreak, lastDay: mergedLastDay };
}
