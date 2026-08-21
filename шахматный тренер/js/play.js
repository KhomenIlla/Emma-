/*
 * Страница «Игра»: 6 тренеров-ботов с выбором Эло, у каждого — свой дебютный репертуар
 * и характер. Тренер комментирует каждый ход игрока; после зевка — угроза стрелкой,
 * подсказка фигурой и полный диктант хода при повторной ошибке.
 * Игровой рейтинг (Эло) считается только из партий и не связан с рейтингом задач.
 */
window.PlayPage = (function () {
  'use strict';
  let board = null;
  let engine = null;
  let game = null; // {bot, botElo, userWhite, over, sanMoves:[], thinking, blunders}
  let botTimer = null;

  // ---------- Боты: дебютные книги (UCI с начальной позиции) и характеры ----------
  const BOTS = [
    { id: 'emma', name: 'Эмма', style: 'позиционное давление', elo: 1000, delay: [500, 1100], tilt: null,
      book: [
        ['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','c2c3','g8f6','d2d3','d7d6'],
        ['e2e4','c7c5','g1f3','d7d6','d2d4','c5d4','f3d4','g8f6','b1c3','a7a6'],
        ['d2d4','d7d5','c2c4','c7c6','b1c3','g8f6','g1f3','e7e6'] ] },
    { id: 'ilya', name: 'Илья', style: 'острые тактические схемы', elo: 1400, delay: [350, 900], tilt: 'attack',
      book: [
        ['e2e4','e7e5','g1f3','b8c6','d2d4','e5d4','f3d4','g8f6','b1c3','f8b4'],
        ['e2e4','c7c5','g1f3','b8c6','d2d4','c5d4','f3d4','g8f6','b1c3','e7e5'] ] },
    { id: 'artur', name: 'Артур', style: 'классические дебюты', elo: 1800, delay: [700, 1500], tilt: null,
      book: [
        ['e2e4','e7e5','g1f3','b8c6','f1b5','a7a6','b5a4','g8f6','e1g1','f8e7'],
        ['d2d4','d7d5','c2c4','e7e6','b1c3','g8f6','g1f3','f8e7','c1g5','e8g8'] ] },
    { id: 'maksim', name: 'Максим', style: 'глубокий расчёт', elo: 2000, delay: [900, 2200], tilt: null,
      book: [
        ['d2d4','d7d5','c2c4','e7e6','b1c3','g8f6','c1g5','f8e7','e2e3','e8g8'],
        ['e2e4','e7e6','d2d4','d7d5','b1c3','f8b4','e4e5','c7c5'] ] },
    { id: 'ekaterina', name: 'Екатерина', style: 'надёжная защита', elo: 1200, delay: [600, 1300], tilt: null,
      book: [
        ['d2d4','d7d5','c1f4','g8f6','e2e3','e7e6','g1f3','f8d6','f1d3','e8g8'],
        ['e2e4','c7c6','d2d4','d7d5','e4e5','c8f5','g1f3','e7e6','f1e2','c6c5'] ] },
    { id: 'yulya', name: 'Юля', style: 'атака с первого хода', elo: 800, delay: [200, 600], tilt: 'attack',
      book: [
        ['e2e4','e7e5','f2f4','e5f4','f1c4','g8f6','g1f3','d7d5'],
        ['e2e4','c7c5','g1f3','e7e6','d2d4','c5d4','f3d4','d8c7'] ] },
  ];
  const ELO_OPTIONS = [600, 800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400];
  const PIECE_NAMES = { 1: 'пешку', 2: 'коня', 3: 'слона', 4: 'ладью', 5: 'ферзя', 6: 'короля' };

  // Эло → уровень движка + добавка шума (точная сила внутри диапазона уровня)
  const LEVEL_CENTERS = { 1: 700, 2: 1100, 3: 1500, 4: 1800, 5: 2100, 6: 2300 };
  function aiConfig(elo) {
    const level = elo < 900 ? 1 : elo < 1300 ? 2 : elo < 1700 ? 3 : elo < 2000 ? 4 : elo < 2250 ? 5 : 6;
    const noiseExtra = Math.max(0, Math.round((LEVEL_CENTERS[level] - elo) * 0.9));
    return { level, noiseExtra };
  }

  function coachOf(id) {
    const all = Array.isArray(Coach.all) ? Coach.all : Coach.all(); // all — массив тренеров
    return all.find(c => c.id === id) || all[0];
  }
  function botPhoto(bot, cls) {
    const c = coachOf(bot.id);
    return Coach.avatarHtml(c, cls || 'play-coach-avatar');
  }

  // ---------- Экран выбора ----------
  function page(el) {
    destroyTimer();
    game = null;
    const gr = Store.get().gameRating;
    let selBot = BOTS[0];
    let selElo = nearestElo(selBot.elo);
    let selColor = 'w';

    el.innerHTML = `
      <div class="play-coach-head">${botPhoto(selBot)}<div><h2 style="margin:0">♟️ Игра с тренером-ботом</h2><div class="muted" style="font-size:.8rem">Ваш игровой рейтинг: <b style="color:var(--gold)">${gr}</b> · меняется только от партий</div></div></div>
      <div class="card">
        <h3>Выберите соперника</h3>
        <div class="bot-grid" id="bot-grid"></div>
        <h3 style="margin-top:16px">Рейтинг соперника (Эло)</h3>
        <div class="elo-row" id="elo-row"></div>
        <div class="muted" style="font-size:.78rem;margin-top:6px" id="elo-hint"></div>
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

    function nearestElo(target) {
      return ELO_OPTIONS.reduce((a, b) => Math.abs(b - target) < Math.abs(a - target) ? b : a, ELO_OPTIONS[0]);
    }
    function drawBots() {
      const grid = el.querySelector('#bot-grid');
      grid.innerHTML = BOTS.map(b => {
        const c = coachOf(b.id);
        return `<div class="bot-card ${b.id === selBot.id ? 'sel' : ''}" data-bot="${b.id}" style="--bot-color:${c.color}">
          ${Coach.avatarHtml(c, 'bot-photo')}
          <div class="bot-name">${b.name}</div><div class="bot-style">${b.style}</div></div>`;
      }).join('');
      grid.querySelectorAll('[data-bot]').forEach(card => card.addEventListener('click', () => {
        selBot = BOTS.find(b => b.id === card.dataset.bot);
        selElo = nearestElo(selBot.elo);
        drawBots(); drawElo(); drawHead(); TG.tap();
      }));
    }
    function drawHead() {
      const head = el.querySelector('.play-coach-head');
      if (!head) return;
      head.innerHTML = `${botPhoto(selBot)}<div><h2 style="margin:0">♟️ Игра с тренером-ботом</h2><div class="muted" style="font-size:.8rem">Ваш игровой рейтинг: <b style="color:var(--gold)">${Store.get().gameRating}</b> · меняется только от партий</div></div>`;
    }
    function drawElo() {
      const row = el.querySelector('#elo-row');
      row.innerHTML = ELO_OPTIONS.map(e => `<button class="chip ${e === selElo ? 'sel' : ''}" data-elo="${e}">${e}</button>`).join('');
      row.querySelectorAll('[data-elo]').forEach(ch => ch.addEventListener('click', () => { selElo = +ch.dataset.elo; drawElo(); TG.tap(); }));
      el.querySelector('#elo-hint').textContent = `${selBot.name} · ${selElo} Эло — ${aiConfig(selElo).level <= 2 ? 'будет ошибаться, как живой новичок' : aiConfig(selElo).level === 3 ? 'клубная сила, ошибается редко' : 'сильный соперник, придётся постараться'}`;
    }
    drawBots(); drawElo();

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
      startGame(el, new Engine(), { bot: selBot, botElo: selElo }, userWhite);
    });
    el.querySelector('#eg-kq').addEventListener('click', () => {
      startGame(el, new Engine('7k/8/8/8/8/8/8/K5Q1 w - - 0 1'), null, true, { kind: 'mate', name: 'Мат ферзём' });
    });
    el.querySelector('#eg-kr').addEventListener('click', () => {
      startGame(el, new Engine('7k/8/8/8/8/8/8/K6R w - - 0 1'), null, true, { kind: 'mate', name: 'Мат ладьёй' });
    });
  }

  function destroyTimer() { if (botTimer) { clearTimeout(botTimer); botTimer = null; } }

  function startGame(el, eng, opponent, userWhite, goal) {
    destroyTimer();
    engine = eng;
    game = {
      bot: opponent ? opponent.bot : null,
      botElo: opponent ? opponent.botElo : 0,
      userWhite, over: false, sanMoves: [], uciMoves: [], thinking: false,
      goal: goal || null, userPlies: 0, startFen: eng.fen(), blunders: 0,
    };
    const cfg = opponent ? aiConfig(opponent.botElo) : { level: 4, noiseExtra: 0 };
    game.level = cfg.level; game.noiseExtra = cfg.noiseExtra;
    Sfx.gameStart();
    if (opponent) setTimeout(() => coachSay(Coach.pick('start', game.bot.id)), 600);

    const head = opponent
      ? `<a href="#" id="back-setup">← Выбор соперника</a><span class="badge">${game.bot.name} · ${game.botElo}</span>`
      : `<a href="#" id="back-setup">← Назад</a><span class="badge">${goal.name}</span>`;
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">${head}</div>
      <div class="layout-2col">
        <div>
          <div class="board-wrap" id="play-board"></div>
          <div id="play-coach" style="display:none;margin-top:8px"></div>
        </div>
        <div class="side-panel card">
          <div class="play-coach-row">${botPhoto(game.bot || { id: Coach.current().id })}<div class="status-line" id="play-status"></div></div>
          <div class="movelist" id="play-moves" style="display:none"></div>
          <div class="btn-row">
            <button class="btn btn-sm btn-outline" id="btn-takeback">↺ Вернуть ход</button>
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
    el.querySelector('#btn-resign').addEventListener('click', () => { if (!game.over) finish('resign'); });
    el.querySelector('#btn-check').addEventListener('click', analyze);

    board = new BoardView(el.querySelector('#play-board'), { onUserMove });
    board.setOrientation(userWhite ? 'w' : 'b');
    board.setInteractive(userWhite ? 'w' : 'b');
    board.bind(engine);
    updateStatus();
    if (engine.whiteToMove !== userWhite) botMove();
  }

  function updateStatus(text) {
    const el = document.getElementById('play-status');
    if (!el || game.over) return;
    const yourMove = engine.whiteToMove === game.userWhite;
    el.innerHTML = text || (game.thinking
      ? `<span class="spinner"></span> ${game.bot ? game.bot.name + ' думает…' : 'Бот думает…'}`
      : (yourMove ? '<b>Ваш ход</b>' : 'Ход соперника…'));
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

  // ---------- Тренер комментирует ходы ----------
  function coachSay(text, sticky) {
    const el = document.getElementById('play-coach');
    if (!el) return;
    const c = game.bot ? coachOf(game.bot.id) : Coach.current();
    el.innerHTML = `<div class="coach-bubble" style="--coach-color:${c.color}"><span class="coach-avatar" style="--coach-color:${c.color}"><i>${c.avatar}</i></span><div><b>${game.bot ? game.bot.name : c.name}</b><span>${text}</span></div></div>`;
    el.style.display = '';
    clearTimeout(el._t);
    if (!sticky) el._t = setTimeout(() => { el.style.display = 'none'; }, 4200);
  }

  // Дешёвая эвристика угрозы: взятие крупной фигуры или шах в ответ
  function findThreat() {
    const VAL = { 1: 100, 2: 320, 3: 330, 4: 500, 5: 900, 6: 0 };
    let best = null, bestScore = 0;
    for (const m of engine.legalMoves()) {
      let sc = m.captured ? VAL[Engine.TYPE_OF[m.captured]] : 0;
      if (engine.makeMove(m)) { if (engine.inCheck()) sc += 220; engine.undoMove(); }
      if (sc > bestScore) { bestScore = sc; best = m; }
    }
    return bestScore >= 300 ? best : null;
  }

  function unpulseTakeback() {
    const btn = document.getElementById('btn-takeback');
    if (btn) btn.classList.remove('pulse-grow');
  }

  function onUserMove(uci) {
    if (!game || game.over || game.thinking) return;
    if (engine.whiteToMove !== game.userWhite) return;
    const m = engine.uciToMove(uci);
    if (!m) return;
    board.clearArrows();
    board.clearHighlights();
    const fenBefore = engine.fen();
    const san = engine.moveToSan(m);
    engine.makeMove(m);
    game.sanMoves.push(san);
    game.uciMoves.push(uci);
    game.userPlies++;
    (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
    board.bind(engine);
    if (engine.inCheck()) Sfx.check();

    if (checkEnd()) return;
    // Оценка хода — в воркере, интерфейс не замирает
    if (game.userPlies < 3) {
      commentGoodMove(m, san, 0);
      botMove();
      return;
    }
    game.thinking = true;
    const token = game.uciMoves.length;
    Promise.all([
      ChessAI.evalAsync(fenBefore, 2, 400),
      ChessAI.evalAsync(engine.fen(), 2, 400),
    ]).then(([evB, evA]) => {
      if (!game || game.over || game.uciMoves.length !== token) return; // ход вернули — оценка неактуальна
      game.thinking = false;
      const sign = game.userWhite ? 1 : -1;
      const loss = evB === null || evA === null ? 0 : (evB * sign) - (evA * sign);
      const isBlunder = loss > 320;
      if (isBlunder) {
        game.blunders++;
        handleBlunder(fenBefore, san);
      } else {
        game.blunders = 0;
        unpulseTakeback();
        commentGoodMove(m, san, loss);
      }
      botMove(isBlunder ? 2600 : null);
    });
  }

  function commentGoodMove(m, san, loss) {
    const botId = game.bot && game.bot.id;
    let cat;
    if (m.flags === Engine.F_KCASTLE || m.flags === Engine.F_QCASTLE) cat = 'castle';
    else if (m.promo) cat = 'excellent';
    else if (loss <= 50) {
      const isCheck = engine.inCheck();
      cat = m.captured && Math.random() < 0.6 ? 'capture' : isCheck ? 'check' : 'excellent';
    }
    else if (loss <= 150) cat = 'good';
    else cat = 'inaccuracy';
    coachSay(Coach.pick(cat, botId));
  }

  function handleBlunder(fenBefore, san) {
    const tier = game.blunders;
    const btn = document.getElementById('btn-takeback');
    if (btn) btn.classList.add('pulse-grow');
    // Угроза соперника — красной стрелкой
    const threat = findThreat();
    if (threat) board.drawArrow(threat.from, threat.to, 'red');

    if (tier === 1) {
      coachSay(`${Coach.pick('blunder', game.bot.id)} Красная стрелка — чем ответит соперник. Можно вернуть ход и попробовать снова.`, true);
      return;
    }
    // tier 2+: подсказка фигурой, tier 3+ — диктуем ход целиком
    const probe = new Engine(fenBefore);
    ChessAI.selectMoveAsync(probe, 3).then(bestUci => {
      if (!game || game.over) return;
      if (!bestUci) { coachSay('Снова неточно. Верните ход и посмотрите на угрожающие фигуры соперника.', true); return; }
      const bm = probe.uciToMove(bestUci);
      const fromName = Engine.sqName(bm.from), toName = Engine.sqName(bm.to);
      const pname = PIECE_NAMES[Engine.TYPE_OF[bm.piece]] || 'фигуру';
      if (tier === 2) {
        board.clearHighlights();
        board.addHighlight(bm.from, 'hint');
        coachSay(`Снова неточно. Подсказка: переставьте ${pname} с поля ${fromName}.`, true);
      } else {
        board.clearHighlights();
        board.addHighlight(bm.from, 'hint');
        board.addHighlight(bm.to, 'hint');
        board.drawArrow(bm.from, bm.to, 'gold');
        coachSay(`Хорошо, показываю прямо: сыграйте ${pname} ${fromName} → ${toName}.`, true);
      }
    });
  }

  // ---------- Ход бота ----------
  function bookMove() {
    if (!game.bot || !game.uciMoves) return null;
    const hist = game.uciMoves;
    for (const line of game.bot.book) {
      if (line.length <= hist.length) continue;
      let ok = true;
      for (let i = 0; i < hist.length; i++) if (line[i] !== hist[i]) { ok = false; break; }
      if (ok) return line[hist.length];
    }
    return null;
  }

  function botMove(extraDelay) {
    game.thinking = true;
    updateStatus();
    const [d1, d2] = (game.bot && game.bot.delay) || [400, 1000];
    const delay = Math.max(d1 + Math.random() * (d2 - d1), extraDelay || 0);
    botTimer = setTimeout(async () => {
      const fenBeforeSearch = engine.fen();
      let uci = bookMove();
      if (uci && !engine.uciToMove(uci)) uci = null; // книга не применима — играем сами
      if (!uci) uci = await ChessAI.selectMoveAsync(engine, game.level, game.noiseExtra);
      // Характер: «атакующие» боты при низкой Эло иногда предпочитают шахи
      if (uci && game.bot && game.bot.tilt === 'attack' && game.botElo <= 1500 && Math.random() < 0.2) {
        const checks = engine.legalMoves().filter(mm => { if (engine.makeMove(mm)) { const c = engine.inCheck(); engine.undoMove(); return c; } return false; });
        if (checks.length) uci = engine.moveToUci(checks[Math.floor(Math.random() * checks.length)]);
      }
      if (!game || game.over || engine.fen() !== fenBeforeSearch) return;
      game.thinking = false;
      if (!uci) { checkEnd(); return; }
      const m = engine.uciToMove(uci);
      const san = engine.moveToSan(m);
      engine.makeMove(m);
      game.sanMoves.push(san);
      game.uciMoves.push(uci);
      (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
      board.bind(engine);
      if (engine.inCheck()) Sfx.check();
      if (!checkEnd()) updateStatus();
    }, delay);
  }

  function checkEnd() {
    const res = engine.result();
    if (res === null) return false;
    const userWhite = game.userWhite;
    if (game.goal) {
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
    board.clearArrows();
    unpulseTakeback();
    const userWhite = game.userWhite;

    let title, emoji, outcomeKey = outcome;
    if (outcome === 'win') { title = 'Победа!'; emoji = '🎉'; }
    else if (outcome === 'resign' || outcome === 'loss') { title = 'Поражение'; emoji = '😅'; outcomeKey = 'loss'; }
    else if (outcome === 'goal-win') { title = 'Мат поставлен!'; emoji = '👑'; outcomeKey = null; }
    else if (outcome === 'goal-fail') { title = 'Не вышло'; emoji = '🤔'; outcomeKey = null; }
    else { title = 'Ничья'; emoji = '🤝'; outcomeKey = 'd'; }

    // Честный Эло: только из партий, против выбранного рейтинга бота
    let delta = 0, gameRating = Store.get().gameRating;
    if (outcomeKey) delta = Store.recordBotGame(game.bot.id, game.botElo, outcomeKey === 'win' ? 'w' : outcomeKey === 'loss' ? 'l' : 'd');
    gameRating = Store.get().gameRating;
    if (outcome === 'win' || outcome === 'goal-win') { Sfx.success(); TG.success(); if (window.Confetti) Confetti.burst(130); }
    else if (outcome !== 'draw') { Sfx.error(); TG.error(); }

    updateStatusFinal(title);
    App.updateTopbar();

    const outcomeLine = outcomeKey === 'w' ? Coach.pick('win', game.bot.id)
      : outcomeKey === 'l' ? Coach.pick('loss', game.bot.id)
      : outcomeKey ? Coach.pick('draw', game.bot.id) : '';
    // партия доступна для нового разбора (#/review) + история
    if (!game.goal) {
      window.__lastGame = {
        startFen: game.startFen, uciMoves: game.uciMoves.slice(), userWhite,
        meta: { title: `vs ${game.bot.name} (${game.botElo})`, coachId: game.bot.id },
      };
      Store.pushGameHistory({
        ts: Date.now(), kind: 'bot', opp: game.bot.name + ' · ' + game.botElo,
        result: outcomeKey || null, plies: game.sanMoves.length,
        startFen: game.startFen, uciMoves: game.uciMoves.slice(), userWhite, coachId: game.bot.id,
      });
      window.__lastGame.meta.historyIdx = Store.get().gameHistory.length - 1;
    } else if (outcome === 'goal-win') {
      if (window.Achievements) Achievements.evaluate({ event: 'goal', name: game.goal.name });
    }
    if (window.Achievements) Achievements.evaluate({ event: 'game', outcome: outcomeKey, botElo: game.botElo, blunders: game.blunders });
    const root = document.getElementById('modal-root');
    const deltaHtml = delta >= 0 ? `<span class="rating-delta rating-up">+${delta}</span>` : `<span class="rating-delta rating-down">${delta}</span>`;
    root.innerHTML = `
      <div class="modal-back" id="modal-back">
        <div class="modal">
          <div class="emoji">${emoji}</div>
          <h3>${title}</h3>
          <div class="muted" style="margin-bottom:6px">${game.sanMoves.length} полуходов</div>
          <div style="display:flex;gap:10px;justify-content:center;margin-bottom:14px">
            <div class="elo-badge"><small>Вы (игровой)</small><b>${gameRating} ${deltaHtml}</b></div>
            <div class="elo-badge"><small>${game.bot.name}</small><b>${game.botElo}</b></div>
          </div>
          ${outcomeLine ? `<div class="muted" style="font-size:.84rem;margin:-6px 0 12px">💬 ${outcomeLine}</div>` : ''}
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
    if (anBtn) anBtn.addEventListener('click', () => { close(); location.hash = '#/review'; });
    const shareBtn = root.querySelector('#m-share');
    if (shareBtn) shareBtn.addEventListener('click', () => { TG.shareResult(`♟️ Я победил ${game.bot.name} (${game.botElo} Эло) в «Шахматном тренере». Мой игровой рейтинг: ${gameRating}. Попробуй и ты!`); TG.success(); });
  }

  function updateStatusFinal(title) {
    const el = document.getElementById('play-status');
    if (el) el.innerHTML = `<b style="font-size:1.1rem">${title}</b>`;
    const chBtn = document.getElementById('btn-check');
    if (chBtn && game.userPlies >= 4) chBtn.style.display = '';
  }

  // Отмена хода: работает и пока бот «думает» — таймер отменяется
  function takeback() {
    if (!game || game.over) return;
    if (game.thinking) { destroyTimer(); game.thinking = false; }
    const n = (engine.whiteToMove === game.userWhite) ? 2 : 1;
    if (engine.undoStack.length < n) return;
    for (let i = 0; i < n; i++) {
      engine.undoMove();
      game.sanMoves.pop();
      game.uciMoves.pop();
    }
    if (n === 2) game.userPlies = Math.max(0, game.userPlies - 1);
    board.clearArrows();
    board.clearHighlights();
    unpulseTakeback();
    board.bind(engine);
    board.setInteractive(game.userWhite ? 'w' : 'b');
    updateStatus();
    coachSay(Coach.pick('takeback', game.bot && game.bot.id));
    TG.tap();
  }

  // Поверхностный разбор партии (использует историю engine.undoStack)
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
          const ev = ChessAI.quickEval(e2, 2, 250);
          const sanBefore = e2.moveToSan(moves[i]);
          e2.makeMove(moves[i]);
          const evAfter = ChessAI.quickEval(e2, 2, 250);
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

  return { page, destroy, BOTS, aiConfig };
})();
