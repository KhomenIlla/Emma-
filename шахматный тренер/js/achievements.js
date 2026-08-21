/* Достижения: условия проверяются по Store + событиям, всплывающие тосты,
   раздел в профиле. Вызов Achievements.evaluate(extra) — после ключевых действий. */
window.Achievements = (function () {
  'use strict';

  const A = [
    { id: 'first_puzzle', icon: '🧩', title: 'Первая кровь', desc: 'Решить первую задачу', test: s => s.puzzleStats.solved >= 1 },
    { id: 'streak_5', icon: '🔥', title: 'Разогрев', desc: 'Серия из 5 задач', test: s => s.puzzleStats.bestStreak >= 5 },
    { id: 'streak_15', icon: '🔥', title: 'В огне', desc: 'Серия из 15 задач', test: s => s.puzzleStats.bestStreak >= 15 },
    { id: 'puzzles_100', icon: '💯', title: 'Сотка', desc: '100 решённых задач', test: s => s.puzzleStats.solved >= 100 },
    { id: 'puzzle_1400', icon: '📈', title: 'Растём', desc: 'Рейтинг задач 1400', test: s => s.puzzleRating >= 1400 },
    { id: 'puzzle_1600', icon: '📈', title: 'Клубный уровень', desc: 'Рейтинг задач 1600', test: s => s.puzzleRating >= 1600 },
    { id: 'first_game', icon: '♟️', title: 'Первая партия', desc: 'Сыграть партию с ботом', test: s => s.bots.wins + s.bots.losses + s.bots.draws >= 1 },
    { id: 'first_win', icon: '🎉', title: 'Дебютant побед', desc: 'Первая победа над ботом', test: s => s.bots.wins >= 1 },
    { id: 'beat_master', icon: '👑', title: 'Гросс-мастер', desc: 'Победа над ботом 1800+', test: (s, e) => e.event === 'game' && e.outcome === 'w' && e.botElo >= 1800 },
    { id: 'comeback', icon: '💪', title: 'Камбэк', desc: 'Победа после зевка в партии', test: (s, e) => e.event === 'game' && e.outcome === 'w' && e.blunders >= 1 },
    { id: 'queen_mate', icon: '♕', title: 'Техника', desc: 'Мат ферзём в эндшпиле', test: (s, e) => e.event === 'goal' && e.name === 'Мат ферзём' },
    { id: 'online_first', icon: '⚡', title: 'В сети', desc: 'Первая онлайн-партия', test: s => s.online.wins + s.online.losses + s.online.draws >= 1 },
    { id: 'online_3', icon: '⚡', title: 'Серийный игрок', desc: '3 победы онлайн', test: s => s.online.wins >= 3 },
    { id: 'game_1400', icon: '🎯', title: 'Сила игры', desc: 'Игровой рейтинг 1400', test: s => s.gameRating >= 1400 },
    { id: 'accuracy_90', icon: '🎯', title: 'Снайпер', desc: 'Точность партии 90%+', test: (s, e) => e.event === 'accuracy' && e.value >= 90 },
    { id: 'lesson_1', icon: '🎓', title: 'Ученик', desc: 'Пройти первый урок', test: s => Object.keys(s.lessons.completed).length >= 1 },
    { id: 'lessons_half', icon: '🎓', title: 'Полпути', desc: 'Пройдена половина уроков', test: s => window.COURSES && Object.keys(s.lessons.completed).length >= Math.ceil(window.COURSES.reduce((a, c) => a + c.lessons.length, 0) / 2) },
    { id: 'lessons_all', icon: '🎓', title: 'Выпускник', desc: 'Пройдены все уроки', test: s => window.COURSES && Object.keys(s.lessons.completed).length >= window.COURSES.reduce((a, c) => a + c.lessons.length, 0) },
    { id: 'repertoire_3', icon: '📖', title: 'Репертуар', desc: 'Освоить 3 дебютные линии', test: s => Object.keys(s.reviews).filter(k => k.startsWith('rep:')).length >= 3 },
    { id: 'days_3', icon: '📅', title: 'Привычка', desc: 'Тренироваться 3 дня подряд', test: s => window.Store.dayStreak() >= 3 },
    { id: 'owl', icon: '🦉', title: 'Ночная сова', desc: 'Решить задачу после 23:00', test: (s, e) => e.event === 'puzzle' && (e.hour >= 23 || e.hour < 5) },
    { id: 'tournament_play', icon: '🏅', title: 'Арена', desc: 'Участвовать в турнире', test: (s, e) => e.event === 'tournament' },
    { id: 'tournament_win', icon: '🥇', title: 'Чемпион арены', desc: 'Выиграть турнир', test: (s, e) => e.event === 'tournament' && e.place === 1 },
  ];

  const queue = [];
  let showing = false;

  function toast(a) {
    const root = document.getElementById('ach-root') || (() => {
      const d = document.createElement('div'); d.id = 'ach-root'; document.body.appendChild(d); return d;
    })();
    const el = document.createElement('div');
    el.className = 'ach-toast';
    el.innerHTML = `<span class="ach-ico">${a.icon}</span><div><b>Достижение!</b><span>${a.title} · ${a.desc}</span></div>`;
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => { el.remove(); showing = false; next(); }, 350);
    }, 3200);
  }

  function next() {
    if (showing || !queue.length) return;
    showing = true;
    toast(queue.shift());
  }

  function evaluate(extra) {
    const s = Store.get();
    if (!s) return;
    const fresh = [];
    for (const a of A) {
      if (s.achievements[a.id]) continue;
      let ok = false;
      try { ok = a.test(s, extra || {}); } catch (e) {}
      if (ok) {
        Store.markAchievement(a.id);
        fresh.push(a);
      }
    }
    if (fresh.length) {
      queue.push(...fresh);
      next();
      Sfx.ding();
      TG.success();
      if (window.Confetti) Confetti.burst(46, { colors: ['#ffc258', '#ffde9e', '#ffffff', '#885efc'] });
    }
  }

  function sectionHtml() {
    const s = Store.get();
    const got = A.filter(a => s.achievements[a.id]);
    return `<h3>🏆 Достижения <span class="muted" style="font-size:.75rem">${got.length} из ${A.length}</span></h3>
      <div class="ach-grid">${A.map(a => s.achievements[a.id]
        ? `<div class="ach-card got" title="${a.desc}"><span>${a.icon}</span><b>${a.title}</b><small>${a.desc}</small></div>`
        : `<div class="ach-card" title="${a.desc}"><span>🔒</span><b>???</b><small>${a.desc}</small></div>`).join('')}</div>`;
  }

  return { evaluate, sectionHtml, all: A };
})();
