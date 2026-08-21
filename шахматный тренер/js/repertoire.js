/* Репертуар: линии доведены до миттельшпиля. План важнее заучивания ходов. */
window.RepertoirePage = (function () {
  'use strict';
  let board = null, engine = null, line = null, step = 0, timer = null;
  const LINES = [
    { id: 'italian-main', family: 'Итальянская партия', icon: '♗', title: 'Тихая итальянская (до атаки)', side: 'Белыми', userWhite: true, fen: Engine.START_FEN,
      plan: 'Рокировка, ладья e1, манёвр коня d2–f1–g3 к королю чёрных. Атака начинается, когда все фигуры на местах.',
      key: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O O-O 7.Re1 a6 8.Nbd2 Ba7 9.Nf1 Be6 10.Ng3 Qd7 11.Bb3',
      expect: ['e2e4','g1f3','f1c4','c2c3','d2d3','e1g1','f1e1','b1d2','d2f1','f1g3','c4b3'],
      reply: ['e7e5','b8c6','f8c5','g8f6','d7d6','e8g8','a7a6','c5a7','c8e6','d8d7'],
      tips: ['Занимаем центр и открываем слонов.', 'Развиваем коня с темпом — нападаем на e5.', 'Слон нацелен на слабое f7.', 'Готовим d4 и укрепляем пункт d4.', 'Тихий центр: сначала рокировка, атака потом.', 'Король в безопасности — можно строить атаку.', 'Ладья на линии e — центр всегда на прицеле.', 'Второй конь идёт кружным путём: d2–f1–g3.', 'С этой клетки конь прыгнет на g3.', 'Конь на g3 целится в f5 и h5 — давление на короля.', 'Слон сохраняет диагональ на h7 — обе стороны сильны.'] },
    { id: 'ruy-main', family: 'Испанская партия', icon: '♘', title: 'Закрытый вариант (Брейер)', side: 'Белыми', userWhite: true, fen: Engine.START_FEN,
      plan: 'Позиционная борьба: белые готовят d4 и наращивают давление, чёрные маневрируют конём b8–d7. Королевский фланг — территория белых.',
      key: '1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7 6.Re1 b5 7.Bb3 d6 8.c3 O-O 9.h3 Nb8 10.d4 Nbd7',
      expect: ['e2e4','g1f3','f1b5','b5a4','e1g1','f1e1','a4b3','c2c3','h2h3','d2d4'],
      reply: ['e7e5','b8c6','a7a6','g8f6','f8e7','b7b5','d7d6','e8g8','c6b8','b8d7'],
      tips: ['Захват центра и пространства.', 'Нападаем на e5 — чёрные обязаны защищаться.', 'Давим на коня c6 — главного защитника e5.', 'Отступая, слон сохраняет давление.', 'Король в безопасности, ладья займёт e1.', 'Ладья на e1 защищает e4 и давит по линии.', 'Диагональ b3–f7: слон смотрит на d5 и короля.', 'Готовим d4 — пешка пойдёт за конями.', 'Предотвращаем связку Bg4.', 'Открываем центр — начинается настоящая борьба.'] },
    { id: 'london-main', family: 'Лондонская система', icon: '♕', title: 'Главная схема', side: 'Белыми', userWhite: true, fen: Engine.START_FEN,
      plan: 'Крепкая пирамида d4+e3+c3, слон g3, конь f3. План — рокировка, Bd3, Qe2 и атака короля с f4 или Ne5.',
      key: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3 b6 9.O-O Bb7',
      expect: ['d2d4','c1f4','e2e3','g1f3','c2c3','b1d2','f4g3','f1d3','e1g1'],
      reply: ['d7d5','g8f6','e7e6','c7c5','b8c6','f8d6','e8g8','b7b6','c8b7'],
      tips: ['Захватываем центр.', 'Ключевой ход: слон развит до закрытия пешкой e3.', 'Укрепляем d4 и открываем дорогу слону e2.', 'Развитие и защита d4.', 'Пункт d4 становится неприступным.', 'Развитие последней фигуры — всё по плану.', 'Слон уходит из-под удара и остаётся в игре.', 'Второй слон — на атакующую диагональ b1–h7.', 'Король в безопасности. План: Qe2, Ne5, f4.'] },
    { id: 'london-kid', family: 'Лондонская система', icon: '♕', title: 'Против g6 (модерн)', side: 'Белыми · вариант', userWhite: true, fen: Engine.START_FEN,
      plan: 'Против фианкетто — надёжный центр e3+d4, рокировка, давление по диагонали, план c3 и Re1 или f3–e4.',
      key: '1.d4 Nf6 2.Bf4 g6 3.Nc3 d5 4.e3 Bg7 5.Be2 O-O 6.Nf3 c5 7.O-O cxd4 8.exd4',
      expect: ['d2d4','c1f4','b1c3','e2e3','f1e2','g1f3','e1g1','e3d4'],
      reply: ['g8f6','g7g6','d7d5','f8g7','e8g8','c7c5','c5d4'],
      tips: ['Центр.', 'Слон выходит до пешки e3.', 'Развитие и контроль d5.', 'Крепкая пешечная структура.', 'Открываем путь к рокировке.', 'Развитие завершено.', 'Король спрятан.', 'Фиксируем центр — план: Re1 и давление по линии e.'] },
    { id: 'caro-main', family: 'Защита Каро-Канн', icon: '🛡️', title: 'Продвинутый вариант', side: 'Чёрными', userWhite: false, fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      plan: 'Слон выводится до e6, бьём по основанию цепи (c5), кони на c6/e7. План — осада d4 и подрыв f6.',
      key: '1…c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Nc6 7.c3 Nge7 8.Nbd2 cxd4 9.cxd4',
      expect: ['c7c6','d7d5','c8f5','e7e6','c6c5','b8c6','g8e7','c5d4'],
      reply: ['d2d4','e4e5','g1f3','f1e2','c1e3','c2c3','b1d2','c3d4'],
      tips: ['Готовим d5 — центр без ослаблений.', 'Начинаем борьбу за центр.', 'Слон выходит ДО хода e6 — иначе застрянет.', 'Поддерживаем d5 и готовим удар c5.', 'Бьём по основанию цепи — главное правило.', 'Давление на d4 и развитие.', 'Конь на e7 — дальше f5 или g6 по ситуации.', 'Вскрываем центр: план — осада d4 и подрыв f6.'] },
    { id: 'najdorf-main', family: 'Сицилианская защита', icon: '⚔️', title: 'Наджедорф', side: 'Чёрными', userWhite: false, fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      plan: 'Пешка a6 защищает b5 и контролирует c5. Структура e6+e5 берёт d5 под контроль, контригра — ходом b7–b5–b4 и слоном b7.',
      key: '1…c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 6.Be3 e5 7.Nb3 Be7 8.f3 O-O 9.Qd2 b5',
      expect: ['c7c5','d7d6','c5d4','g8f6','a7a6','e7e5','f8e7','e8g8','b7b5'],
      reply: ['g1f3','d2d4','f3d4','b1c3','c1e3','d4b3','f2f3','d1d2'],
      tips: ['Сицилианская: асимметрия — игра на победу.', 'Готовим Nf6 и держим e5 под контролем.', 'Меняемся — открываем линию c для фигур.', 'Атакуем e4 — заставляем белых защищаться.', 'Ход Наджедорфа: готовим b5 и контролируем c5.', 'Освобождаем поле для коня и берём d5 под контроль.', 'Развитие и подготовка рокировки.', 'Король в безопасности.', 'Контригра на ферзевом фланге: план b4 и Bb7.'] },
    { id: 'french-advance', family: 'Французская защита', icon: '⚜️', title: 'Продвинутый вариант', side: 'Чёрными', userWhite: false, fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      plan: 'Против пешечной цепи e5–d4 бьём по основанию: c5 и Qb6. План — вскрыть центр и подорвать цепь ходом f6.',
      key: '1…e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.Be2 cxd4 7.cxd4 Be7',
      expect: ['e7e6','d7d5','c7c5','b8c6','d8b6','c5d4','f8e7'],
      reply: ['d2d4','e4e5','c2c3','g1f3','f1e2','c3d4'],
      tips: ['Открываем слона f8 и готовим d5.', 'Прочно оспариваем центр.', 'Атакуем основание цепи — классика против продвижения.', 'Давление на d4 и развитие.', 'Ферзь усиливает натиск на d4 и b2.', 'Меняемся — фиксируем структуру.', 'Завершаем развитие, готовим рокировку и подрыв f6.'] },
    { id: 'qgd-tartakower', family: 'Ферзевый гамбит', icon: '♟', title: 'Система Тартаковера', side: 'Чёрными', userWhite: false, fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
      plan: 'Классическая схема: e6+Be7+O-O, ходы h6 и b6 готовят слона b7 и контригру по «большой диагонали» и на ферзевом фланге.',
      key: '1…d5 2.c4 e6 3.Nc3 Nf6 4.Bg5 Be7 5.e3 O-O 6.Nf3 h6 7.Bh4 b6',
      expect: ['d7d5','e7e6','g8f6','f8e7','e8g8','h7h6','b7b6'],
      reply: ['c2c4','b1c3','c1g5','e2e3','g1f3','g5h4'],
      tips: ['Прочный центр.', 'Освобождаем слона f8 и поддерживаем d5.', 'Развитие и контроль e4.', 'Снимаем связку и готовим рокировку.', 'Король в безопасности.', 'Спрашиваем у слона «куда?» — потом g5 отгонит его.', 'План Тартаковера: слон на b7 и контригра по диагонали.'] },
    { id: 'slav', family: 'Против 1.d4 · чёрными', icon: '🛡️', title: 'Славянская защита', side: 'Чёрными', userWhite: false, fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
      plan: 'Крепкая пешечная структура: c6 поддерживает d5, слон c8 выходит после размена на c4. Идеал для любителей твёрдой игры.',
      key: '1…d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5',
      expect: ['d7d5','c7c6','g8f6','d5c4','c8f5'],
      reply: ['c2c4','g1f3','b1c3','a2a4'],
      tips: ['Сразу занимаем центр.', 'Поддерживаем d5 пешкой c6 — структура тверда.', 'Развиваем коня.', 'Размен вскрывает слона c8.', 'Слон выходит ДО e6 — иначе застрянет.'] },
    { id: 'kid', family: 'Против 1.d4 · чёрными', icon: '🐉', title: 'Староиндийская защита', side: 'Чёрными', userWhite: false, fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1',
      plan: 'Фианкетто слона g7, рокировка, удар e5 по центру. После d4-d5 конь уходит на e7 и начинается буря на королевском фланге ходом f5.',
      key: '1…Nf6 2.c4 g6 3.Nc3 Bg7 4.e4 d6 5.Nf3 O-O 6.Be2 e5 7.O-O Nc6 8.d5 Ne7',
      expect: ['g8f6','g7g6','f8g7','d7d6','e8g8','e7e5','b8c6','c6e7'],
      reply: ['c2c4','b1c3','e2e4','g1f3','f1e2','e1g1','d4d5'],
      tips: ['Гибкое начало — конь контролирует e4.', 'Готовим фианкетто.', 'Слон g7 смотрит на большой диагональ.', 'Поддерживаем будущий e5.', 'Король в безопасности.', 'Бьём по центру — теперь и f5 в планах.', 'Развитие с давлением на d4.', 'Конь уходит с c6, готовя f5 и Ng6.'] }
  ];

  function page(el) {
    stop(); line = null;
    el.innerHTML = `<div style="margin-bottom:10px"><a href="#/">← Главная</a></div><h2 style="margin:4px 0 5px">📖 Мой дебютный репертуар</h2><p class="muted" style="margin-top:0">${LINES.length} линий доведены до миттельшпиля: играйте ход за ходом и изучайте план, а не пароль из ходов.</p><div class="repertoire-grid"></div>`;
    const grid = el.querySelector('.repertoire-grid');
    let lastFamily = '';
    LINES.forEach(l => {
      const family = l.family || l.title.split(':')[0];
      if (family !== lastFamily) { const head = document.createElement('div'); head.className = 'repertoire-family'; head.textContent = family; grid.appendChild(head); lastFamily = family; }
      const c = document.createElement('button'); c.className = 'repertoire-card';
      c.innerHTML = `<span class="rep-icon">${l.icon}</span><span><b>${l.title}</b><small>${l.side}</small><em>${l.key}</em></span><span>›</span>`;
      c.addEventListener('click', () => open(el, l)); grid.appendChild(c);
    });
    renderPopular(el);
  }

  // Популярные дебюты (66 главных линий базы ECO) — просмотр ходов на доске
  let popular = null;
  function renderPopular(el) {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.marginTop = '12px';
    card.innerHTML = '<h3>⭐ Популярные дебюты</h3><div class="muted" style="font-size:.8rem;margin-bottom:6px">66 главных линий — нажмите, чтобы пролистать ходы на доске</div><div id="pop-list"><span class="spinner"></span> Загружаем…</div>';
    el.appendChild(card);
    const listEl = card.querySelector('#pop-list');
    const draw = (rows) => {
      listEl.innerHTML = rows.map((r, i) => `<div class="op-row" data-i="${i}"><span class="op-eco">${r[0]}</span><span class="op-name">${r[2]}<small>${r[1]}</small></span><span class="op-len">${r[3].split(' ').length} п/х</span></div>`).join('');
      listEl.querySelectorAll('[data-i]').forEach(row => row.addEventListener('click', () => {
        const r = rows[+row.dataset.i];
        OpeningsPage.view(r, '#/repertoire');
        TG.tap();
      }));
    };
    if (popular) { draw(popular); return; }
    fetch('js/data/popular-openings.json').then(r => r.json()).then(j => { popular = j; draw(j); }).catch(() => { listEl.innerHTML = 'Не удалось загрузить список.'; });
  }

  function open(el, selected) {
    stop(); line = selected; step = 0; engine = new Engine(line.fen);
    el.innerHTML = `<div style="margin-bottom:10px"><a href="#" id="rep-back">← Мой репертуар</a></div><div class="layout-2col"><div class="board-wrap" id="rep-board"></div><div class="side-panel card" id="rep-panel"></div></div>`;
    el.querySelector('#rep-back').addEventListener('click', e => { e.preventDefault(); page(el); });
    board = new BoardView(el.querySelector('#rep-board'), { onUserMove });
    board.setOrientation(line.userWhite ? 'w' : 'b'); board.setInteractive(line.userWhite ? 'w' : 'b'); board.bind(engine); render();
  }

  function render(message) {
    const panel = document.getElementById('rep-panel'); if (!panel) return;
    const tip = line.tips[Math.min(step, line.tips.length - 1)];
    panel.innerHTML = `<span class="badge badge-gold">${line.side}</span><h3 style="margin-top:9px">${line.icon} ${line.title}</h3><div class="muted" style="line-height:1.5;font-size:.88rem">${line.plan}</div><div class="rep-line">${line.key}</div><div class="rep-progress">${line.expect.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'active' : ''}"></i>`).join('')}</div><div class="rep-tip"><b>Идея этого шага</b><span>${tip}</span></div>${Coach.bubble('lesson')}<div id="rep-message">${message || `<div class="msg info">Шаг ${step + 1} из ${line.expect.length}: сыграйте ход, который поддерживает план.</div>`}</div><button class="btn btn-outline btn-sm" id="rep-reset">↺ Начать линию заново</button>`;
    panel.querySelector('#rep-reset').addEventListener('click', () => open(document.getElementById('page'), line));
  }

  function onUserMove(uci) {
    if (!line || uci !== line.expect[step]) { board.shake(); Sfx.error(); render('<div class="msg err">Не этот ход. Подумайте: какая фигура или пешка сейчас помогает вашему плану?</div>'); return; }
    const m = engine.uciToMove(uci); engine.makeMove(m); (m.captured ? Sfx.capture : Sfx.move).call(Sfx); step++; board.bind(engine);
    const reply = line.reply[step - 1];
    if (reply) { board.setInteractive(null); render(`<div class="msg ok">Верно: ${line.tips[step - 1]}</div><div class="msg info">Соперник отвечает…</div>`); timer = setTimeout(() => { const rm = engine.uciToMove(reply); if (rm) engine.makeMove(rm); board.bind(engine); board.setInteractive(line.userWhite ? 'w' : 'b'); render(); }, 650); }
    else if (step === line.expect.length) done(); else render();
  }

  function done() { board.setInteractive(null); Store.completeRepertoireLine(line.id); if (window.Achievements) Achievements.evaluate(); Sfx.success(); TG.success(); render(`<div class="msg ok">Линия освоена — вы дошли до миттельшпиля! Она вернётся на повторение по алгоритму SM‑2.</div>`); }
  function stop() { if (timer) clearTimeout(timer); timer = null; board = null; engine = null; }
  function destroy() { stop(); line = null; }
  return { page, destroy, LINES };
})();
