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
    else if (hash.startsWith('#/profile')) name = 'profile';

    // очистка предыдущей страницы
    if (current && PAGES[current].destroy) PAGES[current].destroy();
    document.getElementById('modal-root').innerHTML = '';
    current = name;

    const el = document.getElementById('page');
    window.scrollTo(0, 0);
    PAGES[name].render(el);

    // активная вкладка
    document.querySelectorAll('.tab').forEach(t =>
      t.classList.toggle('active', t.dataset.tab === name));
    updateTopbar();
  }

  function updateTopbar() {
    const s = Store.get();
    const el = document.getElementById('topbarStats');
    if (!el) return;
    el.innerHTML = `
      <span class="pill">🧩 <b>${s.puzzleRating}</b></span>
      <span class="pill streak-pill"><i>🔥</i><b>${s.puzzleStats.streak}</b><small>серия</small></span>`;
  }

  function renderHome(el) {
    const s = Store.get();
    const st = s.puzzleStats;
    const total = st.solved + st.failed;

    // следующая задача дня (детерминированная по дате)
    const today = new Date().toISOString().slice(0, 10);
    const dg = s.dailyGoal.date === today ? s.dailyGoal.count : 0;
    const goal = s.dailyGoal.goal || 5;

    // прогресс уроков
    let lessonsDone = 0, lessonsTotal = 0, nextLesson = null, nextCourse = null;
    for (const c of window.COURSES) {
      for (const l of c.lessons) {
        lessonsTotal++;
        if (s.lessons.completed[l.id]) lessonsDone++;
        else if (!nextLesson) { nextLesson = l; nextCourse = c; }
      }
    }

    const name = s.profile.firstName || TG.userName();
    el.innerHTML = `
      <div class="hero">
        <div class="hero-profile">
          <span class="hero-avatar">${s.profile.photoUrl ? `<img src="${s.profile.photoUrl}" alt="">` : Coach.current().avatar}</span>
          <div><div class="hero-greeting">${name ? 'Привет, ' + name + '!' : 'Привет, шахматист!'}</div>
          <div class="big-rating">${s.puzzleRating}<small>★</small></div></div>
        </div>
        <div style="text-align:center">
          <div class="hero-streak">🔥 <b>${st.streak}</b></div><div class="sub">серия</div>
        </div>
      </div>

      <div style="height:12px"></div>
      <div id="learning-plan-slot"></div>
      <div id="learning-insights-slot"></div>
      <div class="grid-cards">
        <div class="quick-card quick-card-featured" data-go="#/today">
          <span class="qc-ico">☀️</span>
          <div><div class="qc-title">Занятие на сегодня</div><div class="qc-sub">Маршрут, повторение и тактика в одной сессии</div></div>
        </div>
        <div class="quick-card quick-card-puzzles" data-go="#/puzzles">
          <span class="qc-ico">🧩</span>
          <div><div class="qc-title">Решать задачи</div><div class="qc-sub">Тренировка по вашему рейтингу</div></div>
        </div>
        ${nextLesson ? `
        <div class="quick-card" data-go="#/learn">
          <span class="qc-ico">${nextCourse.ico}</span>
          <div><div class="qc-title">${nextLesson.title}</div><div class="qc-sub">Урок · ${nextCourse.title}</div></div>
        </div>` : `
        <div class="quick-card" data-go="#/learn">
          <span class="qc-ico">🎓</span>
          <div><div class="qc-title">Уроки</div><div class="qc-sub">Все ${lessonsTotal} пройдены!</div></div>
        </div>`}
        <div class="quick-card quick-card-play" data-go="#/play">
          <span class="qc-ico">♟️</span>
          <div><div class="qc-title">Играть с ботом</div><div class="qc-sub">5 уровней силы</div></div>
        </div>
        <div class="quick-card" data-go="#/repertoire">
          <span class="qc-ico">📖</span>
          <div><div class="qc-title">Мой репертуар</div><div class="qc-sub">Дебюты, планы и тренировка линий</div></div>
        </div>
        <div class="quick-card" data-go="#/profile">
          <span class="qc-ico">📈</span>
          <div><div class="qc-title">Статистика</div><div class="qc-sub">Прогресс и точность</div></div>
        </div>
      </div>

      <div class="card" style="margin-top:12px">
        <h3>🎯 Цель на сегодня</h3>
        <div class="theme-bar" style="margin:4px 0 8px">
          <div class="tb-label"><span>Решить ${goal} задач</span><span>${dg}/${goal} ${dg >= goal ? '✅' : ''}</span></div>
          <div class="tb-track"><div class="tb-fill" style="width:${Math.min(100, dg / goal * 100)}%"></div></div>
        </div>
        <div class="muted" style="font-size:0.82rem">Небольшая ежедневная практика эффективнее редких многочасовых сессий.</div>
      </div>

      <div class="coach-home" data-go="#/coach">
        ${Coach.bubble('home')}
        <span class="coach-home-more">Выбрать тренера ›</span>
      </div>

      <div class="card">
        <h3>Как устроен тренажёр</h3>
        <div class="muted" style="font-size:0.88rem;line-height:1.6">
          🧩 <b>Задачи</b> — позиции из реальных партий (открытая база Lichess): находите лучший ход, рейтинг подстраивается под вас.<br>
          🎓 <b>Уроки</b> — от ходов фигур до матовых сетей и эндшпиля.<br>
          ♟️ <b>Игра</b> — 5 уровней бота, отмена хода и разбор ошибок после партии.<br>
          Всё работает офлайн и полностью бесплатно.
        </div>
      </div>`;

    el.querySelectorAll('.quick-card[data-go]').forEach(c =>
      c.addEventListener('click', () => { location.hash = c.dataset.go; TG.tap(); }));
    Plan.renderHome(el.querySelector('#learning-plan-slot'));
    renderInsights(el.querySelector('#learning-insights-slot'));
  }

  function renderInsights(el) {
    const weak = Store.getWeaknesses();
    const due = Store.dueReviews();
    if (!weak.length && !due.length) return;
    const byId = {};
    window.COURSES.forEach(c => c.lessons.forEach(l => { byId[l.id] = { lesson: l, course: c }; }));
    const review = due[0] && byId[due[0]];
    const topicNames = { hanging: 'Защита фигур', opening: 'Принципы дебюта', tactics: 'Тактическое зрение' };
    const drillUrl = window.PUZZLE_THEMES[weak && weak.id] ? '#/puzzles?theme=' + weak.id : weak && weak.id === 'opening' ? '#/learn?lesson=o1' : '#/puzzles?theme=hanging';
    el.innerHTML = `<div class="learning-insights">${weak.length ? `<div class="insight-card"><b>🎯 Фокус тренировки</b><span>${(window.PUZZLE_THEMES[weak[0].id] || topicNames[weak[0].id] || weak[0].id)} · ваш следующий шаг</span><button class="btn btn-sm" data-weak>Потренировать</button></div>` : ''}${review ? `<div class="insight-card"><b>🔁 Время повторить</b><span>${review.lesson.title} · ${review.course.title}</span><button class="btn btn-sm" data-review="${due[0]}">Повторить</button></div>` : ''}</div>`;
    const weakBtn = el.querySelector('[data-weak]');
    if (weakBtn) weakBtn.addEventListener('click', () => { location.hash = drillUrl; });
    const reviewBtn = el.querySelector('[data-review]');
    if (reviewBtn) reviewBtn.addEventListener('click', () => { location.hash = '#/learn?lesson=' + reviewBtn.dataset.review + '&review=' + reviewBtn.dataset.review; });
  }

  async function init() {
    TG.init();
    TG.applyTheme();
    await Store.init();
    PuzzleDB.init();
    updateTopbar();
    window.addEventListener('hashchange', route);
    route();
    if (!Store.get().learningPlan.onboarded) setTimeout(() => Plan.showOnboarding(), 350);
  }

  return { init, updateTopbar };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
