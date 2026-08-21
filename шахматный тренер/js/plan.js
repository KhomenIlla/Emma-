/* Диагностика и персональный недельный маршрут. */
window.Plan = (function () {
  'use strict';
  const GOALS = {
    play: { label: 'Научиться уверенно играть', icon: '♟️' },
    rating: { label: 'Поднять рейтинг', icon: '📈' },
    openings: { label: 'Освоить дебюты', icon: '📖' }
  };
  const LEVELS = { new: 'Я только начинаю', basic: 'Знаю правила, но часто ошибаюсь', club: 'Уже играю регулярно' };

  function buildWeek(goal, minutes) {
    const sets = {
      openings: [['o1','📖','Принципы дебюта','learn'],['puzzles','🧩','Тактика: 5 задач','puzzles'],['o2','♗','Итальянская партия','learn'],['play','♟️','Партия с ботом','play'],['o3','🛡️','Каро-Канн','learn'],['puzzles','🧩','Тактика: 5 задач','puzzles'],['review','🔁','Итоги недели','profile']],
      rating: [['puzzles','🧩','Тактика: 5 задач','puzzles'],['t1','⚡','Урок: вилка','learn'],['puzzles','🧩','Тактика: 5 задач','puzzles'],['play','♟️','Партия с ботом','play'],['t2','⚡','Урок: связка','learn'],['puzzles','🧩','Тактика: 5 задач','puzzles'],['review','🔁','Итоги недели','profile']],
      play: [['b1','🔤','Как ходят фигуры','learn'],['puzzles','🧩','Тактика: 3 задачи','puzzles'],['b2','👑','Шах, мат, пат','learn'],['play','♟️','Партия с ботом','play'],['b3','💎','Ценность фигур','learn'],['puzzles','🧩','Тактика: 3 задачи','puzzles'],['review','🔁','Итоги недели','profile']]
    };
    return sets[goal].map((x, index) => ({ id: `d${index + 1}-${x[0]}`, lesson: x[0], icon: x[1], title: x[2], route: x[3], minutes }));
  }

  function showOnboarding() {
    const root = document.getElementById('modal-root');
    if (!root || Store.get().learningPlan.onboarded) return;
    let goal = 'play', level = 'new', minutes = 10;
    function draw() {
      root.innerHTML = `<div class="modal-back"><div class="modal diagnostic"><div class="emoji">🧭</div><h3>Соберём ваш маршрут</h3><p class="muted">Три коротких ответа — и тренер подготовит первую неделю занятий.</p>
        <div class="diagnostic-q"><b>Зачем вы пришли?</b><div class="chips">${Object.entries(GOALS).map(([id, v]) => `<button class="chip ${goal === id ? 'sel' : ''}" data-goal="${id}">${v.icon} ${v.label}</button>`).join('')}</div></div>
        <div class="diagnostic-q"><b>Какой у вас опыт?</b><div class="chips">${Object.entries(LEVELS).map(([id, title]) => `<button class="chip ${level === id ? 'sel' : ''}" data-level="${id}">${title}</button>`).join('')}</div></div>
        <div class="diagnostic-q"><b>Сколько времени удобно заниматься?</b><div class="chips">${[5, 10, 15].map(n => `<button class="chip ${minutes === n ? 'sel' : ''}" data-minutes="${n}">${n} минут</button>`).join('')}</div></div>
        <button class="btn btn-green btn-block" id="plan-create">Создать мой план →</button>
        <button class="btn btn-outline btn-block" id="plan-skip" style="margin-top:8px">Пропустить обучение</button></div></div>`;
      root.querySelectorAll('[data-goal]').forEach(x => x.addEventListener('click', () => { goal = x.dataset.goal; draw(); }));
      root.querySelectorAll('[data-level]').forEach(x => x.addEventListener('click', () => { level = x.dataset.level; draw(); }));
      root.querySelectorAll('[data-minutes]').forEach(x => x.addEventListener('click', () => { minutes = Number(x.dataset.minutes); draw(); }));
      root.querySelector('#plan-skip').addEventListener('click', () => {
        // Пропуск: без плана занятий, всё остальное приложение доступно сразу
        Store.setLearningPlan({ onboarded: true, week: [], completed: {} });
        TG.tap();
        root.innerHTML = '';
      });
      root.querySelector('#plan-create').addEventListener('click', () => {
        Store.setLearningPlan({ onboarded: true, goal, level, minutes, week: buildWeek(goal, minutes), completed: {} });
        TG.success();
        root.innerHTML = `<div class="modal-back"><div class="modal first-win"><div class="emoji">🏆</div><h3>Ваш первый план готов!</h3><p class="muted">Начните с короткой победы: узнаете, как фигуры ходят, и сразу сделаете первый сильный ход.</p>${Coach.bubble('home')}<button class="btn btn-green btn-block" id="first-win">Получить первую победу →</button></div></div>`;
        root.querySelector('#first-win').addEventListener('click', () => { root.innerHTML = ''; location.hash = '#/learn?lesson=b1&welcome=1'; });
      });
    }
    draw();
  }

  function renderHome(el) {
    const p = Store.get().learningPlan;
    // План пропущен через «Пропустить обучение» — даём вернуть его одной кнопкой
    if (p.onboarded && (!p.week || !p.week.length)) {
      el.innerHTML = `<div class="learning-plan card"><div class="plan-heading"><div><span class="badge">Маршрут не создан</span><h3>Собрать план занятий?</h3></div></div><div class="muted" style="font-size:.84rem">Три вопроса — и тренер подготовит недельный маршрут под вашу цель.</div><div class="btn-row"><button class="btn btn-green" id="plan-build">Собрать маршрут →</button></div></div>`;
      el.querySelector('#plan-build').addEventListener('click', () => { TG.tap(); Store.setLearningPlan({ onboarded: false }); showOnboarding(); });
      return;
    }
    if (!p.onboarded || !p.week.length) return;
    const current = p.week.find(x => !p.completed[x.id]) || p.week[p.week.length - 1];
    const done = Object.keys(p.completed).length;
    el.innerHTML = `<div class="learning-plan card"><div class="plan-heading"><div><span class="badge badge-green">Ваш маршрут</span><h3>Сегодня: ${current.icon} ${current.title}</h3></div><b>${Math.min(done, 7)}/7</b></div><div class="theme-bar"><div class="tb-track"><div class="tb-fill" style="width:${Math.min(100, done / 7 * 100)}%"></div></div></div><div class="muted" style="font-size:.84rem">${p.minutes} минут · цель: ${GOALS[p.goal].label}</div><div class="btn-row"><button class="btn btn-green" id="plan-go">Начать занятие →</button><button class="btn btn-outline" id="plan-edit">Изменить план</button></div></div>`;
    el.querySelector('#plan-go').addEventListener('click', () => {
      if (current.lesson === 'review') Store.completePlanItem(current.id);
      TG.tap();
      location.hash = current.route === 'learn' ? `#/learn?lesson=${current.lesson}` : '#/' + current.route;
    });
    el.querySelector('#plan-edit').addEventListener('click', () => { Store.setLearningPlan({ onboarded: false }); showOnboarding(); });
  }
  return { showOnboarding, renderHome };
})();
