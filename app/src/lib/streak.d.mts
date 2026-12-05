export function localDate(date?: Date): string;
export function previousLocalDate(date: string): string;
export function streakForActivity(streak: number, lastDay: string, today: string): number;
export function mergeActivityStreak(streak: number, lastDay: string, activityDays: string[]): { streak: number; lastDay: string };
