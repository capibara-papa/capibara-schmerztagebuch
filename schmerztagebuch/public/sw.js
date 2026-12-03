// sw.js – Hilfsprogramm für den Offline-Betrieb (Service Worker).
// • Speichert NUR die App selbst (Seite, Skripte, Stile, Symbole, ICD-Liste) – NIEMALS Gesundheitsdaten.
// • Anfragen an /api/… gehen immer direkt zum Pi und werden nicht zwischengespeichert.
// • Die Startseite wird bei Verbindung immer frisch geholt (Updates kommen sofort an),
//   ohne Verbindung kommt sie aus dem Speicher → die App startet auch offline.
const NAME = 'stb-app-v1';

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const speicher = await caches.open(NAME);
    const fest = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/favicon.svg'];
    // Die gebauten Dateien (/assets/…) aus der Startseite herauslesen und gleich mitspeichern
    try {
      const html = await (await fetch('/', { cache: 'no-store' })).text();
      for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) fest.push(m[1]);
    } catch { /* ohne Verbindung: später */ }
    await speicher.addAll([...new Set(fest)]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const n of await caches.keys()) if (n !== NAME) await caches.delete(n);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Nur eigene GET-Anfragen; Schnittstelle und Zertifikat nie aus dem Speicher
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/ca.crt'
      || u.pathname.endsWith('.apk')) return; // Android-App immer frisch vom Heimserver (sonst bliebe nach Updates die alte)

  if (e.request.mode === 'navigate') {
    // Seite: zuerst vom Pi, sonst gespeicherte Fassung
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const kopie = r.clone(); caches.open(NAME).then((c) => c.put('/', kopie)); }
      return r;
    }).catch(() => caches.match('/')));
    return;
  }
  // Übrige Dateien: zuerst aus dem Speicher (sie ändern sich nicht), sonst holen und merken
  e.respondWith(caches.match(e.request).then((t) => t || fetch(e.request).then((r) => {
    if (r.ok) { const kopie = r.clone(); caches.open(NAME).then((c) => c.put(e.request, kopie)); }
    return r;
  })));
});
