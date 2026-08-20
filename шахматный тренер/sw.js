const CACHE = 'chess-trainer-v17';
const APP_FILES = [
  './', './index.html', './manifest.webmanifest', './assets/icon.svg', './css/style.css?v=11',
  './js/engine.js', './js/ai.js?v=2', './js/ai-worker.js', './js/rating.js', './js/puzzle-db.js?v=3', './js/data/puzzles/manifest.json', './js/data/lessons.js',
  './js/tg.js?v=3', './js/store.js?v=6', './js/coach.js?v=7', './js/plan.js?v=3', './js/repertoire.js?v=6', './js/today.js?v=2', './js/pgn.js?v=4',
  './js/board.js?v=8', './js/trainer.js?v=11', './js/lessons-page.js?v=4', './js/play.js?v=8', './js/stats.js', './js/app.js?v=4'
];
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP_FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  // HTML всегда берём свежим: так новые версии приложения не застревают в старом кэше.
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone(); caches.open(CACHE).then(cache => cache.put('./index.html', copy)); return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  const path = new URL(event.request.url).pathname;
  const isHeavyStatic = /\.(?:js|css|svg|png|webp|jpg|jpeg|gif|mp3|ogg|wav|woff2?)$/i.test(path);
  if (isHeavyStatic) {
    // Cache First: иконки, звуки и библиотеки мгновенно берутся с устройства.
    // Network Fallback: новый файл при первом визите сохраняется для офлайна.
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response.ok) caches.open(CACHE).then(cache => cache.put(event.request, response.clone()));
      return response;
    }).catch(() => new Response('', { status: 504, statusText: 'Offline resource unavailable' }))));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
