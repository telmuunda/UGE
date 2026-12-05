// ҮГЭ service worker: offline shell + cache-first for models, fonts, data, OCR files.
const V = 'uge-v1';
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    let extra = []; try { extra = await (await fetch('precache.json')).json(); } catch {}
    await Promise.allSettled(['./', 'index.html', 'manifest.webmanifest', 'icon.svg', ...extra].map((u) => c.add(u)));
    self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then((res) => { caches.open(V).then((c) => c.put('index.html', res.clone())); return res; }).catch(() => caches.match('index.html'))); return; }
  const fresh = /\/data\/|\/models\//.test(r.url); // network-first so new model/data appear, cache as fallback
  e.respondWith((async () => {
    const c = await caches.open(V); const hit = await c.match(r);
    if (hit && !fresh) return hit;
    try { const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; } catch { return hit || Response.error(); }
  })());
});
