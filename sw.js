// saves the whole app on the first visit, then opens it from that copy (works offline)
const CACHE = 'word-eater-1ea03e6f';
const FILES = ["./", "fonts/baloo-bhaijaan-2-arabic-600-normal.woff2", "fonts/baloo-bhaijaan-2-arabic-800-normal.woff2", "fonts/baloo-bhaijaan-2-latin-600-normal.woff2", "fonts/baloo-bhaijaan-2-latin-800-normal.woff2", "fonts/readex-pro-arabic-400-normal.woff2", "fonts/readex-pro-arabic-600-normal.woff2", "fonts/readex-pro-latin-400-normal.woff2", "fonts/readex-pro-latin-600-normal.woff2", "icon-192.png", "icon-512.png", "index.html", "manifest.webmanifest"];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('word-eater-') && k !== CACHE).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
