import { useSyncExternalStore } from 'react';
export type State = {
  onboarded: boolean; name: string; className: string; theme: 'light' | 'dark';
  xp: number; streak: number; lastDay: string; days: string[]; done: string[]; demo: boolean; goal: number;
};
const KEY = 'uge.v1';
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => localDate();
export function previousLocalDate(d: Date) {
  const y = new Date(d);
  y.setDate(y.getDate() - 1);
  return localDate(y);
}
export function nextStreak(streak: number, lastDay: string, today: string, yesterday: string) {
  return lastDay === today ? streak : lastDay === yesterday ? streak + 1 : 1;
}
const seed: State = { onboarded: false, name: 'Тэмүүжин', className: '11б', theme: 'light', xp: 340, streak: 6, lastDay: '', days: [], done: ['u1l1', 'u1l2', 'u1l3', 'u2l1'], demo: false, goal: 21 };
function load(): State {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) return { ...seed, ...s }; } catch { /* ignore */ }
  // seed six previous days so the 21-day tracker is not empty on stage
  const days: string[] = []; for (let i = 6; i >= 1; i--) { const d = new Date(Date.now() - i * 864e5); days.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); }
  return { ...seed, days, lastDay: days[days.length - 1] };
}
let state = load();
const subs = new Set<() => void>();
export function setState(p: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof p === 'function' ? p(state) : p) };
  localStorage.setItem(KEY, JSON.stringify(state)); subs.forEach((f) => f());
}
export function useStore() { return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state); }
export const getState = () => state;
/** Call when a lesson finishes: XP, streak by local date, 21-day tracker. */
export function completeLesson(id: string, xp: number) {
  const now = new Date();
  const t = localDate(now);
  const yd = previousLocalDate(now);
  setState((s) => {
    const streak = nextStreak(s.streak, s.lastDay, t, yd);
    return { xp: s.xp + xp, streak, lastDay: t, days: s.days.includes(t) ? s.days : [...s.days, t], done: s.done.includes(id) ? s.done : [...s.done, id] };
  });
}
export function didToday() { return state.days.includes(today()); }
