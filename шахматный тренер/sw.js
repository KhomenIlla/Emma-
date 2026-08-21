const CACHE = 'chess-trainer-v49';
const APP_FILES = [
  './', './index.html', './manifest.webmanifest', './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  './assets/boards/brown.png', './assets/boards/blue.png', './assets/boards/marble.jpg', './css/style.css?v=22',
  './js/engine.js', './js/ai.js?v=6', './js/ai-worker.js?v=2', './js/rating.js', './js/puzzle-db.js?v=6', './js/data/puzzles/manifest.json', './js/data/lessons.js',
  './js/tg.js?v=3', './js/store.js?v=13', './js/reminders.js?v=1', './js/achievements.js?v=3', './js/coach.js?v=11', './js/plan.js?v=4', './js/drill.js?v=1', './js/repertoire.js?v=10', './js/today.js?v=3', './js/pgn.js?v=4',
  './js/clock.js?v=2', './js/online.js?v=6', './js/openings.js?v=4',
  './js/pieces.js?v=2', './js/confetti.js?v=1', './js/music.js?v=3', './js/board.js?v=14', './js/trainer.js?v=17', './js/lessons-page.js?v=6', './js/play.js?v=19', './js/review.js?v=2', './js/tournament.js?v=2', './js/stats.js?v=10', './js/app.js?v=23',
  './assets/coaches/emma/photo.jpg', './assets/coaches/ilya/photo.jpg', './assets/coaches/artur/photo.jpg', './assets/coaches/maksim/photo.jpg', './assets/coaches/ekaterina/photo.jpg', './assets/coaches/yulya/photo.jpg'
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
