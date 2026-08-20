/*
 * Хранилище прогресса: localStorage + зеркалирование в Telegram CloudStorage.
 * Единый JSON-блоб состояния.
 */
window.Store = (function () {
  'use strict';
  const KEY = 'chessTrainerState_v1';

  const DEFAULTS = {
    version: 1,
    puzzleRating: 1200,
    ratingHistory: [1200],          // история рейтинга задач
    puzzleStats: { solved: 0, failed: 0, streak: 0, bestStreak: 0, byTheme: {} }, // byTheme: {theme: {s,f}}
    seenPuzzles: [],                // id задач (fen+moves хеш), которые уже были
    dailyGoal: { date: '', count: 0, goal: 5 },
    lessons: { completed: {} },     // {lessonId: true}
    bots: { wins: 0, losses: 0, draws: 0, byLevel: {} },
    coach: { id: 'vera', voice: false },
    profile: { telegramId: null, firstName: '', username: '', photoUrl: '' },
    learningSignals: {},          // {opening: n, hanging: n, tactics: n}
    learningPlan: { onboarded: false, goal: '', level: '', minutes: 10, week: [], completed: {} },
    reviews: {},                 // { id: { due, interval, ease, repetitions } } — SM-2
    savedAt: 0,
  };

  let state = null;
  let cloudLoaded = false;
  let cloudTimer = null;
  let cloudWriteInFlight = false;
  let cloudDirty = false;
  const listeners = [];
  const CLOUD_DEBOUNCE_MS = 1500;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function normalize(s) {
    const out = clone(DEFAULTS);
    if (!s || typeof s !== 'object') return out;
    Object.assign(out, {
      puzzleRating: typeof s.puzzleRating === 'number' ? s.puzzleRating : 1200,
      ratingHistory: Array.isArray(s.ratingHistory) && s.ratingHistory.length ? s.ratingHistory : [1200],
      puzzleStats: Object.assign(out.puzzleStats, s.puzzleStats || {}),
      seenPuzzles: Array.isArray(s.seenPuzzles) ? s.seenPuzzles : [],
      dailyGoal: Object.assign(out.dailyGoal, s.dailyGoal || {}),
      lessons: Object.assign(out.lessons, s.lessons || {}),
      bots: Object.assign(out.bots, s.bots || {}),
      coach: Object.assign(out.coach, s.coach || {}),
      profile: Object.assign(out.profile, s.profile || {}),
      learningSignals: s.learningSignals && typeof s.learningSignals === 'object' ? s.learningSignals : {},
      learningPlan: Object.assign(out.learningPlan, s.learningPlan || {}),
      reviews: s.reviews && typeof s.reviews === 'object' ? s.reviews : {},
      savedAt: s.savedAt || 0,
    });
    if (!out.puzzleStats.byTheme) out.puzzleStats.byTheme = {};
    return out;
  }

  function loadLocal() {
    try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); }
    catch (e) { return clone(DEFAULTS); }
  }

  function flushCloud() {
    if (cloudTimer) { clearTimeout(cloudTimer); cloudTimer = null; }
    if (!cloudDirty || cloudWriteInFlight || !state) return;
    cloudDirty = false;
    cloudWriteInFlight = true;
    const snapshot = JSON.stringify(state);
    TG.cloudSet(KEY, snapshot).finally(() => {
      cloudWriteInFlight = false;
      if (cloudDirty) scheduleCloudWrite();
    });
  }

  function scheduleCloudWrite() {
    if (cloudTimer) clearTimeout(cloudTimer);
    cloudTimer = setTimeout(flushCloud, CLOUD_DEBOUNCE_MS);
  }

  function persist() {
    state.savedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    // Локальная копия мгновенная; CloudStorage получает одну запись на пачку действий.
    cloudDirty = true;
    scheduleCloudWrite();
    for (const fn of listeners) fn(state);
  }

  function finishCurrentPlan(route, lessonId) {
    const p = state && state.learningPlan;
    if (!p || !p.onboarded || !Array.isArray(p.week)) return;
    const item = p.week.find(x => !p.completed[x.id]);
    if (item && item.route === route && (!lessonId || item.lesson === lessonId)) p.completed[item.id] = true;
  }

  const api = {
    // Асинхронная инициализация: локальная копия сразу, облачная подтягивается, если новее
    async init() {
      state = loadLocal();
      const telegramUser = TG.user();
      if (telegramUser.id) state.profile = { telegramId: telegramUser.id, firstName: telegramUser.firstName || '', username: telegramUser.username || '', photoUrl: telegramUser.photoUrl || '' };
      const cloud = await TG.cloudGet(KEY);
      if (cloud) {
        try {
          const cs = normalize(JSON.parse(cloud));
          if (cs.savedAt > state.savedAt) state = cs;
        } catch (e) {}
      }
      cloudLoaded = true;
      return state;
    },

    get() {
      if (!state) state = loadLocal();
      return state;
    },

    onChange(fn) { listeners.push(fn); },

    save() { persist(); },
    flushCloud,

    // --- Задачи ---
    recordPuzzle(theme, solved, delta, puzzleId) {
      const s = this.get();
      const st = s.puzzleStats;
      if (solved) { st.solved++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); }
      else { st.failed++; st.streak = 0; }
      const t = st.byTheme[theme] || (st.byTheme[theme] = { s: 0, f: 0 });
      solved ? t.s++ : t.f++;
      s.puzzleRating = Math.max(300, Math.min(3200, s.puzzleRating + delta));
      s.ratingHistory.push(s.puzzleRating);
      if (s.ratingHistory.length > 500) s.ratingHistory = s.ratingHistory.slice(-500);
      if (puzzleId) {
        s.seenPuzzles.push(puzzleId);
        if (s.seenPuzzles.length > 3000) s.seenPuzzles = s.seenPuzzles.slice(-2000);
      }
      // дневная цель
      const today = new Date().toISOString().slice(0, 10);
      if (s.dailyGoal.date !== today) { s.dailyGoal.date = today; s.dailyGoal.count = 0; }
      if (solved) s.dailyGoal.count++;
      if (solved) finishCurrentPlan('puzzles');
      persist();
    },

    // --- Уроки ---
    completeLesson(id) {
      const s = this.get();
      const firstCompletion = !s.lessons.completed[id];
      s.lessons.completed[id] = true;
      if (firstCompletion) {
        s.reviews[id] = { due: Date.now() + 24 * 60 * 60 * 1000, interval: 1, ease: 2.5, repetitions: 0 };
      }
      finishCurrentPlan('learn', id);
      persist();
    },

    completeRepertoireLine(id) {
      const s = this.get();
      const key = 'rep:' + id;
      if (!s.reviews[key]) s.reviews[key] = { due: Date.now() + 24 * 60 * 60 * 1000, interval: 1, ease: 2.5, repetitions: 0 };
      persist();
    },

    dueReviews() {
      const s = this.get();
      const now = Date.now();
      return Object.entries(s.reviews)
        .filter(([, r]) => (Array.isArray(r.due) ? r.due[r.done] : r.due) && (Array.isArray(r.due) ? r.due[r.done] : r.due) <= now)
        .map(([id]) => id);
    },

    completeReview(id, quality = 4) {
      const r = this.get().reviews[id];
      if (!r) return;
      // Совместимость со старым форматом 1/3/7.
      if (Array.isArray(r.due)) { r.done++; if (r.done >= r.due.length) delete this.get().reviews[id]; persist(); return; }
      const q = Math.max(0, Math.min(5, quality));
      r.ease = Math.max(1.3, r.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
      if (q < 3) { r.repetitions = 0; r.interval = 1; }
      else { r.repetitions++; r.interval = r.repetitions === 1 ? 1 : r.repetitions === 2 ? 3 : Math.round(r.interval * r.ease); }
      r.due = Date.now() + r.interval * 24 * 60 * 60 * 1000;
      persist();
    },

    getWeaknesses() {
      const byTheme = this.get().puzzleStats.byTheme || {};
      const topics = Object.entries(byTheme).map(([id, v]) => ({ id, total: v.s + v.f, accuracy: v.s / Math.max(1, v.s + v.f), score: v.f }));
      Object.entries(this.get().learningSignals || {}).forEach(([id, score]) => {
        const known = topics.find(x => x.id === id);
        if (known) known.score += score;
        else topics.push({ id, total: score, accuracy: 0, score });
      });
      return topics.filter(x => x.total >= 2).sort((a, b) => b.score - a.score).slice(0, 3);
    },

    setCoach(id) {
      const s = this.get();
      s.coach.id = id;
      persist();
    },

    setCoachVoice(enabled) {
      const s = this.get();
      s.coach.voice = !!enabled;
      persist();
    },

    setCoachVoiceName(name) {
      const s = this.get();
      s.coach.voiceName = name || '';
      persist();
    },

    recordLearningSignal(topic, amount = 1) {
      const s = this.get();
      s.learningSignals[topic] = (s.learningSignals[topic] || 0) + amount;
      persist();
    },

    setLearningPlan(plan) {
      const s = this.get();
      s.learningPlan = Object.assign(s.learningPlan, plan);
      persist();
    },

    completePlanItem(id) {
      const s = this.get();
      s.learningPlan.completed[id] = true;
      persist();
    },

    // --- Партии с ботами ---
    recordBotGame(level, outcome /* 'w' | 'l' | 'd' */) {
      const s = this.get();
      const b = s.bots;
      if (outcome === 'w') b.wins++;
      else if (outcome === 'l') b.losses++;
      else b.draws++;
      const byL = b.byLevel[level] || (b.byLevel[level] = { w: 0, l: 0, d: 0 });
      if (outcome === 'w') byL.w++;
      else if (outcome === 'l') byL.l++;
      else byL.d++;
      finishCurrentPlan('play');
      persist();
    },

    resetAll() {
      state = clone(DEFAULTS);
      persist();
    },
  };
  window.addEventListener('pagehide', flushCloud);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushCloud(); });
  return api;
})();
