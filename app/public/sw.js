// ҮГЭ service worker: offline app shell (index + hashed assets), cache-first for fonts/models/data/OCR files.
const V = 'uge-v2';
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    let extra = []; try { extra = await (await fetch('precache.json')).json(); } catch {}
    let shell = []; try { const html = await (await fetch('./', { cache: 'no-cache' })).text(); shell = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|woff2|svg|png))"/g)].map((m) => m[1]); } catch {}
    await Promise.allSettled(['./', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', ...shell, ...extra].map((u) => c.add(u)));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then((res) => { const cl = res.clone(); caches.open(V).then((c) => c.put('./', cl)); return res; }).catch(() => caches.match('./'))); return; }
  const fresh = /\/data\/|\/models\/(?:rec|layout|charset|lexicon)/.test(r.url); // network-first so a new model/data appear
  e.respondWith((async () => {
    const c = await caches.open(V); const hit = await c.match(r, { ignoreSearch: true });
    if (hit && !fresh) return hit;
    try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return hit || Response.error(); }
  })());
});
