import { useSyncExternalStore } from 'react';
import { getCookieConsent, readSavedState, reportCookieStorageError, writeSavedState } from './cookies';
import { localDate, mergeActivityStreak, streakForActivity } from './streak.mjs';

export type State = {
  onboarded: boolean; name: string; className: string; theme: 'light' | 'dark';
  xp: number; streak: number; lastDay: string; days: string[]; done: string[]; demo: boolean; goal: number;
};
const KEY = 'uge.v1';
const seed: State = { onboarded: false, name: 'Тэмүүжин', className: '11б', theme: 'light', xp: 340, streak: 0, lastDay: '', days: [], done: ['u1l1', 'u1l2', 'u1l3', 'u2l1'], demo: false, goal: 21 };
let legacyStateSafeToRemove = false;
export { localDate };

type LegacyRead = { state: State | null; removable: boolean };
function readLegacyState(): LegacyRead {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { state: null, removable: true };
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return { state: null, removable: false };
    return { state: { ...seed, ...saved }, removable: true };
  } catch (error) {
    console.error('Could not read the previous saved learning data; it has been left untouched.', error);
    return { state: null, removable: false };
  }
}

function removeLegacyState() {
  try { localStorage.removeItem(KEY); }
  catch (error) { console.error('Could not remove the previous saved learning data.', error); }
}

function defaults(): State {
  return { ...seed };
}

function load(): State {
  if (getCookieConsent() !== 'accepted') return defaults();
  let saved: unknown | null;
  try { saved = readSavedState(); }
  catch (error) {
    reportCookieStorageError(error);
    const legacy = readLegacyState();
    return legacy.state ?? defaults();
  }
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    const legacy = readLegacyState();
    legacyStateSafeToRemove = legacy.removable;
    if (legacy.removable) removeLegacyState();
    return { ...seed, ...saved };
  }
  if (saved !== null) reportCookieStorageError(new Error('Saved progress cookies contain an invalid value.'));

  const legacy = readLegacyState();
  legacyStateSafeToRemove = legacy.removable;
  if (!legacy.state) return defaults();
  try {
    writeSavedState(legacy.state);
    if (legacy.removable) removeLegacyState();
  } catch (error) {
    console.error('Could not migrate saved learning data to cookies; the previous copy has been kept.', error);
  }
  return legacy.state;
}

let state = load();
const subs = new Set<() => void>();
const changedWithoutConsent = new Set<keyof State>();

function mergeLegacyState(legacy: State | null): State {
  if (!legacy) return state;
  if (changedWithoutConsent.size === 0) return legacy;

  const merged: State = { ...legacy };
  for (const key of changedWithoutConsent) {
    if (key === 'xp' || key === 'streak' || key === 'lastDay' || key === 'days' || key === 'done') continue;
    Object.assign(merged, { [key]: state[key] });
  }
  if (changedWithoutConsent.has('xp')) merged.xp = legacy.xp + Math.max(0, state.xp - seed.xp);
  if (changedWithoutConsent.has('done')) merged.done = [...new Set([...legacy.done, ...state.done])];
  if (changedWithoutConsent.has('days')) merged.days = [...new Set([...legacy.days, ...state.days])].sort();
  if (changedWithoutConsent.has('lastDay')) {
    const activity = mergeActivityStreak(legacy.streak, legacy.lastDay, [...state.days, state.lastDay]);
    merged.lastDay = activity.lastDay;
    merged.streak = activity.streak;
  }
  return merged;
}

export function enableStatePersistence() {
  const legacy = readLegacyState();
  const next = mergeLegacyState(legacy.state);
  writeSavedState(next);
  state = next;
  legacyStateSafeToRemove = legacy.removable;
  changedWithoutConsent.clear();
  if (legacy.removable) removeLegacyState();
  subs.forEach((f) => f());
}

export function clearLegacyState() {
  localStorage.removeItem(KEY);
}

export function resetState() {
  state = defaults();
  changedWithoutConsent.clear();
  subs.forEach((f) => f());
}

export function setState(p: Partial<State> | ((s: State) => Partial<State>)) {
  const patch = typeof p === 'function' ? p(state) : p;
  const next = { ...state, ...patch };
  if (getCookieConsent() === 'accepted') {
    writeSavedState(next);
    if (legacyStateSafeToRemove) removeLegacyState();
  } else {
    Object.keys(patch).forEach((key) => changedWithoutConsent.add(key as keyof State));
  }
  state = next;
  subs.forEach((f) => f());
}
export function useStore() { return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state); }
export const getState = () => state;
/** Call when a lesson finishes: XP, streak by local date, 21-day tracker. */
export function completeLesson(id: string, xp: number) {
  const t = localDate();
  setState((s) => ({
    xp: s.xp + xp,
    streak: streakForActivity(s.streak, s.lastDay, t),
    lastDay: t,
    days: s.days.includes(t) ? s.days : [...s.days, t],
    done: s.done.includes(id) ? s.done : [...s.done, id],
  }));
}
export function didToday() { return state.days.includes(localDate()); }
