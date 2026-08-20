/*
 * Страница «Игра»: выбор уровня и цвета, партия с ботом, переправка партии,
 * эндшпильная практика, разбор ошибок после партии.
 */
window.PlayPage = (function () {
  'use strict';
  let board = null;
  let engine = null;
  let game = null; // {level, userWhite, over, sanMoves:[], thinking, evals}
  let botTimer = null;

  const LEVELS = [
    { id: 1, name: 'Новичок', elo: '~700' },
    { id: 2, name: 'Любитель', elo: '~1100' },
    { id: 3, name: 'Клубный', elo: '~1500' },
    { id: 4, name: 'Сильный', elo: '~1800' },
    { id: 5, name: 'Мастер', elo: '~2100' },
  ];

  function page(el) {
    destroyTimer();
    game = null;
    el.innerHTML = `
      <h2 style="margin:4px 0 12px">♟️ Игра с ботом</h2>
      <div class="card">
        <h3>Выберите уровень</h3>
        <div class="level-grid" id="level-grid"></div>
        <h3 style="margin-top:16px">Ваш цвет</h3>
        <div class="seg" id="color-seg">
          <button data-c="w" class="sel">⚪ Белые</button>
          <button data-c="b">⚫ Чёрные</button>
          <button data-c="r">🎲 Случайно</button>
        </div>
        <div class="btn-row">
          <button class="btn btn-green" id="btn-start" style="flex:2;min-width:200px">▶ Начать партию</button>
        </div>
      </div>
      <div class="card">
        <h3>🎯 Эндшпильная практика</h3>
        <div class="grid-2">
          <button class="btn" id="eg-kq">👑 Мат ферзём (K+Ф vs K)</button>
          <button class="btn" id="eg-kr">🚢 Мат ладьёй (K+Л vs K)</button>
        </div>
      </div>`;

    const importCard = document.createElement('button');
    importCard.className = 'pgn-launch';
    importCard.innerHTML = '<span>📥</span><div><b>Разобрать свою партию</b><small>Вставьте PGN из Lichess или Chess.com</small></div><span>›</span>';
    importCard.addEventListener('click', () => { location.hash = '#/pgn'; });
    el.appendChild(importCard);

    const requestedLevel = Number((location.hash.match(/[?&]level=(\d+)/) || [])[1]);
    let selLevel = requestedLevel >= 1 && requestedLevel <= 5 ? requestedLevel : 3;
    let selColor = 'w';
    const grid = el.querySelector('#level-grid');
    grid.innerHTML = LEVELS.map(l => `
      <div class="level-card ${l.id === selLevel ? 'sel' : ''}" data-l="${l.id}">
        <div class="lv-ico">${['🧑🏻','🧔🏻','🧑🏼‍💼','👨🏽‍🦳','🧔🏽‍♂️'][l.id - 1]}</div>
        <div class="lv-name">${l.name}</div>
        <div class="lv-elo">${l.elo}</div>
      </div>`).join('');
    grid.addEventListener('click', (ev) => {
      const c = ev.target.closest('.level-card');
      if (!c) return;
      selLevel = +c.dataset.l;
      grid.querySelectorAll('.level-card').forEach(x => x.classList.toggle('sel', x === c));
      TG.tap();
    });
    const seg = el.querySelector('#color-seg');
    seg.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      selColor = b.dataset.c;
      seg.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
      TG.tap();
    });
    el.querySelector('#btn-start').addEventListener('click', () => {
      const userWhite = selColor === 'r' ? Math.random() < 0.5 : selColor === 'w';
      startGame(el, new Engine(), selLevel, userWhite);
    });
    el.querySelector('#eg-kq').addEventListener('click', () => {
      startGame(el, new Engine('7k/8/8/8/8/8/8/K5Q1 w - - 0 1'), 4, true, { kind: 'mate', name: 'Мат ферзём' });
    });
    el.querySelector('#eg-kr').addEventListener('click', () => {
      startGame(el, new Engine('7k/8/8/8/8/8/8/K6R w - - 0 1'), 4, true, { kind: 'mate', name: 'Мат ладьёй' });
    });
  }

  function destroyTimer() { if (botTimer) { clearTimeout(botTimer); botTimer = null; } }

  function startGame(el, eng, level, userWhite, goal) {
    destroyTimer();
    engine = eng;
    game = { level, userWhite, over: false, sanMoves: [], thinking: false, goal: goal || null, userPlies: 0, startFen: eng.fen() };

    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <a href="#" id="back-setup">← Выбор уровня</a>
        <span class="badge">${LEVELS[level - 1].name} ${LEVELS[level - 1].elo}</span>
      </div>
      <div class="layout-2col">
        <div>
          <div class="board-wrap" id="play-board"></div>
          <div id="play-coach" style="display:none;margin-top:8px"></div>
        </div>
        <div class="side-panel card">
          <div class="status-line" id="play-status"></div>
          <div class="movelist" id="play-moves" style="display:none"></div>
          <div class="btn-row">
            <button class="btn btn-sm btn-outline" id="btn-takeback">↺ Отменить ход</button>
            <button class="btn btn-sm btn-outline" id="btn-flip">⇅ Перевернуть</button>
            <button class="btn btn-sm btn-red" id="btn-resign">🏳 Сдаться</button>
          </div>
          <div class="btn-row">
            <button class="btn btn-sm" id="btn-check" style="display:none">🔍 Проверить на ошибки</button>
          </div>
        </div>
      </div>`;

    el.querySelector('#back-setup').addEventListener('click', (e) => { e.preventDefault(); page(el); });
    el.querySelector('#btn-takeback').addEventListener('click', takeback);
    el.querySelector('#btn-flip').addEventListener('click', () => { board.flip(); TG.tap(); });
    el.querySelector('#btn-resign').addEventListener('click', () => {
      if (!game.over) finish('resign');
    });
    el.querySelector('#btn-check').addEventListener('click', analyze);

    board = new BoardView(el.querySelector('#play-board'), { onUserMove });
    board.setOrientation(userWhite ? 'w' : 'b');
    board.setInteractive(userWhite ? 'w' : 'b');
    board.bind(engine);
    updateStatus();
    if (!engine.whiteToMove || !userWhite) {
      if (engine.whiteToMove && !userWhite) botMove();
      else if (!engine.whiteToMove && userWhite === false) botMove();
      else if (!engine.whiteToMove) botMove();
    }
  }

  function updateStatus(text) {
    const el = document.getElementById('play-status');
    if (!el) return;
    if (game.over) return; // финальный статус ставит finish()
    const yourMove = engine.whiteToMove === game.userWhite;
    el.innerHTML = text || (game.thinking
      ? '<span class="spinner"></span> Бот думает…'
      : (yourMove ? '<b>Ваш ход</b>' : 'Ход бота…'));
    // список ходов
    const ml = document.getElementById('play-moves');
    if (ml && game.sanMoves.length) {
      ml.style.display = '';
      let html = '';
      const first = Math.max(0, game.sanMoves.length - 20);
      if (first) html += `<span class="muted">… предыдущие ходы скрыты</span>`;
      for (let i = first - (first % 2); i < game.sanMoves.length; i += 2) {
        html += `<span class="mvnum">${i / 2 + 1}.</span><span class="mv">${game.sanMoves[i]}</span> ` +
          (game.sanMoves[i + 1] ? `<span class="mv">${game.sanMoves[i + 1]}</span> ` : '');
      }
      ml.innerHTML = html;
      ml.scrollTop = ml.scrollHeight;
    }
  }

  function onUserMove(uci) {
    if (!game || game.over || game.thinking) return;
    if (engine.whiteToMove !== game.userWhite) return;
    const m = engine.uciToMove(uci);
    if (!m) return;
    // Оценка хода до применения (для комментариев тренера)
    const evalBefore = game.userPlies >= 2 ? ChessAI.quickEval(engine, 1, 120) : null;
    const san = engine.moveToSan(m);
    engine.makeMove(m);
    const evalAfter = game.userPlies >= 2 ? ChessAI.quickEval(engine, 1, 120) : null;
    game.sanMoves.push(san);
    game.userPlies++;
    (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
    board.bind(engine);
    if (engine.inCheck()) Sfx.check();
    // Комментарий тренера на ход
    showCoachComment(m, san, evalBefore, evalAfter);
    if (checkEnd()) return;
    botMove();
  }

  // Тренер комментирует ходы в реальном времени
  function showCoachComment(m, san, evBefore, evAfter) {
    const el = document.getElementById('play-coach');
    if (!el) return;
    const sign = game.userWhite ? 1 : -1;
    let text = '';
    // Рокировка
    if (m.flags === Engine.F_KCASTLE || m.flags === Engine.F_QCASTLE) {
      text = m.flags === Engine.F_KCASTLE
        ? 'Король в безопасности — хорошая основа для атаки в центре.'
        : 'Длинная рокировка: король надёжно спрятан, ладья работает по открытой линии.';
    }
    // Превращение
    else if (m.promo) {
      text = 'Пешка дошла до конца — теперь у вас лишняя фигура!';
    }
    // Взятие
    else if (m.captured && evBefore !== null && evAfter !== null) {
    const gain = (evAfter * sign) - (evBefore * sign);
    if (gain > 80) text = 'Материал в вашу пользу. Продолжайте давить.';
    else if (gain < -120) text = 'Фигура под ударом. Проверяйте защиту перед каждым ходом.';
    else text = 'Взятие. Убедитесь, что замена выгодна.';
    }
    // Оценочный комментарий
    else if (evBefore !== null && evAfter !== null) {
      const loss = (evBefore * sign) - (evAfter * sign);
      if (loss > 250) text = 'Внимание: этот ход ослабляет позицию. Вернитесь и попробуйте другой вариант.';
      else if (loss > 100) text = 'Есть более точный ход. Присмотритесь к центру и линиям фигур.';
      else if (loss < -80) text = 'Хороший ход! Позиция улучшается.';
      else if (game.userPlies <= 6) text = 'Развитие — ключ в дебюте. Выводите фигуры и контролируйте центр.';
    }
    if (!text && game.userPlies <= 4) text = 'Продолжайте развитие. Цель дебюта — подготовить атаку.';
    if (!text) return;
    const c = Coach.current();
    el.innerHTML = `<div class="coach-bubble" style="--coach-color:${c.color}"><span class="coach-avatar">${c.avatar}</span><div><b>${c.name} · ${san}</b><span>${text}</span></div></div>`;
    el.style.display = '';
    setTimeout(() => { if (el) el.style.display = 'none'; }, 3500);
  }

  function botMove() {
    game.thinking = true;
    updateStatus();
    botTimer = setTimeout(async () => {
      const fenBeforeSearch = engine.fen();
      const uci = await ChessAI.selectMoveAsync(engine, game.level);
      if (!game || game.over || engine.fen() !== fenBeforeSearch) return;
      game.thinking = false;
      if (!uci) { checkEnd(); return; }
      const m = engine.uciToMove(uci);
      const san = engine.moveToSan(m);
      engine.makeMove(m);
      game.sanMoves.push(san);
      (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
      board.bind(engine);
      if (engine.inCheck()) Sfx.check();
      if (!checkEnd()) updateStatus();
    }, 300 + Math.random() * 400);
  }

  function checkEnd() {
    const res = engine.result();
    if (res === null) return false;
    const userWhite = game.userWhite;
    if (game.goal) {
      // практика эндшпиля
      finish(res === (userWhite ? 'w' : 'b') ? 'goal-win' : 'goal-fail');
    } else if (res === 'draw') finish('draw');
    else if (res === (userWhite ? 'w' : 'b')) finish('win');
    else finish('loss');
    return true;
  }

  function finish(outcome) {
    game.over = true;
    destroyTimer();
    board.setInteractive(null);
    const userWhite = game.userWhite;

    let title, emoji, outcomeKey = outcome;
    if (outcome === 'win') { title = 'Победа!'; emoji = '🎉'; }
    else if (outcome === 'resign' || outcome === 'loss') { title = 'Поражение'; emoji = '😅'; outcomeKey = 'loss'; }
    else if (outcome === 'goal-win') { title = 'Мат поставлен!'; emoji = '👑'; outcomeKey = null; }
    else if (outcome === 'goal-fail') { title = 'Не вышло'; emoji = '🤔'; outcomeKey = null; }
    else { title = 'Ничья'; emoji = '🤝'; outcomeKey = 'd'; }

    if (outcomeKey) Store.recordBotGame(game.level, outcomeKey === 'win' ? 'w' : outcomeKey === 'loss' ? 'l' : 'd');
    if (outcome === 'win' || outcome === 'goal-win') { Sfx.success(); TG.success(); }
    else if (outcome !== 'draw') { Sfx.error(); TG.error(); }

    updateStatusFinal(title);
    App.updateTopbar();

    // модальное окно
    const root = document.getElementById('modal-root');
    const botElo = { 1: '600–800', 2: '900–1200', 3: '1300–1600', 4: '1600–1900', 5: '1900–2200' }[game.level] || '~1500';
    const userElo = Store.get().puzzleRating;
    root.innerHTML = `
      <div class="modal-back" id="modal-back">
        <div class="modal">
          <div class="emoji">${emoji}</div>
          <h3>${title}</h3>
          <div class="muted" style="margin-bottom:6px">${game.sanMoves.length} полуходов</div>
          <div style="display:flex;gap:10px;justify-content:center;margin-bottom:14px">
            <div class="elo-badge"><small>Вы</small><b>~${userElo}</b></div>
            <div class="elo-badge"><small>Соперник</small><b>${botElo}</b></div>
          </div>
          <div class="btn-row">
            <button class="btn btn-outline" id="m-analysis">🔍 Разбор ошибок</button>
          </div>
          ${(outcome === 'win' || outcome === 'goal-win') ? '<div class="btn-row"><button class="btn btn-outline" id="m-share">↗ Поделиться победой</button></div>' : ''}
          <div class="btn-row">
            <button class="btn" id="m-again">Ещё партия</button>
            <button class="btn btn-green" id="m-close">ОК</button>
          </div>
        </div>
      </div>`;
    const close = () => { root.innerHTML = ''; };
    root.querySelector('#m-close').addEventListener('click', close);
    root.querySelector('#m-again').addEventListener('click', () => { close(); page(document.getElementById('page')); });
    root.querySelector('#modal-back').addEventListener('click', (e) => { if (e.target.id === 'modal-back') close(); });
    const anBtn = root.querySelector('#m-analysis');
    if (anBtn) anBtn.addEventListener('click', () => { close(); analyze(); });
    const shareBtn = root.querySelector('#m-share');
    if (shareBtn) shareBtn.addEventListener('click', () => { TG.shareResult(`♟️ Я победил бота ${LEVELS[game.level - 1].name} в «Шахматном тренере». Попробуй и ты!`); TG.success(); });
  }

  function updateStatusFinal(title) {
    const el = document.getElementById('play-status');
    if (el) el.innerHTML = `<b style="font-size:1.1rem">${title}</b>`;
    const chBtn = document.getElementById('btn-check');
    if (chBtn && game.userPlies >= 4) chBtn.style.display = '';
  }

  // Отмена последнего хода пользователя (пара полуходов)
  function takeback() {
    if (!game || game.over || game.thinking) return;
    if (engine.undoStack.length < 2) return;
    if (engine.whiteToMove === game.userWhite) {
      // отменяем ход бота и свой
      engine.undoMove(); engine.undoMove();
    } else {
      // бот не успел ответить (или мы чёрные и бот не сходил) — отменяем один
      engine.undoMove();
    }
    game.sanMoves.splice(-Math.min(2, game.sanMoves.length));
    game.userPlies = Math.max(0, game.userPlies - 1);
    board.bind(engine);
    updateStatus();
    TG.tap();
  }

  // Поверхностный разбор: отмечаем ходы пользователя с большой потерей оценки
  function analyze() {
    const btn = document.getElementById('btn-check');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Анализ…'; }
    updateStatus('<span class="spinner"></span> Анализ партии…');
    setTimeout(() => {
      const moves = engine.undoStack.map(u => u.m);
      const blunders = [];
      const userWhite = game.userWhite;
      const e2 = new Engine(game.startFen || Engine.START_FEN);
      for (let i = 0; i < moves.length; i++) {
        const moverIsUser = (i % 2 === 0) === userWhite;
        if (moverIsUser) {
          const beforeFen = e2.fen();
          const ev = ChessAI.quickEval(e2, 2, 250); // оценка до хода пользователя (со стороны белых)
          // после хода
          const sanBefore = e2.moveToSan(moves[i]);
          e2.makeMove(moves[i]);
          const evAfter = ChessAI.quickEval(e2, 2, 250);
          // потеря для игрока
          const sign = userWhite ? 1 : -1;
          const loss = (ev * sign) - (evAfter * sign);
          const moveNo = Math.floor(i / 2) + 1;
          if (loss >= 300 && loss < 700) blunders.push({ no: moveNo, san: sanBefore, loss, kind: 'неточность', fen: beforeFen });
          else if (loss >= 700) blunders.push({ no: moveNo, san: sanBefore, loss, kind: 'зевок', fen: beforeFen });
        } else {
          e2.makeMove(moves[i]);
        }
      }
      const userMoves = moves.filter((_, i) => (i % 2 === 0) === userWhite);
      const captures = userMoves.filter(m => m.captured).length;
      const castle = game.sanMoves.some((san, i) => ((i % 2 === 0) === userWhite) && san.startsWith('O-O'));
      const material = engine.material(userWhite);
      const mainIssue = blunders.length
        ? `Наиболее важный момент — ход ${blunders[0].no}. ${blunders[0].san}: перед ходом проверяйте, не остаётся ли фигура без защиты.`
        : material < -2
          ? 'Вы уступили материал. В спокойных позициях сначала посчитайте атакующих и защитников фигуры.'
          : !castle && game.userPlies >= 8
            ? 'Король так и не рокировался. В дебюте безопасность короля обычно важнее лишней пешки.'
            : 'Крупных тактических провалов не видно. Хорошая база — теперь старайтесь чаще создавать угрозы.';
      const next = blunders.length || material < -2 ? 'Следующее упражнение: задачи на висячие фигуры.' : !castle ? 'Следующее упражнение: урок «Три правила дебюта».' : 'Следующее упражнение: 5 тактических задач.';
      const focusTopic = blunders.length || material < -2 ? 'hanging' : !castle ? 'opening' : 'tactics';
      Store.recordLearningSignal(focusTopic, blunders.length ? 2 : 1);
      const list = blunders.slice(0, 3).map(b => `<div class="analysis-item"><b>${b.no}. ${b.san}</b><span>${b.kind}: потеря примерно ${(b.loss / 100).toFixed(1)} пешки</span></div>`).join('');
      const key = blunders[0];
      const bestUci = key ? ChessAI.selectMove(new Engine(key.fen), 3) : null;
      let bestSan = '';
      if (bestUci) { const be = new Engine(key.fen); const bm = be.uciToMove(bestUci); bestSan = bm ? be.moveToSan(bm) : bestUci; }
      const el = document.getElementById('play-status');
      if (el) {
        el.innerHTML = `<div class="analysis-title">🔍 Разбор от тренера</div>
          ${Coach.bubble('analysis')}
          <div class="analysis-summary"><span>Материал: <b class="${material < 0 ? 'analysis-bad' : material > 0 ? 'analysis-good' : ''}">${material > 0 ? '+' : ''}${material}</b></span><span>Рокировка: <b>${castle ? '✓' : '—'}</b></span><span>Взятий: <b>${captures}</b></span></div>
          <div class="msg ${blunders.length || material < -2 ? 'err' : 'ok'}">${mainIssue}</div>
          ${list || '<div class="muted" style="font-size:.84rem">Явных зевков движок не нашёл.</div>'}
          ${key ? `<div class="key-position"><b>Ключевая позиция перед ходом ${key.no}</b><div class="analysis-board" id="analysis-board"></div><div class="muted" style="font-size:.82rem;margin-top:6px">Лучший практический ход: <b style="color:var(--gold)">${bestSan}</b></div></div>` : ''}
          <div class="analysis-next">🎯 ${next} <button class="btn btn-sm" id="analysis-train">Тренировать</button></div>`;
      }
      if (key) {
        const target = document.getElementById('analysis-board');
        if (target) {
          const preview = new BoardView(target, {});
          const keyEngine = new Engine(key.fen);
          preview.setOrientation(userWhite ? 'w' : 'b'); preview.setInteractive(null); preview.bind(keyEngine);
          if (bestUci) { preview.addHighlight(Engine.nameSq(bestUci.slice(0, 2)), 'hint'); preview.addHighlight(Engine.nameSq(bestUci.slice(2, 4)), 'hint'); }
        }
      }
      const ml = document.getElementById('play-moves');
      if (ml) {
        // подсветим ходы в списке
        const mvs = ml.querySelectorAll('.mv');
        blunders.forEach(b => { if (mvs[(b.no - 1) * 2 + (userWhite ? 0 : 1)]) mvs[(b.no - 1) * 2 + (userWhite ? 0 : 1)].classList.add('blunder'); });
      }
      const btn2 = document.getElementById('btn-check');
      if (btn2) { btn2.disabled = false; btn2.innerHTML = '🔍 Проверить на ошибки'; }
      const train = document.getElementById('analysis-train');
      if (train) train.addEventListener('click', () => { location.hash = focusTopic === 'opening' ? '#/learn?lesson=o1' : '#/puzzles?theme=hanging'; });
    }, 60);
  }

  function destroy() {
    destroyTimer();
    board = null; engine = null; game = null;
  }

  return { page, destroy };
})();
