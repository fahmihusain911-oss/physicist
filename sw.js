/* Physicist — service worker
 * Setiap kali kamu mengubah file situs (HTML/CSS/JS), naikkan angka versi
 * di bawah ini (v1 -> v2 -> v3 ...) supaya pengunjung dapat versi terbaru.
 */
const VERSION = 'v2';
const CACHE = `physicist-${VERSION}`;

// Semua path RELATIF, supaya jalan di GitHub Pages (https://user.github.io/nama-repo/)
const PRECACHE = [
  './',
  'index.html',
  'library.html',
  'journal.html',
  'upload.html',
  'style.css',
  'data.js',
  'app.js',
  'physicist-mark.jpg',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png'
];

// Simpan file satu per satu: kalau ada satu file yang belum ada, yang lain tetap tersimpan.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(PRECACHE.map((url) => cache.add(url)))
    ).then(() => self.skipWaiting())
  );
});

// Hapus cache versi lama.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('physicist-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // jangan ganggu permintaan ke situs lain (API, CDN)

  // Halaman HTML: coba internet dulu (selalu terbaru), kalau offline pakai simpanan.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))
        )
    );
    return;
  }

  // File lain (CSS, JS, gambar): pakai simpanan dulu biar cepat, lalu perbarui diam-diam.
  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    })
  );
});
