/* «Онлайн»: матчмейкинг с реальными ощущениями — поиск соперника, рейтинг,
   часы с контролем времени, человечные задержки ходов и короткий чат.
   Соперник — сильный бот близкого рейтинга. */
window.OnlinePage = (function () {
  'use strict';
  let board = null, engine = null;
  let game = null;   // {tc, opp, userWhite, over, sanMoves, uciMoves, clock, bot, level, noiseExtra, plies}
  let searchTimer = null, botTimer = null;

  const TIME_CONTROLS = [
    { id: '1+0', group: 'Пуля', base: 60, inc: 0 },
    { id: '2+1', group: 'Пуля', base: 120, inc: 1 },
    { id: '3+0', group: 'Блиц', base: 180, inc: 0 },
    { id: '3+2', group: 'Блиц', base: 180, inc: 2 },
    { id: '5+0', group: 'Блиц', base: 300, inc: 0 },
    { id: '10+0', group: 'Рапид', base: 600, inc: 0 },
    { id: '15+10', group: 'Рапид', base: 900, inc: 10 },
  ];

  const NICKS = ['Rustam_2007', 'KnightWatch', '_BlackBishop_', 'SashaBlitz', 'checkmate_kid', 'Vova_the_rook', 'EnPassantEnjoyer', 'MilanaQ', 'Dark_Knight88', 'PeshkaProd', 'TurboZhiraф', 'KnightRiderRU', 'AnnaKarpov', 'blitz_god_777', 'Тихий_Океан', 'MagnusFan2020', 'e4_or_die', 'RookAndRoll', 'SilentGM', 'AisultanKZ', 'Пешков', 'h4_gang', 'LenaEndspiel', 'Slonopotam', 'fast_hands_92', 'QueenSac_69', 'TimurTactics', 'Borshechok', 'CastlingKing', 'MurzikGM', 'OstapBender', 'Fianchetto_Fan', 'Vadim_v_lese', 'QuickDraw', 'Zugzwang_ru', 'ProstoyKolya', 'FerieFalcon', 'KingHunter55'];
  const FLAGS = ['🇷🇺', '🇷🇺', '🇷🇺', '🇰🇿', '🇧🇾', '🇦🇲', '🇺🇿', '🇰🇬', '🇩🇪', '🇹🇷', '🇧🇷', '🇮🇳', '🇵🇱', '🇺🇦'];
  const CHAT = {
    start: ['привет', 'hi', 'gl hf', 'удачи', 'привет :)'],
    oops: ['ой', 'ой...', 'ups', 'как так', 'нечестно', 'ааа'],
    lost: ['gg', 'wp', 'хорошо сыграно', 'ты силён', 'gg wp'],
    won: ['gg', 'phew', 'лёгкая', 'изи катка'],
    resign: ['сдаюсь, gg', 'всё, не спасусь', 'мат не избежать, gg'],
  };

  function randomOf(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function makeOpponent() {
    const gr = Store.get().gameRating;
    const rating = Math.max(600, Math.min(2400, Math.round((gr + (Math.random() * 320 - 160)) / 10) * 10));
    return {
      name: randomOf(NICKS), flag: randomOf(FLAGS), rating,
      hue: Math.floor(Math.random() * 360), // цвет аватара
      // скрытый «характер» — берём случайного тренера-бота: его дебютная книга и темп
      bot: randomOf(PlayPage.BOTS),
    };
  }

  // ---------- Лобби ----------
  function page(el) {
    abort();
    const o = Store.get().online || { wins: 0, losses: 0, draws: 0 };
    const gr = Store.get().gameRating;
    el.innerHTML = `
      <h2 style="margin:4px 0 5px">⚡ Онлайн</h2>
      <div class="card" style="margin-bottom:12px">
        <div class="online-me">
          <span class="online-avatar" style="--h:210">${TG.userName() ? TG.userName()[0].toUpperCase() : 'Я'}</span>
          <div><b>Вы</b><div class="muted" style="font-size:.78rem">рейтинг ${gr} · ${o.wins}П / ${o.losses}Н / ${o.draws}Н</div></div>
        </div>
      </div>
      ${['Пуля', 'Блиц', 'Рапид'].map(g => `
        <div class="card">
          <h3>${g === 'Пуля' ? '🔥' : g === 'Блиц' ? '⚡' : '🕐'} ${g}</h3>
          <div class="tc-grid">
            ${TIME_CONTROLS.filter(t => t.group === g).map(t => `
              <button class="tc-card" data-tc="${t.id}">
                <b>${t.id.replace('+', ' + ')}</b>
                <small>${t.base >= 600 ? 'минут' : t.base + ' сек'}${t.inc ? ' + ' + t.inc + 'с/ход' : ''}</small>
              </button>`).join('')}
          </div>
        </div>`).join('')}
      <div class="muted" style="font-size:.75rem;margin-top:10px;padding:0 4px">
        Игра с реальными ощущениями: поиск соперника, часы, чат. Рейтинг меняется по Эло — только от партий.
      </div>`;
    el.querySelectorAll('[data-tc]').forEach(btn => btn.addEventListener('click', () => {
      TG.tap();
      startSearch(el, TIME_CONTROLS.find(t => t.id === btn.dataset.tc));
    }));
  }

  // ---------- Поиск ----------
  function startSearch(el, tc) {
    const started = Date.now();
    el.innerHTML = `
      <div class="search-wrap">
        <div class="radar"><span></span><span></span><span></span><i>♟</i></div>
        <h3>Поиск соперника…</h3>
        <div class="muted" id="search-info">${tc.group} ${tc.id} · ваш рейтинг ±200</div>
        <div class="search-timer" id="search-timer">0:00</div>
        <button class="btn btn-outline" id="search-cancel">Отмена</button>
      </div>`;
    const timerEl = el.querySelector('#search-timer');
    const tick = setInterval(() => {
      const s = Math.floor((Date.now() - started) / 1000);
      if (timerEl) timerEl.textContent = Math.floor(s / 60) + ':0' + (s % 60);
    }, 500);
    searchTimer = setTimeout(() => {
      clearInterval(tick);
      opponentFound(el, tc, makeOpponent());
    }, 2200 + Math.random() * 3000);
    el.querySelector('#search-cancel').addEventListener('click', () => {
      clearInterval(tick); clearTimeout(searchTimer); searchTimer = null;
      page(el); TG.tap();
    });
  }

  function opponentFound(el, tc, opp) {
    el.innerHTML = `
      <div class="search-wrap">
        <div class="found-title">Соперник найден!</div>
        <div class="opponent-found" style="--h:${opp.hue}">
          <span class="online-avatar big">${opp.name[0].toUpperCase()}</span>
          <b>${opp.flag} ${opp.name}</b>
          <small>рейтинг ${opp.rating}</small>
        </div>
        <div class="muted" style="font-size:.8rem;margin-top:10px">${tc.group} ${tc.id} · цвет определяется случайно</div>
      </div>`;
    Sfx.ding();
    searchTimer = setTimeout(() => startGame(el, tc, opp), 1500);
  }

  // ---------- Партия ----------
  function startGame(el, tc, opp) {
    engine = new Engine();
    const userWhite = Math.random() < 0.5;
    const cfg = PlayPage.aiConfig(opp.rating);
    game = {
      tc, opp, userWhite, over: false, thinking: false,
      sanMoves: [], uciMoves: [], plies: 0, userPlies: 0,
      level: cfg.level, noiseExtra: cfg.noiseExtra,
      bot: opp.bot, startFen: engine.fen(), chatShown: 0,
    };
    game.clock = new Clock(tc.base, tc.inc, (side) => onFlag(side), () => renderClocks(), () => Sfx.tenSeconds());
    Sfx.gameStart();

    const meFirst = userWhite;
    el.innerHTML = `
      <div class="online-game">
        <div class="player-row" id="opp-row">
          <span class="online-avatar" style="--h:${opp.hue}">${opp.name[0].toUpperCase()}</span>
          <div class="pr-name"><b>${opp.flag} ${opp.name}</b><small>${opp.rating}</small></div>
          <div class="clock" id="clock-opp"></div>
        </div>
        <div class="board-wrap" id="online-board"></div>
        <div class="player-row me" id="me-row">
          <span class="online-avatar" style="--h:210">${TG.userName() ? TG.userName()[0].toUpperCase() : 'Я'}</span>
          <div class="pr-name"><b>Вы</b><small>${Store.get().gameRating}</small></div>
          <div class="clock" id="clock-me"></div>
        </div>
        <div id="online-chat" class="online-chat"></div>
        <div class="btn-row" style="justify-content:center">
          <span class="badge" id="online-status"></span>
          <button class="btn btn-sm btn-outline" id="btn-flip">⇅</button>
          <button class="btn btn-sm btn-red" id="btn-resign">🏳 Сдаться</button>
        </div>
      </div>`;

    board = new BoardView(el.querySelector('#online-board'), { onUserMove });
    board.setOrientation(userWhite ? 'w' : 'b');
    board.setInteractive(userWhite ? 'w' : 'b');
    board.bind(engine);
    el.querySelector('#btn-flip').addEventListener('click', () => { board.flip(); TG.tap(); });
    el.querySelector('#btn-resign').addEventListener('click', () => { if (game && !game.over) finish('resign'); });

    renderClocks();
    setStatus(meFirst ? 'Ваш ход' : 'Соперник думает…');
    game.clock.start(meFirst ? (userWhite ? 'w' : 'b') : (userWhite ? 'b' : 'w'));
    // приветствие в чат — иногда
    if (Math.random() < 0.55) setTimeout(() => opponentChat(randomOf(CHAT.start)), 1200 + Math.random() * 2500);
    if (!meFirst) scheduleBot();
  }

  function userSide() { return game.userWhite ? 'w' : 'b'; }
  function botSide() { return game.userWhite ? 'b' : 'w'; }

  function renderClocks() {
    const oppEl = document.getElementById('clock-opp');
    const meEl = document.getElementById('clock-me');
    if (!oppEl || !meEl || !game || !game.clock) return;
    oppEl.textContent = game.clock.fmt(botSide());
    meEl.textContent = game.clock.fmt(userSide());
    oppEl.classList.toggle('active', game.clock.active === botSide());
    meEl.classList.toggle('active', game.clock.active === userSide());
    oppEl.classList.toggle('low', game.clock.low(botSide()));
    meEl.classList.toggle('low', game.clock.low(userSide()));
  }

  function setStatus(text) {
    const el = document.getElementById('online-status');
    if (el) el.innerHTML = text;
  }

  function onUserMove(uci) {
    if (!game || game.over || game.thinking) return;
    if (engine.whiteToMove !== game.userWhite) return;
    const m = engine.uciToMove(uci);
    if (!m) return;
    const san = engine.moveToSan(m);
    engine.makeMove(m);
    game.sanMoves.push(san); game.uciMoves.push(uci); game.plies++; game.userPlies++;
    (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
    board.bind(engine);
    if (engine.inCheck()) Sfx.check();
    game.clock.onMove(userSide());
    if (checkEnd()) return;
    setStatus('<span class="spinner"></span> Соперник думает…');
    scheduleBot();
  }

  // Задержка «человеческая», но не сжигающая часы бота целиком
  function humanDelay() {
    const tc = game.tc;
    const base = tc.base <= 120 ? [500, 2600] : tc.base <= 300 ? [900, 7000] : [1500, 13000];
    let d = base[0] + Math.random() * (base[1] - base[0]);
    if (Math.random() < 0.08) d = 250;                 // «премув»
    else if (Math.random() < 0.1) d *= 1.8;            // задумался
    const botMs = game.clock.ms[botSide()];
    return Math.max(250, Math.min(d, botMs * 0.12));   // не сжечь свои часы
  }

  function bookMove() {
    const hist = game.uciMoves;
    for (const line of game.bot.book) {
      if (line.length <= hist.length) continue;
      let ok = true;
      for (let i = 0; i < hist.length; i++) if (line[i] !== hist[i]) { ok = false; break; }
      if (ok) return line[hist.length];
    }
    return null;
  }

  function scheduleBot() {
    game.thinking = true;
    const delay = humanDelay();
    botTimer = setTimeout(async () => {
      if (!game || game.over) return;
      const fenBefore = engine.fen();
      let uci = bookMove();
      if (uci && !engine.uciToMove(uci)) uci = null;
      if (!uci) uci = await ChessAI.selectMoveAsync(engine, game.level, game.noiseExtra);
      if (!game || game.over || engine.fen() !== fenBefore) return;
      game.thinking = false;
      if (!uci) { checkEnd(); return; }
      const m = engine.uciToMove(uci);
      const san = engine.moveToSan(m);
      engine.makeMove(m);
      game.sanMoves.push(san); game.uciMoves.push(uci); game.plies++;
      (m.captured ? Sfx.capture : Sfx.move).call(Sfx); TG.move(!!m.captured);
      board.bind(engine);
      if (engine.inCheck()) Sfx.check();
      game.clock.onMove(botSide());
      // соперник «зевнул»? — извиняется в чат
      if (game.plies > 10 && Math.random() < 0.3) {
        const sign = game.userWhite ? 1 : -1;
        const loss = (ChessAI.quickEval(engine, 1, 120) * sign) - (ChessAI.quickEval(new Engine(fenBefore), 1, 120) * sign);
        if (loss > 400) opponentChat(randomOf(CHAT.oops));
      }
      // капитуляция при безнадёжной позиции
      if (game.plies >= 30 && Math.random() < 0.22) {
        const sign = game.userWhite ? 1 : -1;
        if (ChessAI.quickEval(engine, 1, 150) * sign > 900) {
          opponentChat(randomOf(CHAT.resign));
          setTimeout(() => finish('win', true), 900);
          return;
        }
      }
      if (checkEnd()) return;
      setStatus('<b>Ваш ход</b>');
    }, delay);
  }

  function opponentChat(text) {
    const el = document.getElementById('online-chat');
    if (!el || !game || game.over) return;
    el.innerHTML = `<span>${game.opp.flag} <b>${game.opp.name}:</b> ${text}</span>`;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 3500);
  }

  function onFlag(side) {
    if (!game || game.over) return;
    // У соперника нечем матовать — ничья по правилам
    const winnerSide = side === 'w' ? 'b' : 'w';
    if (!canMate(winnerSide === 'w')) { finish('draw'); return; }
    finish(side === userSide() ? 'timeout-loss' : 'timeout-win');
  }

  function canMate(white) {
    // приближение: пешка/ладья/ферзь или 2+ лёгких — хватает для мата
    let minors = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = engine.board[sq];
      if (!p || (p <= 6) !== white) continue;
      const t = Engine.TYPE_OF[p];
      if (t === 1 || t === 4 || t === 5) return true;
      if (t === 2 || t === 3) minors++;
    }
    return minors >= 2;
  }

  function checkEnd() {
    const res = engine.result();
    if (res === null) return false;
    if (res === 'draw') finish('draw');
    else if (res === (game.userWhite ? 'w' : 'b')) finish('win');
    else finish('loss');
    return true;
  }

  function finish(outcome, byResignOfOpponent) {
    game.over = true;
    game.clock.stop();
    clearTimeout(botTimer); botTimer = null;
    board.setInteractive(null);
    const key = outcome === 'win' || outcome === 'timeout-win' ? 'w'
      : outcome === 'loss' || outcome === 'timeout-loss' || outcome === 'resign' ? 'l' : 'd';
    const delta = Store.recordOnlineGame(game.opp.rating, key);
    const gr = Store.get().gameRating;
    if (key === 'w') { Sfx.success(); TG.success(); opponentChat(randomOf(CHAT.lost)); if (window.Confetti) Confetti.burst(130); }
    else if (key === 'l') { Sfx.error(); TG.error(); if (!byResignOfOpponent && outcome !== 'timeout-loss') opponentChat(randomOf(CHAT.won)); }
    const title = key === 'w' ? (outcome === 'timeout-win' ? 'Время соперника вышло!' : byResignOfOpponent ? 'Соперник сдался!' : 'Победа!')
      : key === 'l' ? (outcome === 'timeout-loss' ? 'Время вышло' : outcome === 'resign' ? 'Вы сдались' : 'Поражение')
      : 'Ничья';
    const emoji = key === 'w' ? '🎉' : key === 'l' ? '😅' : '🤝';
    setStatus(`<b>${title}</b>`);
    App.updateTopbar();
    if (window.Achievements) Achievements.evaluate();

    window.__lastGame = {
      startFen: game.startFen, uciMoves: game.uciMoves.slice(), userWhite: game.userWhite,
      meta: { title: `${game.opp.flag} ${game.opp.name} (${game.opp.rating})`, tc: game.tc.id },
    };
    Store.pushGameHistory({
      ts: Date.now(), kind: 'online', opp: game.opp.flag + ' ' + game.opp.name + ' · ' + game.opp.rating,
      result: key, plies: game.sanMoves.length, tc: game.tc.id,
      startFen: game.startFen, uciMoves: game.uciMoves.slice(), userWhite: game.userWhite,
    });
    window.__lastGame.meta.historyIdx = Store.get().gameHistory.length - 1;
    if (window.Achievements) Achievements.evaluate({ event: 'online' });
    const root = document.getElementById('modal-root');
    const deltaHtml = delta >= 0 ? `<span class="rating-delta rating-up">+${delta}</span>` : `<span class="rating-delta rating-down">${delta}</span>`;
    root.innerHTML = `
      <div class="modal-back">
        <div class="modal">
          <div class="emoji">${emoji}</div>
          <h3>${title}</h3>
          <div style="display:flex;gap:10px;justify-content:center;margin:4px 0 10px">
            <div class="elo-badge"><small>Вы</small><b>${gr} ${deltaHtml}</b></div>
            <div class="elo-badge"><small>${game.opp.flag} ${game.opp.name}</small><b>${game.opp.rating}</b></div>
          </div>
          <div class="muted" style="font-size:.8rem;margin-bottom:12px">${game.sanMoves.length} полуходов · ${game.tc.id}</div>
          <div class="btn-row">
            <button class="btn btn-outline" id="m-review">🔍 Разбор</button>
          </div>
          <div class="btn-row">
            <button class="btn" id="m-lobby">В лобби</button>
            <button class="btn btn-green" id="m-rematch">Реванш</button>
          </div>
        </div>
      </div>`;
    root.querySelector('#m-review').addEventListener('click', () => { root.innerHTML = ''; location.hash = '#/review'; });
    root.querySelector('#m-lobby').addEventListener('click', () => { root.innerHTML = ''; page(document.getElementById('page')); });
    root.querySelector('#m-rematch').addEventListener('click', () => {
      root.innerHTML = '';
      startSearch(document.getElementById('page'), game.tc);
    });
  }

  function abort() {
    clearTimeout(searchTimer); searchTimer = null;
    clearTimeout(botTimer); botTimer = null;
    if (game && game.clock) game.clock.stop();
    game = null; board = null; engine = null;
  }

  function destroy() { abort(); }

  return { page, destroy };
})();
