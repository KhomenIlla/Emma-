/* Импорт и разбор PGN без отправки партий на сервер. */
window.PGNPage = (function () {
  'use strict';

  function parse(text) {
    const headers = {};
    text.replace(/^\s*\[([A-Za-z]+)\s+"([^"]*)"\]\s*$/gm, (_, k, v) => { headers[k] = v; return ''; });
    const fen = headers.FEN || Engine.START_FEN;
    const clean = text.replace(/^\s*\[[^\]]+\]\s*$/gm, '').replace(/\{[^}]*\}/g, '').replace(/;[^\n]*/g, '').replace(/\([^)]*\)/g, '').replace(/\$\d+/g, '');
    const tokens = clean.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/).filter(x => x && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x));
    const e = new Engine(fen), moves = [], san = [];
    for (const token of tokens) {
      // Внутренний движок помечает чёрные фигуры строчной буквой, а PGN всегда использует заглавную.
      const internalSan = e.whiteToMove ? token : token.replace(/^([NBRQK])/, ch => ch.toLowerCase());
      const m = e.sanToMove(internalSan);
      if (!m) throw new Error(`Не удалось прочитать ход «${token}». Нужен стандартный PGN без вариантов.`);
      san.push(e.moveToSan(m)); e.makeMove(m); moves.push(m);
    }
    if (!moves.length) throw new Error('В PGN не найдено ходов.');
    return { fen, moves, san, headers, final: e };
  }

  function analyze(data, userWhite) {
    const replay = new Engine(data.fen), issues = [];
    data.moves.forEach((m, i) => {
      const yours = (i % 2 === 0) === userWhite;
      if (!yours) { replay.makeMove(m); return; }
      const before = replay.fen(), beforeEval = ChessAI.quickEval(replay, 2, 220), san = replay.moveToSan(m);
      // Отдельно отмечаем простые тактические возможности. Это не "движковая истина",
      // а понятный локальный сигнал: не пропущен ли шах или ценное взятие.
      const candidates = replay.legalMoves().map(move => ({ move, san: replay.moveToSan(move) }));
      const playedCheck = /[+#]$/.test(san), playedCapture = /x/.test(san);
      const check = candidates.find(x => /[+#]$/.test(x.san));
      const captures = candidates
        .filter(x => x.move.captured)
        .map(x => ({ ...x, value: [0, 1, 3, 3, 5, 9, 0][Engine.TYPE_OF[x.move.captured]] || 0 }))
        .sort((a, b) => b.value - a.value);
      replay.makeMove(m);
      const afterEval = ChessAI.quickEval(replay, 2, 220);
      const loss = (beforeEval - afterEval) * (userWhite ? 1 : -1);
      if (loss >= 300) issues.push({ no: Math.floor(i / 2) + 1, san, loss, fen: before, kind: loss > 700 ? 'зевок' : 'неточность' });
      if (!playedCheck && check) issues.push({ no: Math.floor(i / 2) + 1, san, fen: before, kind: 'упущенный шах', bestSan: check.san, priority: 500 });
      if (!playedCapture && captures[0] && captures[0].value >= 3) issues.push({ no: Math.floor(i / 2) + 1, san, fen: before, kind: 'упущенное взятие', bestSan: captures[0].san, priority: 350 + captures[0].value * 30 });
    });
    const unique = issues.filter((issue, index, arr) => !arr.slice(0, index).some(x => x.no === issue.no && x.kind === issue.kind));
    return unique.sort((a, b) => (b.loss || b.priority || 0) - (a.loss || a.priority || 0)).slice(0, 3);
  }

  function page(el) {
    el.innerHTML = `<div style="margin-bottom:10px"><a href="#/play">← Игра с ботом</a></div><h2 style="margin:4px 0 4px">📥 Разбор моей партии</h2><p class="muted" style="margin-top:0">Вставьте PGN из Lichess, Chess.com или любой шахматной программы. Партия остаётся на вашем устройстве.</p><div class="card"><textarea class="pgn-input" id="pgn-input" placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 ..."></textarea><label class="pgn-file" for="pgn-file">📄 Загрузить файл .pgn<input id="pgn-file" type="file" accept=".pgn,text/plain,application/x-chess-pgn"></label><div style="margin:12px 0 7px;font-weight:700">Я играл</div><div class="seg" id="pgn-color"><button class="sel" data-color="w">⚪ Белыми</button><button data-color="b">⚫ Чёрными</button></div><div class="btn-row"><button class="btn btn-green btn-block" id="pgn-analyze">🔍 Разобрать партию</button></div><div id="pgn-error"></div></div>`;
    let white = true;
    el.querySelector('#pgn-color').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; white = b.dataset.color === 'w'; el.querySelectorAll('#pgn-color button').forEach(x => x.classList.toggle('sel', x === b)); });
    el.querySelector('#pgn-file').addEventListener('change', event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) { el.querySelector('#pgn-error').innerHTML = '<div class="msg err">Файл слишком большой. Загрузите одну партию до 2 МБ.</div>'; return; }
      const reader = new FileReader();
      reader.onload = () => { el.querySelector('#pgn-input').value = String(reader.result || ''); el.querySelector('#pgn-error').innerHTML = '<div class="msg ok">Файл загружен. Выберите цвет и запустите разбор.</div>'; };
      reader.onerror = () => { el.querySelector('#pgn-error').innerHTML = '<div class="msg err">Не удалось прочитать файл.</div>'; };
      reader.readAsText(file);
    });
    el.querySelector('#pgn-analyze').addEventListener('click', () => {
      try { renderResult(el, parse(el.querySelector('#pgn-input').value), white); }
      catch (err) { el.querySelector('#pgn-error').innerHTML = `<div class="msg err">${err.message}</div>`; }
    });
  }

  function renderResult(el, data, userWhite) {
    const issues = analyze(data, userWhite), key = issues[0];
    const material = data.final.material(userWhite);
    const signal = key || material < -2 ? 'hanging' : 'opening';
    Store.recordLearningSignal(signal, key ? 2 : 1);
    let bestSan = '';
    if (key) { const e = new Engine(key.fen), uci = ChessAI.selectMove(e, 3), m = uci && e.uciToMove(uci); bestSan = key.bestSan || (m ? e.moveToSan(m) : ''); }
    el.innerHTML = `<div style="margin-bottom:10px"><a href="#/pgn">← Новая партия</a></div><h2 style="margin:4px 0 10px">🔍 Разбор готов</h2><div class="layout-2col"><div class="board-wrap" id="pgn-board"></div><div class="side-panel card"><div class="analysis-title">${issues.length ? 'Главный урок партии' : 'Хорошая партия!'}</div>${Coach.bubble('analysis')}<div class="analysis-summary"><span>Ходов<b>${data.moves.length}</b></span><span>Материал<b class="${material < 0 ? 'analysis-bad' : material > 0 ? 'analysis-good' : ''}">${material > 0 ? '+' : ''}${material}</b></span><span>Ошибок<b>${issues.length}</b></span></div>${key ? `<div class="msg err">На ходу ${key.no} (${key.san}) произошёл ${key.kind}. Лучший практический ход: <b>${bestSan}</b>.</div>` : '<div class="msg ok">Крупных тактических провалов не найдено. Сохраняйте эту внимательность!</div>'}<div class="analysis-next">🎯 Рекомендация добавлена в «Сегодня»: ${signal === 'hanging' ? 'защита фигур и висячие фигуры' : 'принципы дебюта'}.</div><div class="btn-row"><button class="btn btn-green" id="go-today">Открыть «Сегодня»</button></div></div></div>`;
    const preview = new BoardView(el.querySelector('#pgn-board'), {}), e = new Engine(key ? key.fen : data.final.fen());
    preview.setOrientation(userWhite ? 'w' : 'b'); preview.setInteractive(null); preview.bind(e);
    if (key && bestSan) { const uci = ChessAI.selectMove(e, 3); if (uci) { preview.addHighlight(Engine.nameSq(uci.slice(0,2)), 'hint'); preview.addHighlight(Engine.nameSq(uci.slice(2,4)), 'hint'); } }
    el.querySelector('#go-today').addEventListener('click', () => { location.hash = '#/today'; });
  }
  return { page };
})();
