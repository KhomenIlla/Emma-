/* Offline-first задачи: ленивые JSON-чанки + IndexedDB с индексами rating/theme. */
window.PuzzleDB = (function () {
  'use strict';
  const DB = 'chessTrainerPuzzles', VERSION = 4, STORE = 'puzzles', CHUNKS = 'chunks';
  const DATA_VERSION = 3; // версия данных: меняем вместе с базой задач — кэш и IndexedDB обновляются
  let db = null, manifest = null, initPromise = null;
  const memory = [], loaded = new Set();

  function request(req) { return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); }); }
  function open() {
    if (db) return Promise.resolve(db);
    if (!('indexedDB' in window)) return Promise.resolve(null);
    return new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, VERSION);
      r.onupgradeneeded = event => {
        const database = r.result;
        // Версия 1 хранила весь массив с другими id. Сбрасываем только кэш задач,
        // чтобы не получить дубликаты и сразу перейти на ленивую схему.
        if (event.oldVersion < 4 && database.objectStoreNames.contains(STORE)) database.deleteObjectStore(STORE);
        if (event.oldVersion < 4 && database.objectStoreNames.contains(CHUNKS)) database.deleteObjectStore(CHUNKS);
        if (event.oldVersion < 3 && database.objectStoreNames.contains(CHUNKS)) database.deleteObjectStore(CHUNKS);
        const puzzles = database.createObjectStore(STORE, { keyPath: 'id' });
        puzzles.createIndex('rating', 'r');
        puzzles.createIndex('theme', 't');
        puzzles.createIndex('themeRating', ['t', 'r']);
        if (!database.objectStoreNames.contains(CHUNKS)) database.createObjectStore(CHUNKS, { keyPath: 'id' });
      };
      r.onsuccess = () => { db = r.result; resolve(db); };
      r.onerror = () => reject(r.error);
    });
  }

  async function getManifest() {
    if (manifest) return manifest;
    const response = await fetch('js/data/puzzles/manifest.json?v=' + DATA_VERSION);
    if (!response.ok) throw new Error('Не удалось загрузить каталог задач');
    manifest = await response.json();
    return manifest;
  }
  async function isChunkStored(database, id) {
    if (!database) return loaded.has(id);
    return !!await request(database.transaction(CHUNKS).objectStore(CHUNKS).get(id + ':v' + DATA_VERSION));
  }
  async function loadChunk(chunk) {
    const database = await open();
    if (await isChunkStored(database, chunk.id)) { loaded.add(chunk.id); return; }
    const response = await fetch(chunk.file + '?v=' + DATA_VERSION);
    if (!response.ok) throw new Error(`Не удалось загрузить задачи ${chunk.min}–${chunk.max}`);
    const rows = await response.json();
    if (!database) { memory.push(...rows); loaded.add(chunk.id); return; }
    await new Promise((resolve, reject) => {
      const tx = database.transaction([STORE, CHUNKS], 'readwrite');
      const store = tx.objectStore(STORE);
      rows.forEach(row => store.put(row));
      tx.objectStore(CHUNKS).put({ id: chunk.id + ':v' + DATA_VERSION, loadedAt: Date.now() });
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
    loaded.add(chunk.id);
  }
  async function ensureRange(min, max) {
    const list = (await getManifest()).chunks.filter(chunk => chunk.max >= min && chunk.min <= max);
    await Promise.all(list.map(loadChunk));
  }
  async function init() { if (!initPromise) initPromise = open().then(getManifest); return initPromise; }
  async function rowsByRating(min, max, theme) {
    const database = await open();
    if (!database) return memory.filter(p => p.r >= min && p.r <= max && (!theme || theme === 'all' || p.t === theme));
    const index = database.transaction(STORE).objectStore(STORE).index(theme && theme !== 'all' ? 'themeRating' : 'rating');
    const range = theme && theme !== 'all' ? IDBKeyRange.bound([theme, min], [theme, max]) : IDBKeyRange.bound(min, max);
    return request(index.getAll(range));
  }
  async function query({ rating, theme, seen, limit = 120 }) {
    const min = Math.max(0, rating - 100), max = rating + 100, known = new Set(seen || []);
    await init(); await ensureRange(min, max);
    let rows = await rowsByRating(min, max, theme);
    let result = rows.filter(p => !known.has(p.fen + p.moves));
    // Нет подходящей темы? Загружаем лишь соседние рейтинговые чанки, а не всю базу.
    if (!result.length) {
      await ensureRange(Math.max(0, min - 400), max + 400);
      rows = await rowsByRating(Math.max(0, min - 400), max + 400, theme);
      result = rows.filter(p => !known.has(p.fen + p.moves));
    }
    return result.slice(0, limit);
  }
  return { init, query };
})();
