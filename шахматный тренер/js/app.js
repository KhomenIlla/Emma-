/*
 * Главный модуль: роутер по хэшу, главная страница, шапка со сводкой.
 */
window.App = (function () {
  'use strict';

  const PAGES = {
    home: { render: renderHome, module: () => null },
    puzzles: { render: (el) => Trainer.page(el), destroy: () => Trainer.destroy(), module: () => Trainer },
    learn: { render: (el) => LessonsPage.page(el), destroy: () => LessonsPage.destroy(), module: () => LessonsPage },
    coach: { render: (el) => Coach.page(el), destroy: () => null, module: () => Coach },
    repertoire: { render: (el) => RepertoirePage.page(el), destroy: () => RepertoirePage.destroy(), module: () => RepertoirePage },
    today: { render: (el) => TodayPage.page(el), destroy: () => null, module: () => TodayPage },
    pgn: { render: (el) => PGNPage.page(el), destroy: () => null, module: () => PGNPage },
    play: { render: (el) => PlayPage.page(el), destroy: () => PlayPage.destroy(), module: () => PlayPage },
    online: { render: (el) => OnlinePage.page(el), destroy: () => OnlinePage.destroy(), module: () => OnlinePage },
    review: { render: (el) => ReviewPage.page(el), destroy: () => ReviewPage.destroy(), module: () => ReviewPage },
    tournament: { render: (el) => TournamentPage.page(el), destroy: () => TournamentPage.destroy(), module: () => TournamentPage },
    drill: { render: (el) => Drill.page(el), destroy: () => null, module: () => Drill },
    openings: { render: (el) => OpeningsPage.page(el), destroy: () => OpeningsPage.destroy(), module: () => OpeningsPage },
    profile: { render: (el) => StatsPage.page(el), destroy: () => StatsPage.destroy(), module: () => StatsPage },
  };

  let current = null;

  function route() {
    const hash = location.hash || '#/';
    let name = 'home';
    if (hash.startsWith('#/puzzles')) name = 'puzzles';
    else if (hash.startsWith('#/learn')) name = 'learn';
    else if (hash.startsWith('#/coach')) name = 'coach';
    else if (hash.startsWith('#/repertoire')) name = 'repertoire';
    else if (hash.startsWith('#/today')) name = 'today';
    else if (hash.startsWith('#/pgn')) name = 'pgn';
    else if (hash.startsWith('#/play')) name = 'play';
    else if (hash.startsWith('#/online')) name = 'online';
    else if (hash.startsWith('#/review')) name = 'review';
    else if (hash.startsWith('#/tournament')) name = 'tournament';
    else if (hash.startsWith('#/drill')) name = 'drill';
    else if (hash.startsWith('#/openings')) name = 'openings';
    else if (hash.startsWith('#/profile')) name = 'profile';

    // очистка предыдущей страницы
    if (current && PAGES[current].destroy) PAGES[current].destroy();
    document.getElementById('modal-root').innerHTML = '';
    current = name;

    const el = document.getElementById('page');
    window.scrollTo(0, 0);
    try {
      PAGES[name].render(el);
    } catch (err) {
      // Падение страницы не должно оставлять пользователя с пустым экраном
      el.innerHTML = `<div class="card"><h3>⚠️ Что-то сломалось</h3><div class="muted" style="font-size:.8rem">${(err && err.message) || err}<br><small>${((err && err.stack) || '').split('\n')[1] || ''}</small></div><button class="btn btn-sm" style="margin-top:8px" onclick="location.hash='#/'">На главную</button></div>`;
      console.error(err);
    }

    // активная вкладка
    document.querySelectorAll('.tab').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === name));
    applyIcons(el);
    updateTopbar();
  }

  function updateTopbar() {
    const s = Store.get();
    const el = document.getElementById('topbarStats');
    if (!el) return;
    el.innerHTML = `
      <button class="pill music-pill" id="music-toggle" title="Фоновая музыка">${s.music ? '🎵' : '🔇'}</button>
      <span class="pill">🧩 <b>${s.puzzleRating}</b></span>
      <span class="pill streak-pill"><i>🔥</i><b>${s.puzzleStats.streak}</b><small>серия</small></span>`;
    const mt = el.querySelector('#music-toggle');
    if (mt) mt.addEventListener('click', () => {
      const on = !Store.get().music;
      Store.setMusic(on);
      on ? Music.start() : Music.stop();
      updateTopbar();
      TG.tap();
    });
  }

  // SVG-иконки вместо эмодзи (таббар, плитки, ссылки, заголовки)
  function applyIcons(scope) {
    document.querySelectorAll('[data-ico]').forEach(el => {
      if (!el.firstChild || el.firstChild.nodeType !== 1) el.innerHTML = Icon.svg(el.dataset.ico);
    });
    (scope || document).querySelectorAll('.ft-ico, .mini-links a, .play-coach-head h2, #online h2, .pgn-launch span:first-child').forEach(el => {
      const map = { '🧩': 'puzzles', '⚡': 'online', '🎓': 'learn', '♟': 'play', '🏅': 'tournament', '📖': 'book', '☀': 'today', '📈': 'profile', '📥': 'book' };
      for (const [em, ico] of Object.entries(map)) {
        if (el.textContent.includes(em)) { el.innerHTML = Icon.svg(ico, el.classList.contains('ft-ico') ? 28 : 18); break; }
      }
    });
  }

  function applySettings() {
    const st = Store.get().settings || {};
    Sfx.enabled = st.sfx !== false;
    Sfx.vol = (st.sfxVol == null ? 80 : st.sfxVol) / 100;
    document.body.dataset.board = st.board || 'green';
    document.body.dataset.pieces = st.pieces || 'classic';
    if (typeof Music !== 'undefined') Music.setVolume(((st.musicVol == null ? 60 : st.musicVol) / 100) * 1.2);
  }

  // Главная: фокусная иерархия — один CTA, три плитки, тишина (60-30-10)
  function renderHome(el) {
    const s = Store.get();
    const st = s.puzzleStats;
    const today = new Date().toISOString().slice(0, 10);
    const dg = s.dailyGoal.date === today ? s.dailyGoal.count : 0;
    const goal = s.dailyGoal.goal || 5;
    const name = s.profile.firstName || TG.userName();

    // контекстный CTA: план → дневная цель → блиц
    const plan = s.learningPlan;
    let ctaTitle, ctaSub, ctaGo;
    if (plan.onboarded && plan.week && plan.week.length) {
      const cur = plan.week.find(x => !plan.completed[x.id]) || plan.week[plan.week.length - 1];
      ctaTitle = cur.title;
      ctaSub = `Маршрут недели · ${plan.minutes} минут в день`;
      ctaGo = cur.route === 'learn' ? '#/learn?lesson=' + cur.lesson : '#/' + cur.route;
    } else if (dg < goal) {
      const weak = Store.getWeaknesses().filter(w => window.PUZZLE_THEMES && window.PUZZLE_THEMES[w.id]);
      if (weak.length) {
        ctaTitle = 'Умная сессия';
        ctaSub = `~10 минут · фокус: ${(window.PUZZLE_THEMES || {})[weak[0].id]}`;
        ctaGo = '#/drill';
      } else {
        ctaTitle = 'Решить задачи';
        ctaSub = `До цели дня осталось ${goal - dg}`;
        ctaGo = '#/puzzles';
      }
    } else {
      ctaTitle = 'Сыграть блиц 3+2';
      ctaSub = 'Дневная цель выполнена — можно и партию';
      ctaGo = '#/online';
    }

    el.innerHTML = `
      <div class="hero">
        <div class="hero-profile">
          <span class="hero-avatar-wrap">${s.profile.photoUrl ? `<span class="hero-avatar"><img src="${s.profile.photoUrl}" alt=""></span>` : Coach.avatarHtml(Coach.current(), 'hero-avatar')}</span>
          <div><div class="hero-greeting">${name ? 'Привет, ' + name + '!' : 'Привет, шахматист!'}</div>
          <div class="big-rating">${s.puzzleRating}<small>★</small></div></div>
        </div>
        <div style="text-align:center">
          <div class="hero-streak">🔥 <b>${Store.dayStreak() || st.streak}</b></div><div class="sub">серия</div>
        </div>
      </div>

      <div class="focus-cta" data-go="${ctaGo}" style="margin-top:12px">
        <h3>${ctaTitle}</h3>
        <div class="cta-sub">${ctaSub}</div>
        <button class="btn btn-green btn-block">Продолжить →</button>
      </div>

      <div class="tile-row" style="margin-top:12px">
        <div class="focus-tile" data-go="#/puzzles"><span class="ft-ico">🧩</span><span class="ft-name">Задачи</span><span class="ft-sub">${st.solved} решено</span></div>
        <div class="focus-tile" data-go="#/online"><span class="ft-ico">⚡</span><span class="ft-name">Онлайн</span><span class="ft-sub">блиц · часы</span></div>
        <div class="focus-tile" data-go="#/learn"><span class="ft-ico">🎓</span><span class="ft-name">Уроки</span><span class="ft-sub">${window.COURSES.reduce((a, c) => a + c.lessons.length, 0)} уроков</span></div>
      </div>

      <div class="card" style="margin-top:12px">
        <div class="theme-bar" style="margin:2px 0 8px">
          <div class="tb-label"><span>Сегодня</span><span>${dg}/${goal} ${dg >= goal ? '✅' : ''}</span></div>
          <div class="tb-track"><div class="tb-fill" style="width:${Math.min(100, dg / goal * 100)}%"></div></div>
        </div>
        <div class="theme-bar" style="margin:0">
          <div class="tb-label"><span>Неделя</span><span>${s.weekGoal.count}/${s.weekGoal.goal}</span></div>
          <div class="tb-track"><div class="tb-fill" style="width:${Math.min(100, s.weekGoal.count / s.weekGoal.goal * 100)}%; opacity:.75"></div></div>
        </div>
      </div>

      <div class="coach-home" data-go="#/coach">
        ${Coach.bubble('home')}
        <span class="coach-home-more">Выбрать тренера ›</span>
      </div>

      <div class="mini-links">
        <a href="#/play">♟ Боты</a>
        <a href="#/tournament">🏅 Турнир</a>
        <a href="#/repertoire">📖 Дебюты</a>
        <a href="#/drill">🎯 Сессия</a>
        <a href="#/today">☀️ План</a>
        <a href="#/profile">📈 Профиль</a>
      </div>`;

    el.querySelectorAll('[data-go]').forEach(c =>
      c.addEventListener('click', () => { location.hash = c.dataset.go; TG.tap(); }));
    // план не создан/пропущен — предлагаем собрать (иначе CTA уже ведёт по плану)
    if (!plan.onboarded || !plan.week || !plan.week.length) {
      Plan.renderHome(el.querySelector('.focus-cta'));
    }
  }

  async function init() {
    TG.init();
    TG.applyTheme();
    // Сплэш-заставка при входе
    const splash = document.getElementById('splash');
    if (splash) {
      setTimeout(() => splash.classList.add('hide'), 950);
      setTimeout(() => splash.remove(), 1650);
    }
    await Store.init();
    applySettings();
    // достижения за прошлые заслуги — тостами при запуске (с небольшой задержкой после сплэша)
    if (window.Achievements) setTimeout(() => Achievements.evaluate(), 1900);
    PuzzleDB.init();
    updateTopbar();
    // Музыка: браузеры запрещают автозвук, стартуем после первого касания
    if (Store.get().music) {
      const kick = () => { Music.start(); document.removeEventListener('pointerdown', kick); };
      document.addEventListener('pointerdown', kick);
    }
    window.addEventListener('hashchange', route);
    route();
    // Лёгкий «клик» на любую кнопку интерфейса (кроме клеток доски — у них свои звуки)
    document.addEventListener('click', (e) => {
      const t = e.target.closest('button, .tab, .chip, .quick-card, .level-card, .repertoire-card, .course-card, .lesson-row, .seg button');
      if (t && !t.closest('.board')) Sfx.tap();
    }, true);
    if (!Store.get().learningPlan.onboarded) setTimeout(() => Plan.showOnboarding(), 350);
  }

  return { init, updateTopbar, applySettings };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
