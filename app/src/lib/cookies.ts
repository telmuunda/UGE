import { useSyncExternalStore } from 'react';
import { revokeConsent } from './consent.mjs';

export type CookieConsent = 'accepted' | 'rejected' | null;

const CONSENT_COOKIE = 'uge.consent';
const STATE_PREFIX = 'uge.state.';
const STATE_MANIFEST = `${STATE_PREFIX}meta`;
const LANGUAGE_COOKIE = 'uge.lang';
const MAX_AGE = 400 * 24 * 60 * 60;
const CHUNK_SIZE = 3000;
const MAX_CHUNKS = 8;
const consentSubs = new Set<() => void>();
const errorSubs = new Set<() => void>();
let cookieError = '';

function showCookieError(error: unknown) {
  cookieError = error instanceof Error ? error.message : 'Cookie хадгалах үед алдаа гарлаа.';
  errorSubs.forEach((listener) => listener());
}

export function reportCookieStorageError(error: unknown) { showCookieError(error); }
export function getCookieError() { return cookieError; }
export function useCookieError() {
  return useSyncExternalStore((listener) => (errorSubs.add(listener), () => errorSubs.delete(listener)), () => cookieError);
}
export function clearCookieError() {
  cookieError = '';
  errorSubs.forEach((listener) => listener());
}

function readCookie(name: string): string | null {
  const entry = document.cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : null;
}

function writeCookie(name: string, value: string) {
  try {
    document.cookie = `${name}=${value}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    if (readCookie(name) !== value) throw new Error(`Could not save the ${name} cookie. Check browser cookie settings or storage limits.`);
  } catch (error) {
    showCookieError(error);
    throw error;
  }
}

function deleteCookie(name: string) {
  try {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    if (readCookie(name) !== null) throw new Error(`Could not remove the ${name} cookie.`);
  } catch (error) {
    showCookieError(error);
    throw error;
  }
}

function cookieNames(prefix: string): string[] {
  return document.cookie.split(';').map((part) => part.trim().split('=', 1)[0]).filter((name) => name.startsWith(prefix));
}

function clearGeneration(generation: string) {
  cookieNames(`${STATE_PREFIX}${generation}.`).forEach(deleteCookie);
}

function manifest(): { generation: string; count: number } | null {
  const value = readCookie(STATE_MANIFEST);
  if (value === null) return null;
  const match = /^(a|b):([1-8])$/.exec(value);
  if (!match) {
    const error = new Error('Saved progress cookies are incomplete or invalid.');
    showCookieError(error);
    throw error;
  }
  return { generation: match[1], count: Number(match[2]) };
}

function readGeneration(generation: string, count: number): unknown {
  const chunks: string[] = [];
  for (let i = 0; i < count; i++) {
    const chunk = readCookie(`${STATE_PREFIX}${generation}.${i}`);
    if (chunk === null) {
      const error = new Error('Saved progress cookies are incomplete. Keep this browser data and check its cookie settings.');
      showCookieError(error);
      throw error;
    }
    chunks.push(chunk);
  }
  try { return JSON.parse(decodeURIComponent(chunks.join(''))) as unknown; }
  catch (error) {
    showCookieError(error);
    throw error;
  }
}

export function readSavedState(): unknown | null {
  const saved = manifest();
  return saved ? readGeneration(saved.generation, saved.count) : null;
}

export function writeSavedState(value: unknown) {
  const previous = manifest();
  const generation = previous?.generation === 'a' ? 'b' : 'a';
  const encoded = encodeURIComponent(JSON.stringify(value));
  const chunks = encoded.match(new RegExp(`.{1,${CHUNK_SIZE}}`, 'g')) ?? [''];
  if (chunks.length > MAX_CHUNKS) {
    const error = new Error('Saved progress is too large for this browser’s cookie storage limit. Your in-memory progress is unchanged.');
    showCookieError(error);
    throw error;
  }

  try {
    chunks.forEach((chunk, index) => writeCookie(`${STATE_PREFIX}${generation}.${index}`, chunk));
    const verified = readGeneration(generation, chunks.length);
    if (JSON.stringify(verified) !== JSON.stringify(value)) throw new Error('Saved progress did not verify after writing cookies.');
    writeCookie(STATE_MANIFEST, `${generation}:${chunks.length}`);
  } catch (error) {
    try { clearGeneration(generation); }
    catch (cleanupError) { console.error('Could not clean up an incomplete progress-cookie write.', cleanupError); }
    showCookieError(error);
    throw error;
  }

  try {
    if (previous) clearGeneration(previous.generation);
    cookieNames(`${STATE_PREFIX}${generation}.`).filter((name) => {
      const index = Number(name.slice(`${STATE_PREFIX}${generation}.`.length));
      return Number.isInteger(index) && index >= chunks.length;
    }).forEach(deleteCookie);
  } catch (error) {
    console.error('Could not remove an older progress-cookie copy after saving.', error);
  }
}

export function readLanguageCookie(): 'cyrl' | 'mong' | null {
  const value = readCookie(LANGUAGE_COOKIE);
  return value === 'cyrl' || value === 'mong' ? value : null;
}

export function writeLanguageCookie(value: 'cyrl' | 'mong') {
  writeCookie(LANGUAGE_COOKIE, value);
}

export function clearPreferenceCookies() {
  const names = cookieNames(STATE_PREFIX);
  if (readCookie(LANGUAGE_COOKIE) !== null) names.push(LANGUAGE_COOKIE);
  names.sort((a, b) => Number(a !== STATE_MANIFEST) - Number(b !== STATE_MANIFEST));
  const errors: unknown[] = [];
  for (const name of names) {
    try { deleteCookie(name); }
    catch (error) { errors.push(error); }
  }
  if (errors.length) throw new AggregateError(errors, 'Could not remove all saved preference cookies.');
}

function readConsentCookie(): CookieConsent {
  const value = readCookie(CONSENT_COOKIE);
  if (value === 'accepted') {
    let saved: { generation: string; count: number } | null;
    try { saved = manifest(); }
    catch { return null; }
    if (!saved) return null;
    for (let i = 0; i < saved.count; i++) {
      if (readCookie(`${STATE_PREFIX}${saved.generation}.${i}`) === null) return null;
    }
  }
  return value === 'accepted' || value === 'rejected' ? value : null;
}

let consent = readConsentCookie();
export const getCookieConsent = () => consent;
export function useCookieConsent() {
  return useSyncExternalStore((listener) => (consentSubs.add(listener), () => consentSubs.delete(listener)), () => consent);
}
export function setCookieConsent(value: Exclude<CookieConsent, null>) {
  if (value === 'rejected') {
    consent = value;
    consentSubs.forEach((listener) => listener());
    revokeConsent(
      () => deleteCookie(CONSENT_COOKIE),
      () => writeCookie(CONSENT_COOKIE, value),
      clearPreferenceCookies,
    );
    return;
  }
  writeCookie(CONSENT_COOKIE, value);
  consent = value;
  consentSubs.forEach((listener) => listener());
}

export function clearConsentCookie() {
  if (readCookie(CONSENT_COOKIE) !== null) deleteCookie(CONSENT_COOKIE);
  consent = null;
  consentSubs.forEach((listener) => listener());
}
