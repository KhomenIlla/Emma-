/*
 * Страница «Уроки»: список курсов → уроки → пошаговый проход.
 * Шаги: text (теория), quiz (сыграйте заданные ходы), play (игра с ботом до цели).
 */
window.LessonsPage = (function () {
  'use strict';
  let board = null;
  let course = null;
  let lesson = null;
  let stepIdx = 0;
  let engine = null;
  let quiz = null;   // { expectIdx }
  let play = null;   // { userWhite, plies, over }
  let botTimer = null;

  function page(el) {
    course = null; lesson = null;
    el.innerHTML = '<h2 style="margin:4px 0 12px">🎓 Уроки</h2><div class="grid-cards" id="course-grid"></div>';
    const grid = el.querySelector('#course-grid');
    for (const c of window.COURSES) {
      const total = c.lessons.length;
      const done = c.lessons.filter(l => Store.get().lessons.completed[l.id]).length;
      const pct = Math.round(done / total * 100);
      const card = document.createElement('div');
      card.className = 'card course-card';
      card.innerHTML = `
        <div style="font-size:2rem">${c.ico}</div>
        <h3 style="margin:6px 0 4px">${c.title}</h3>
        <div class="muted" style="font-size:0.82rem;min-height:34px">${c.desc}</div>
        <div class="cc-progress"><div style="width:${pct}%"></div></div>
        <div class="muted" style="font-size:0.75rem;margin-top:4px">${done} из ${total} пройдено</div>`;
      card.addEventListener('click', () => openCourse(el, c));
      grid.appendChild(card);
    }
    // Прямой переход из персонального маршрута к нужному уроку.
    const requested = (location.hash.match(/[?&]lesson=([^&]+)/) || [])[1];
    if (requested) {
      const targetCourse = window.COURSES.find(c => c.lessons.some(l => l.id === requested));
      const targetLesson = targetCourse && targetCourse.lessons.find(l => l.id === requested);
      if (targetCourse && targetLesson) { openCourse(el, targetCourse); openLesson(el, targetLesson); }
    }
  }

  function openCourse(el, c) {
    course = c; lesson = null;
    const back = (e) => { e.preventDefault(); page(el); };
    el.innerHTML = `
      <div style="margin-bottom:10px"><a href="#" id="back-courses">← Все курсы</a></div>
      <h2 style="margin:4px 0 12px">${c.ico} ${c.title}</h2>
      <div class="card" id="lesson-list"></div>`;
    el.querySelector('#back-courses').addEventListener('click', back);
    const list = el.querySelector('#lesson-list');
    let visibleCount = 8;
    const renderRows = () => {
      list.innerHTML = '';
      for (const l of c.lessons.slice(0, visibleCount)) {
      const done = !!Store.get().lessons.completed[l.id];
      const row = document.createElement('div');
      row.className = 'lesson-row';
      row.innerHTML = `<span class="${done ? 'done' : 'muted'}">${done ? '✅' : '▫️'}</span>
        <div style="flex:1"><b>${l.title}</b><div class="muted" style="font-size:0.8rem">${l.steps.length} шагов</div></div>
        <span class="muted">›</span>`;
      row.addEventListener('click', () => openLesson(el, l));
      list.appendChild(row);
    }
      if (visibleCount < c.lessons.length) {
        const more = document.createElement('button');
        more.className = 'btn btn-outline btn-block lesson-more';
        more.textContent = `Показать ещё ${Math.min(8, c.lessons.length - visibleCount)}`;
        more.addEventListener('click', () => { visibleCount += 8; renderRows(); });
        list.appendChild(more);
      }
    };
    renderRows();
  }

  function openLesson(el, l) {
    lesson = l; stepIdx = 0;
    renderStep(el);
  }

  function destroyTimers() {
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
  }

  function renderStep(el) {
    destroyTimers();
    const step = lesson.steps[stepIdx];
    quiz = null; play = null;
    engine = new Engine(step.fen || Engine.START_FEN);

    el.innerHTML = `
      <div style="margin-bottom:8px">
        <a href="#" id="back-course">← ${course ? course.title : 'Уроки'}</a>
        <b style="margin-left:10px">${lesson.title}</b>
      </div>
      <div class="layout-2col">
        <div class="board-wrap" id="lesson-board"></div>
        <div class="side-panel card" id="lesson-panel"></div>
      </div>`;

    el.querySelector('#back-course').addEventListener('click', (e) => {
      e.preventDefault(); destroyTimers();
      openCourse(el, course);
    });

    board = new BoardView(el.querySelector('#lesson-board'), { onUserMove });
    // Ориентация: за кого играет пользователь в этом шаге
    const userWhite = stepWhite(step);
    board.setOrientation(userWhite ? 'w' : 'b');

    if (step.type === 'text') {
      board.setInteractive(null);
      board.bind(engine);
    } else if (step.type === 'quiz') {
      quiz = { expectIdx: 0 };
      // пре-ходы соперника (например, последний ход из партии соперника)
      if (step.pre) {
        for (const uci of step.pre) {
          const pm = engine.uciToMove(uci);
          if (!pm) { console.error('Некорректный pre-ход урока:', uci); break; }
          engine.makeMove(pm);
        }
      }
      board.setInteractive(engine.whiteToMove === userWhite ? (userWhite ? 'w' : 'b') : null);
      board.bind(engine);
    } else if (step.type === 'play') {
      play = { userWhite, plies: 0, over: false };
      board.setInteractive(userWhite ? 'w' : 'b');
      board.bind(engine);
      if (engine.whiteToMove !== userWhite) botMove();
    }
    renderPanel();
  }

  function stepWhite(step) {
    if (step.userWhite !== undefined) return step.userWhite;
    return engine ? engine.whiteToMove : true;
  }

  function renderPanel(msg) {
    const step = lesson.steps[stepIdx];
    const panel = document.getElementById('lesson-panel');
    if (!panel || !board) return;
    const total = lesson.steps.length;
    const isLast = stepIdx === total - 1;
    const done = !!Store.get().lessons.completed[lesson.id];

    let content = '';
    if (step.type === 'text') {
      content = `
        <h3>${step.title || ''}</h3>
        <div style="font-size:0.92rem;line-height:1.55">${step.body || ''}</div>
        <div class="btn-row"><button class="btn btn-green btn-block" id="step-next">${isLast ? 'Закончить урок' : 'Дальше →'}</button></div>`;
    } else if (step.type === 'quiz') {
      content = `
        <div class="badge badge-gold">Задание</div>
        <div style="font-size:0.95rem;margin:8px 0;line-height:1.45">${step.task}</div>
        <div id="quiz-msg">${msg || ''}</div>
        <div class="btn-row">
          <button class="btn btn-outline btn-sm" id="step-reset">↺ Заново</button>
          <button class="btn" id="step-skip">Пропустить →</button>
        </div>`;
    } else if (step.type === 'play') {
      content = `
        <div class="badge badge-green">Практика с ботом</div>
        <div style="font-size:0.95rem;margin:8px 0;line-height:1.45">${step.task}</div>
        <div id="play-msg">${msg || (play && play.plies ? `<span class="muted">Сделано ходов: ${Math.ceil(play.plies / 2)}</span>` : '')}</div>
        <div class="btn-row">
          <button class="btn btn-outline btn-sm" id="step-reset">↺ Заново</button>
          <button class="btn btn-outline btn-sm" id="step-skip">Пропустить →</button>
        </div>`;
    }

    panel.innerHTML = `
      <div class="step-dots">${lesson.steps.map((_, i) =>
        `<span class="dot-s ${i < stepIdx ? 'done' : i === stepIdx ? 'cur' : ''}"></span>`).join('')}
        ${done ? '<span class="badge badge-green" style="margin-left:6px">✓ пройден</span>' : ''}
      </div>
      ${content}`;

    const coachHint = document.createElement('div');
    coachHint.innerHTML = Coach.bubble(step.type === 'quiz' ? 'lessonQuiz' : 'lesson');
    panel.querySelector('.step-dots').after(coachHint.firstElementChild);

    const nextBtn = panel.querySelector('#step-next');
    if (nextBtn) nextBtn.addEventListener('click', advance);
    const resetBtn = panel.querySelector('#step-reset');
    if (resetBtn) resetBtn.addEventListener('click', () => renderStep(document.getElementById('page')));
    const skipBtn = panel.querySelector('#step-skip');
    if (skipBtn) skipBtn.addEventListener('click', advance);
  }

  function advance() {
    destroyTimers();
    if (stepIdx >= lesson.steps.length - 1) {
      Store.completeLesson(lesson.id); if (window.Achievements) Achievements.evaluate();
      const reviewId = (location.hash.match(/[?&]review=([^&]+)/) || [])[1];
      if (reviewId === lesson.id) Store.completeReview(reviewId);
      Sfx.success(); TG.success();
      const el = document.getElementById('page');
      if (location.hash.includes('welcome=1')) {
        el.innerHTML = `<div class="first-success"><div class="emoji">🌟</div><h2>Первая победа!</h2><p>Вы сделали первый шаг в обучении. Теперь тренер будет подстраивать маршрут под вас.</p>${Coach.bubble('home')}<button class="btn btn-green btn-block" id="welcome-home">Посмотреть мой маршрут →</button></div>`;
        el.querySelector('#welcome-home').addEventListener('click', () => { location.hash = '#/'; });
      } else openCourse(el, course);
      App.updateTopbar();
    } else {
      stepIdx++;
      renderStep(document.getElementById('page'));
    }
  }

  function quizMsg(html) {
    const el = document.getElementById('quiz-msg') || document.getElementById('play-msg');
    if (el) el.innerHTML = html;
  }

  function onUserMove(uci) {
    const step = lesson.steps[stepIdx];
    if (step.type === 'quiz' && quiz) {
      const expected = step.expect[quiz.expectIdx];
      if (uci === expected) {
        const m = engine.uciToMove(uci);
        engine.makeMove(m);
        (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
        quiz.expectIdx++;
        const reply = step.reply[quiz.expectIdx - 1];
        const continueFlow = () => {
          if (quiz.expectIdx >= step.expect.length) {
            // шаг пройден
            board.setInteractive(null);
            board.bind(engine);
            Sfx.success(); TG.success();
            quizMsg(`<div class="msg ok">${step.ok} <button class="btn btn-green btn-sm" id="quiz-done">Дальше →</button></div>`);
            const b = document.getElementById('quiz-done');
            if (b) b.addEventListener('click', advance);
            setTimeout(() => { const bb = document.getElementById('quiz-done'); if (bb) bb.click(); }, 1600);
          } else {
            board.bind(engine);
          }
        };
        if (reply !== undefined && reply !== null && reply !== '') {
          // ответ соперника
          setTimeout(() => {
            const rm = engine.uciToMove(reply);
            if (rm) { engine.makeMove(rm); (rm.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!rm.captured); }
            board.bind(engine);
            continueFlow();
          }, 450);
        } else {
          board.bind(engine);
          continueFlow();
        }
      } else {
        board.shake(); Sfx.error(); TG.error();
        quizMsg('<div class="msg err">Не тот ход. Попробуйте ещё!</div>');
      }
    } else if (step.type === 'play' && play && !play.over) {
      const m = engine.uciToMove(uci);
      if (!m) return;
      engine.makeMove(m);
      play.plies++;
      (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
      board.bind(engine);
      if (checkPlayGoal(step)) return;
      botMove();
    }
  }

  function botMove() {
    const step = lesson.steps[stepIdx];
    botTimer = setTimeout(async () => {
      if (engine.result() !== null) { checkPlayGoal(step); return; }
      const fenBeforeSearch = engine.fen();
      const uci = await ChessAI.selectMoveAsync(engine, step.botLevel || 3);
      if (!play || play.over || engine.fen() !== fenBeforeSearch) return;
      if (!uci) { checkPlayGoal(step); return; }
      const m = engine.uciToMove(uci);
      engine.makeMove(m);
      play.plies++;
      (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
      board.bind(engine);
      renderPanel();
      checkPlayGoal(step);
    }, 350);
  }

  function checkPlayGoal(step) {
    if (!play || play.over) return;
    const goal = step.goal || { kind: 'mate', plies: 200 };
    const userWhite = play.userWhite;
    const res = engine.result();

    if (goal.kind === 'mate') {
      if (res === (userWhite ? 'w' : 'b')) return playDone(true, step);
      if (res !== null) return playDone(false, step); // ничья или проигрыш
    } else if (goal.kind === 'promote') {
      // пешка стала ферзём?
      let hasQueen = false;
      for (let s = 0; s < 64; s++) {
        const p = engine.board[s];
        if (p && (p <= 6) === userWhite && Engine.TYPE_OF[p] === 5) hasQueen = true;
      }
      if (hasQueen) return playDone(true, step);
      if (res !== null) return playDone(false, step);
    } else if (goal.kind === 'material') {
      if (engine.material(userWhite) >= goal.advantage) return playDone(true, step);
      if (res !== null) return playDone(false, step);
    }
    if (play.plies >= (goal.plies || 100)) return playDone(false, step);
    renderPanel();
  }

  function playDone(win, step) {
    play.over = true;
    board.setInteractive(null);
    if (win) {
      Sfx.success(); TG.success();
      quizMsg(`<div class="msg ok">${step.ok} <button class="btn btn-green btn-sm" id="quiz-done">Дальше →</button></div>`);
    } else {
      Sfx.error(); TG.warn();
      quizMsg(`<div class="msg err">${step.fail} <button class="btn btn-sm" id="quiz-retry">↺ Ещё раз</button></div>`);
    }
    const b = document.getElementById('quiz-done');
    if (b) b.addEventListener('click', advance);
    const r = document.getElementById('quiz-retry');
    if (r) r.addEventListener('click', () => renderStep(document.getElementById('page')));
  }

  function destroy() {
    destroyTimers();
    board = null; engine = null; course = null; lesson = null;
  }

  return { page, destroy };
})();
