/*
 * Тренажёр тактики: задачи из базы Lichess с рейтингованием Эло,
 * подсказками, показом решения и сериями (как на chess.com, только бесплатно).
 */
window.Trainer = (function () {
  'use strict';

  const THEMES = { mate1:'Мат в 1',mate2:'Мат в 2',mate3:'Мат в 3',fork:'Вилка',pin:'Связка',skewer:'Рентген',discovered:'Открытое нападение',doublecheck:'Двойной шах',hanging:'Висячая фигура',trapped:'Пойманная фигура',deflection:'Отвлечение',attraction:'Завлечение',sacrifice:'Жертва',overload:'Перегрузка',interference:'Перекрытие',quiet:'Тихий ход' };
  let board = null;
  let engine = null;
  let puzzle = null;
  let movesApplied = 0;
  let moves = [];
  let failed = false;
  let finished = false;
  let locked = false;
  let recorded = false;
  let hintStage = 0;
  let themeFilter = 'all';
  let themesExpanded = false;
  let recent = []; // последние показанные, чтобы не повторять
  let session = null; // { kind, target, completed }

  async function pickPuzzle() {
    const base = Store.get().puzzleRating;
    const user = session && session.kind === 'warmup' ? base - 180 : session && session.kind === 'challenge' ? base + 150 : base;
    let candidates = await PuzzleDB.query({ rating: user, theme: themeFilter, seen: Store.get().seenPuzzles });
    candidates = candidates.filter(p => !recent.includes(p.fen + p.moves));
    if (!candidates.length) { recent = []; candidates = await PuzzleDB.query({ rating: user, theme: themeFilter, seen: [] }); }
    // предпочитаем задачи ближе к рейтингу игрока
    candidates.sort((a, b) => Math.abs(a.r - user) - Math.abs(b.r - user));
    const top = candidates.slice(0, Math.min(12, candidates.length));
    return top[Math.floor(Math.random() * top.length)];
  }

  function eloDelta(user, puzzleR, score) {
    const games = Store.get().puzzleStats.solved + Store.get().puzzleStats.failed;
    return PuzzleRating.delta(user, puzzleR, score === 1, games);
  }

  function solverIsWhite() {
    // moves[0] делает сторона из FEN; игрок отвечает — цвет противоположен FEN
    return engine.whiteToMove; // после применения moves[0] именно игрок получает ход
  }

  async function page(el) {
    const requestedTheme = (location.hash.match(/[?&]theme=([^&]+)/) || [])[1];
    const requestedSession = (location.hash.match(/[?&]session=([^&]+)/) || [])[1];
    session = requestedSession ? { kind: requestedSession, target: requestedSession === 'warmup' ? 2 : 1, completed: 0 } : null;
    if (requestedTheme && THEMES[requestedTheme]) themeFilter = requestedTheme;
    el.innerHTML = `
      <div class="layout-2col">
        <div>
          <div class="board-wrap"><div id="trainer-board"></div></div>
        </div>
        <div class="side-panel card" id="trainer-panel"></div>
      </div>
      <div class="card" style="margin-top:12px">
        <h3>Тема</h3>
        <div class="chips" id="theme-chips"></div>
      </div>
    `;

    const chips = el.querySelector('#theme-chips');
    const all = [['all', 'Все темы']].concat(Object.entries(THEMES));
    const renderThemes = () => {
      const visible = themesExpanded ? all : all.slice(0, 8);
      // Текущая выбранная тема всегда остаётся в виртуальном окне.
      if (!visible.some(([id]) => id === themeFilter)) visible.push(all.find(([id]) => id === themeFilter));
      chips.innerHTML = visible.map(([k, name]) => `<span class="chip ${k === themeFilter ? 'sel' : ''}" data-t="${k}">${name}</span>`).join('') +
        `<button class="chip" data-themes-more>${themesExpanded ? 'Свернуть' : `Ещё ${all.length - visible.length}`}</button>`;
    };
    renderThemes();
    chips.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-themes-more]')) { themesExpanded = !themesExpanded; renderThemes(); return; }
      const c = ev.target.closest('.chip');
      if (!c) return;
      themeFilter = c.dataset.t;
      renderThemes();
      next();
    });

    board = new BoardView(el.querySelector('#trainer-board'), {
      onUserMove: onUserMove,
    });
    await next();
  }

  async function next() {
    const loadingPanel = document.getElementById('trainer-panel');
    if (loadingPanel) loadingPanel.innerHTML = '<span class="spinner"></span> Загружаем задачу…';
    puzzle = await pickPuzzle();
    if (!puzzle) return;
    recent.push(puzzle.fen + puzzle.moves);
    if (recent.length > 60) recent.shift();
    engine = new Engine(puzzle.fen);
    moves = puzzle.moves.split(' ');
    movesApplied = 0;
    failed = false;
    finished = false;
    recorded = false;
    hintStage = 0;
    locked = false;

    // применяем ход соперника (moves[0])
    const m0 = engine.uciToMove(moves[0]);
    engine.makeMove(m0);
    movesApplied = 1;

    const white = solverIsWhite();
    board.setOrientation(white ? 'w' : 'b');
    board.setInteractive(white ? 'w' : 'b');
    board.clearHighlights();
    board.bind(engine);
    renderPanel();
  }

  function renderPanel(extraMsg) {
    const s = Store.get();
    const white = solverIsWhite();
    const panel = document.getElementById('trainer-panel');
    if (!panel) return;
    const streak = s.puzzleStats.streak;
    panel.innerHTML = `
      <div class="status-line">
        <span class="badge badge-gold">${s.puzzleRating}</span>
        <span class="badge">${THEMES[puzzle.t] || puzzle.t}</span>
        <span class="badge">${puzzle.r}</span>
        ${streak > 1 ? `<span class="badge badge-green">🔥 ${streak}</span>` : ''}
      </div>
      <div style="font-size:1.05rem;font-weight:700;margin:2px 0 6px">
        ${white ? '⚪ Белые ходят' : '⚫ Чёрные ходят'}
      </div>
      <div class="muted" style="font-size:0.88rem">Найдите лучший ход</div>
      ${session ? `<div class="session-label">${session.kind === 'warmup' ? 'Разминка' : 'Задача дня'}: ${session.completed + 1}/${session.target}</div>` : ''}
      ${Coach.bubble('puzzle')}
      <div id="trainer-msg">${extraMsg || ''}</div>
      <div class="btn-row">
        ${finished
          ? `<button class="btn btn-outline" id="btn-share">↗ Поделиться</button><button class="btn btn-green" id="btn-next">${session && session.completed >= session.target ? 'Вернуться к плану' : 'Следующая →'}</button>`
          : `<button class="btn" id="btn-hint">💡 Подсказка</button>
             <button class="btn" id="btn-sol">Показать решение</button>
             <button class="btn btn-outline" id="btn-skip">Пропустить</button>`}
      </div>
    `;
    const bh = panel.querySelector('#btn-hint');
    if (bh) bh.addEventListener('click', hint);
    const bs = panel.querySelector('#btn-sol');
    if (bs) bs.addEventListener('click', showSolution);
    const bk = panel.querySelector('#btn-skip');
    if (bk) bk.addEventListener('click', () => { fail(false); showSolution(); });
    const bn = panel.querySelector('#btn-next');
    if (bn) bn.addEventListener('click', () => {
      if (session && session.completed >= session.target) location.hash = '#/today';
      else next();
    });
    const share = panel.querySelector('#btn-share');
    if (share) share.addEventListener('click', () => {
      const streak = Store.get().puzzleStats.streak;
      const completedDaily = session && session.kind === 'challenge' && session.completed >= session.target;
      const text = completedDaily
        ? '🎯 Я решил ключевую задачу дня в «Шахматном тренере». Присоединяйся к бесплатной тренировке!'
        : `🧩 Я решил шахматную задачу${streak > 1 ? ` и собрал серию ${streak} 🔥` : ''} в «Шахматном тренере». Сможешь лучше?`;
      TG.shareResult(text); TG.success();
    });
  }

  function setMsg(html) {
    const el = document.getElementById('trainer-msg');
    if (el) el.innerHTML = html;
  }

  function feedback(kind, text, opts) {
    const old = document.querySelector('.puzzle-feedback');
    if (old) old.remove();
    const options = opts || {};
    const el = document.createElement('div');
    el.className = `puzzle-feedback feedback-${kind}`;
    el.innerHTML = `<span class="feedback-icon">${kind === 'success' ? '✓' : '!'}</span><div><b>${kind === 'success' ? 'Отличный ход!' : 'Попробуйте ещё'}</b><span>${text}</span></div>` +
      (options.sticky ? '<button class="feedback-action">Продолжить</button>' : '');
    document.body.appendChild(el);
    if (kind === 'success') Sfx.ding();
    setTimeout(() => el.classList.add('show'), 20);
    const dismiss = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 220); };
    if (options.sticky) {
      el.querySelector('.feedback-action').addEventListener('click', () => { TG.tap(); dismiss(); if (options.onContinue) options.onContinue(); });
    } else {
      setTimeout(dismiss, 2100);
    }
  }

  function onUserMove(uci) {
    if (locked || finished) return;
    const expected = moves[movesApplied];
    if (!expected) return;
    if (uci === expected) {
      const move = engine.uciToMove(expected);
      applyMove(expected);
      board.flashSquare(engine.undoStack[engine.undoStack.length - 1].m.to, 'flash-ok');
      TG.move(!!(move && move.captured));
      feedback('success', Coach.message('correct'));
      if (movesApplied >= moves.length) {
        solve();
      } else {
        // ход соперника
        locked = true;
        renderPanel(`<div class="msg info">${Coach.message('correct')} Соперник отвечает…</div>`);
        setTimeout(() => {
          applyMove(moves[movesApplied]);
          locked = false;
          if (movesApplied >= moves.length) solve();
          else renderPanel();
        }, 500);
      }
    } else {
      // неверный ход — не применяем
      const m = engine.uciToMove(uci);
      if (m) board.flashSquare(m.to, 'flash-wrong');
      board.shake();
      Sfx.error();
      TG.error();
      if (!failed) fail(true);
      feedback('error', Coach.message('error'));
      renderPanel(`<div class="msg err">${Coach.message('error')} Попробуйте ещё раз — позиция не изменилась.</div>`);
    }
  }

  function applyMove(uci) {
    const m = engine.uciToMove(uci);
    engine.makeMove(m);
    movesApplied++;
    (m.captured ? Sfx.capture : Sfx.move).call(Sfx);
    board.clearHighlights();
    board.bind(engine);
    if (engine.inCheck()) Sfx.check();
    App.updateTopbar();
  }

  function record(score) {
    if (recorded) return;
    recorded = true;
    const delta = eloDelta(Store.get().puzzleRating, puzzle.r, score);
    Store.recordPuzzle(puzzle.t, score === 1, delta, puzzle.fen + puzzle.moves);
    return delta;
  }

  function solve() {
    finished = true;
    locked = true;
    const delta = record(1) || 0;
    TG.success();
    const good = failed
      ? `<div class="msg ok">Решено (после ошибки). Рейтинг задач: <b>${Store.get().puzzleRating}</b></div>`
      : `<div class="msg ok">🎉 Верно! ${delta >= 0 ? `<span class="rating-delta rating-up">+${delta}</span>` : `<span class="rating-delta rating-down">${delta}</span>`} → <b>${Store.get().puzzleRating}</b></div>`;
    const streakLine = Store.get().puzzleStats.streak > 1 ? `<div class="msg info">${Coach.message('streak', { streak: Store.get().puzzleStats.streak })}</div>` : '';
    if (session) session.completed++;
    renderPanel(`${good}<div class="msg info">${Coach.message('win')}</div>${streakLine}`);
    // Финальная плашка не исчезает сама: сочная кнопка «Продолжить» ведёт к следующей задаче.
    feedback('success', `${delta >= 0 ? '+' + delta : delta} → ${Store.get().puzzleRating}`, {
      sticky: true,
      onContinue: () => {
        if (session && session.completed >= session.target) location.hash = '#/today';
        else next();
      },
    });
    App.updateTopbar();
  }

  function fail(allowRetry) {
    if (failed) return;
    failed = true;
    const delta = record(0) || 0;
    Sfx.error();
    App.updateTopbar();
    setMsg(`<div class="msg err"><span class="rating-delta rating-down">${delta}</span> → ${Store.get().puzzleRating}</div>`);
  }

  function hint() {
    const expected = moves[movesApplied];
    if (!expected || finished) return;
    const from = Engine.nameSq(expected.slice(0, 2));
    hintStage++;
    if (hintStage === 1) {
      board.clearHighlights();
      board.addHighlight(from, 'hint');
      setMsg('<div class="msg info">Подсказка: обратите внимание на подсвеченную фигуру</div>');
    } else {
      const to = Engine.nameSq(expected.slice(2, 4));
      board.clearHighlights();
      board.addHighlight(from, 'hint');
      board.addHighlight(to, 'hint');
      setMsg('<div class="msg info">Ходите с подсвеченной клетки на другую подсвеченную</div>');
    }
    TG.tap();
  }

  function showSolution() {
    locked = true;
    finished = true;
    board.clearHighlights();
    let i = movesApplied;
    const step = () => {
      if (i >= moves.length) {
        const san = engine.moveToSan(engine.undoStack[engine.undoStack.length - 1].m);
        renderPanel(`<div class="msg info">Решение показано. Последний ход: <b>${san}</b></div>`);
        return;
      }
      const uci = moves[i];
      const m = engine.uciToMove(uci);
      const san = engine.moveToSan(m);
      engine.makeMove(m);
      movesApplied++;
      i++;
      board.bind(engine);
      (m.captured ? Sfx.capture : Sfx.move).call(Sfx);
      renderPanel(`<div class="msg info">Ход: <b>${san}</b></div>`);
      setTimeout(step, 550);
    };
    step();
  }

  function destroy() {
    board = null; engine = null;
  }

  return { page, destroy, next };
})();
