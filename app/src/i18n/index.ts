// Site-wide language layer: Cyrillic (default) or traditional Mongolian script.
// All UI strings live in strings.json (generated) and their script forms in mong.json (team-editable);
// strings not in the dictionary (dynamic text) go through the converter (lexicon first, then rules).
// In script mode a DOM pass rewrites text nodes + aria-label/title/placeholder/alt in place (React keeps
// its nodes), and CSS turns the page into vertical columns flowing left -> right.
// Content that must stay Cyrillic (exercise answers, transcripts, converter output) is marked translate="no".
import { useSyncExternalStore } from 'react';
import MONG from './mong.json';
import { data, loadConverter } from '../lib/data';
import { getCookieConsent, readLanguageCookie, writeLanguageCookie } from '../lib/cookies';

export type Lang = 'cyrl' | 'mong';
const KEY = 'uge.lang';
function readLegacyLanguage(): { value: Lang | null; removable: boolean } {
  if (getCookieConsent() !== 'accepted') return { value: null, removable: false };
  try {
    const saved = localStorage.getItem(KEY);
    return { value: saved === 'mong' || saved === 'cyrl' ? saved : null, removable: true };
  } catch (error) {
    console.error('Could not read the previous language preference; it has been left untouched.', error);
    return { value: null, removable: false };
  }
}
const cookieLanguage = getCookieConsent() === 'accepted' ? readLanguageCookie() : null;
const legacyRead = readLegacyLanguage();
const legacyLanguage = cookieLanguage ? null : legacyRead.value;
let lang: Lang = new URLSearchParams(location.search).get('lang') === 'mong' ? 'mong' : cookieLanguage ?? legacyLanguage ?? 'cyrl';
let changedWithoutConsent = false;
if (cookieLanguage && getCookieConsent() === 'accepted' && legacyRead.removable) {
  try { localStorage.removeItem(KEY); }
  catch (error) { console.error('Could not remove the previous language preference.', error); }
} else if (!cookieLanguage && getCookieConsent() === 'accepted' && legacyLanguage) {
  try {
    writeLanguageCookie(legacyLanguage);
    if (legacyRead.removable) localStorage.removeItem(KEY);
  } catch (error) {
    console.error('Could not migrate the previous language preference to cookies; the previous copy has been kept.', error);
  }
}
const subs = new Set<() => void>();
export const getLang = () => lang;
export function setLang(l: Lang) {
  if (getCookieConsent() === 'accepted') {
    writeLanguageCookie(l);
    try { localStorage.removeItem(KEY); }
    catch (error) { console.error('Could not remove the previous language preference.', error); }
  } else changedWithoutConsent = true;
  lang = l; apply(); subs.forEach((f) => f());
}
export function enableLanguagePersistence() {
  const legacy = readLegacyLanguage();
  const next = changedWithoutConsent ? lang : legacy.value ?? lang;
  writeLanguageCookie(next);
  if (legacy.removable) {
    try { localStorage.removeItem(KEY); }
    catch (error) { console.error('Could not remove the previous language preference.', error); }
  }
  lang = next; changedWithoutConsent = false; apply(); subs.forEach((f) => f());
}
export function clearLegacyLanguage() {
  localStorage.removeItem(KEY);
}
export function useLang() { return useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => lang); }

const DICT = MONG as Record<string, string>;
const CYR = /[А-Яа-яЁёӨөҮү0-9]/;
const cache = new Map<string, string>();
type ConverterModule = typeof import('../../../converter/index');
let converterModule: ConverterModule | undefined;
let converterPromise: Promise<void> | undefined;
function ensureConverter() {
  if (converterModule) return Promise.resolve();
  if (!converterPromise) {
    converterPromise = import('../../../converter/index')
      .then(async (module) => { await loadConverter(); converterModule = module; })
      .then(() => {
        converterPromise = undefined;
        if (lang === 'mong') { cache.clear(); revert(); apply(); }
      })
      .catch((error: unknown) => {
        converterPromise = undefined;
        console.error('Монгол бичгийн хөрвүүлэгчийг ачаалж чадсангүй', error);
        if (lang === 'mong') {
          try { setLang('cyrl'); }
          catch (storageError) {
            console.error('Could not save the fallback language preference.', storageError);
            lang = 'cyrl'; revert(); apply(); subs.forEach((f) => f());
          }
        }
      });
  }
  return converterPromise;
}
/** Cyrillic UI string -> traditional script (dictionary, then converter). */
export function toScript(s: string): string {
  const lead = s.match(/^\s*/)![0], trail = s.match(/\s*$/)![0], core = s.trim();
  if (!core) return s;
  let r = DICT[core] ?? cache.get(core);
  if (r === undefined) {
    const tools = converterModule, converter = data.converter;
    if (!tools || !converter) return s;
    r = /[А-Яа-яЁёӨөҮү]/.test(core) ? converter.cyrToTrad(core).text : tools.toMongDigits(core);
    r = r.replace(/:/g, '᠄').replace(/[0-9]/g, (d) => tools.toMongDigits(d));
    cache.set(core, r);
  }
  return lead + r + trail;
}
/** for code that builds strings itself (document.title etc.) */
export const t = (s: string) => (lang === 'mong' ? toScript(s) : s);

const orig = new Map<Text, { src: string; out: string }>();
const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
const skip = (el: Element | null) => !!el?.closest('[translate="no"],textarea,script,style,svg,.scriptflow,input');

function doText(n: Text) {
  const v = n.nodeValue ?? ''; const o = orig.get(n);
  if (o && v === o.out) return;
  if (!CYR.test(v) || skip(n.parentElement)) return;
  const out = toScript(v); orig.set(n, { src: v, out }); n.nodeValue = out;
}
function doAttrs(el: Element) {
  if (skip(el) && !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a); if (!v || !CYR.test(v)) continue;
    if (el.closest('[translate="no"]')) continue;
    el.setAttribute('data-i18n-' + a, v); el.setAttribute(a, toScript(v));
  }
}
function walk(root: Node) {
  if (root.nodeType === 3) { doText(root as Text); return; }
  if (root.nodeType !== 1) return;
  doAttrs(root as Element);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (n.nodeType === 3) doText(n as Text); else doAttrs(n as Element); }
}
let mo: MutationObserver | null = null;
function revert() {
  for (const [n, o] of orig) if (n.isConnected && n.nodeValue === o.out) n.nodeValue = o.src;
  orig.clear();
  for (const a of ATTRS) document.querySelectorAll(`[data-i18n-${a}]`).forEach((el) => { el.setAttribute(a, el.getAttribute('data-i18n-' + a)!); el.removeAttribute('data-i18n-' + a); });
}
export function apply() {
  const html = document.documentElement;
  if (lang === 'mong') {
    void ensureConverter();
    html.lang = 'mn-Mong'; html.classList.add('mong');
    walk(document.body);
    if (!mo) {
      mo = new MutationObserver((ms) => {
        for (const m of ms) {
          if (m.type === 'characterData') doText(m.target as Text);
          else if (m.type === 'attributes') { const el = m.target as Element; const v = el.getAttribute(m.attributeName!); if (v && CYR.test(v)) doAttrs(el); }
          else m.addedNodes.forEach(walk);
        }
      });
      mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    }
  } else {
    mo?.disconnect(); mo = null; revert();
    html.lang = 'mn'; html.classList.remove('mong');
  }
}
