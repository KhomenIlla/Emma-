/* Разбор партии: точность в % (формула Lichess по падению победных шансов),
   классификация ходов (отличный/хорошо/неточность/ошибка/зевок), цветная
   история с переходами, стрелки «сыграно» и «лучший ход», шаринг итога. */
window.ReviewPage = (function () {
  'use strict';
  let board = null, engine = null;
  let review = null;     // {startFen, uciMoves, sanMoves, userWhite, meta:{...}}
  let analysis = null;   // результат analyzeGame
  let sel = 0;           // выбранный полуход (0 = старт)

  // ---------- Классификация ----------
  const CATS = {
    great:   { label: 'Отличный',   color: '#26c2a3', mark: '!!' },
    good:    { label: 'Хорошо',     color: '#9fb0c3', mark: '!' },
    inacc:   { label: 'Неточность', color: '#e6b03c', mark: '!?' },
    mistake: { label: 'Ошибка',     color: '#e0714f', mark: '?!' },
    blunder: { label: 'Зевок',      color: '#e05252', mark: '??' },
  };
  function categoryOf(lossCp) {
    if (lossCp <= 25) return 'great';
    if (lossCp <= 60) return 'good';
    if (lossCp <= 150) return 'inacc';
    if (lossCp <= 350) return 'mistake';
    return 'blunder';
  }
  // победные шансы (Lichess)
  function winPercent(cp) {
    const c = Math.max(-1500, Math.min(1500, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
  }
  function moveAccuracy(wpBefore, wpAfter) {
    const drop = Math.abs(wpBefore - wpAfter);
    return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
  }

  // ---------- Анализ (чистая функция — тестируется в Node) ----------
  // Возвращает Promise<{ moves: [{ply, fenBefore, uci, san, loss, cat, acc, wpB, wpA}], accuracy }>
  async function analyzeGame(startFen, uciMoves, userWhite, onProgress) {
    const e = new Engine(startFen);
    const sign = userWhite ? 1 : -1;
    const moves = [];
    let accSum = 0, n = 0;
    for (let i = 0; i < uciMoves.length; i++) {
      const isUser = e.whiteToMove === userWhite;
      const fenBefore = e.fen();
      const m = e.uciToMove(uciMoves[i]);
      if (!m) break;
      const san = e.moveToSan(m);
      if (isUser) {
        const evB = Math.max(-1500, Math.min(1500, ChessAI.quickEval(e, 2, 180) * sign));
        e.makeMove(m);
        const evA = Math.max(-1500, Math.min(1500, ChessAI.quickEval(e, 2, 180) * sign));
        const loss = Math.max(0, evB - evA);
        const wpB = winPercent(evB), wpA = winPercent(evA);
        const acc = moveAccuracy(wpB, wpA);
        accSum += acc; n++;
        moves.push({ ply: i + 1, fenBefore, uci: uciMoves[i], san, loss, cat: categoryOf(loss), acc, wpB, wpA });
        if (onProgress && n % 4 === 0) { onProgress(i + 1, uciMoves.length); await new Promise(r => setTimeout(r, 0)); }
      } else {
        e.makeMove(m);
      }
    }
    const accuracy = n ? Math.round(accSum / n) : 100;
    return { moves, accuracy };
  }

  // ---------- Страница ----------
  function page(el) {
    review = window.__lastGame || null;
    if (!review) {
      el.innerHTML = `<h2 style="margin:4px 0 8px">🔍 Разбор партии</h2>
        <div class="card"><div class="muted">Сначала сыграйте партию с ботом или онлайн — после финиша появится кнопка разбора.</div>
        <div class="btn-row"><button class="btn" data-go="#/play">С ботом</button><button class="btn btn-green" data-go="#/online">Онлайн</button></div></div>`;
      el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { location.hash = b.dataset.go; TG.tap(); }));
      return;
    }
    el.innerHTML = `<h2 style="margin:4px 0 8px">🔍 Разбор партии</h2>
      <div class="card" id="rv-summary"><span class="spinner"></span> Анализ партии… <span class="muted" id="rv-progress"></span></div>
      <div class="layout-2col">
        <div>
          <div class="board-wrap" id="rv-board"></div>
          <div class="btn-row" style="justify-content:center">
            <button class="btn btn-sm" id="rv-first">⏮</button>
            <button class="btn btn-sm" id="rv-prev">⟵</button>
            <span class="badge" id="rv-ply" style="align-self:center"></span>
            <button class="btn btn-sm btn-green" id="rv-next">⟶</button>
            <button class="btn btn-sm" id="rv-last">⏭</button>
          </div>
        </div>
        <div class="side-panel card">
          <div id="rv-details"></div>
          <div class="movelist" id="rv-moves" style="display:none"></div>
          <div id="rv-coach" style="margin-top:8px"></div>
        </div>
      </div>`;
    board = new BoardView(el.querySelector('#rv-board'), {});
    board.setInteractive(null);
    board.bind(new Engine(review.startFen));
    el.querySelector('#rv-first').addEventListener('click', () => setPly(0));
    el.querySelector('#rv-prev').addEventListener('click', () => setPly(sel - 1));
    el.querySelector('#rv-next').addEventListener('click', () => setPly(sel + 1));
    el.querySelector('#rv-last').addEventListener('click', () => setPly(review.uciMoves.length));

    analyzeGame(review.startFen, review.uciMoves, review.userWhite, (i, n) => {
      const p = document.getElementById('rv-progress');
      if (p) p.textContent = `${i}/${n}`;
    }).then(res => {
      analysis = res;
      if (review.meta.historyIdx != null) Store.setHistoryAcc(review.meta.historyIdx, res.accuracy);
      if (window.Achievements) Achievements.evaluate({ event: 'accuracy', value: res.accuracy });
      renderSummary();
      renderMoves();
      setPly(0);
    });
  }

  function counts() {
    const c = { great: 0, good: 0, inacc: 0, mistake: 0, blunder: 0 };
    for (const m of analysis.moves) c[m.cat]++;
    return c;
  }

  function renderSummary() {
    const el = document.getElementById('rv-summary');
    if (!el) return;
    const c = counts();
    const acc = analysis.accuracy;
    const accColor = acc >= 90 ? 'var(--green)' : acc >= 75 ? 'var(--gold)' : acc >= 60 ? '#e6b03c' : 'var(--red)';
    el.innerHTML = `
      <div class="rv-acc" style="--acc:${acc/100}">
        <div class="rv-acc-num" style="color:${accColor}">${acc}<small>%</small></div>
        <div class="rv-acc-sub">ваша точность</div>
      </div>
      <div class="rv-counts">
        ${Object.entries(CATS).map(([k, v]) => `<span class="rv-chip" style="--c:${v.color}"><i>${v.mark}</i>${c[k]}</span>`).join('')}
      </div>
      <div class="muted" style="font-size:.78rem;margin-top:8px">${review.meta.title} · ${review.uciMoves.length} полуходов${review.meta.tc ? ' · ' + review.meta.tc : ''}</div>
      <div class="btn-row"><button class="btn btn-outline btn-sm" id="rv-share">↗ Поделиться результатом</button></div>`;
    el.querySelector('#rv-share').addEventListener('click', () => {
      const text = `♟ Разбор партии: точность ${acc}% (${c.blunder} зевков, ${c.mistake} ошибок) · ${review.meta.title}. Оцени меня в «Шахматном тренере»!`;
      TG.shareResult(text); TG.success();
    });
  }

  function renderMoves() {
    const ml = document.getElementById('rv-moves');
    if (!ml) return;
    // собираем SAN по всем полуходам
    const e = new Engine(review.startFen);
    let html = '';
    for (let i = 0; i < review.uciMoves.length; i++) {
      const m = e.uciToMove(review.uciMoves[i]);
      if (!m) break;
      const san = e.moveToSan(m);
      const mv = analysis.moves.find(x => x.ply === i + 1);
      if (i % 2 === 0) html += `<span class="mvnum">${i / 2 + 1}.</span>`;
      html += mv
        ? `<span class="mv rv-mv ${mv.cat}" data-ply="${i + 1}" style="--c:${CATS[mv.cat].color}">${san}</span> `
        : `<span class="mv" data-ply="${i + 1}">${san}</span> `;
      e.makeMove(m);
    }
    ml.innerHTML = html;
    ml.style.display = '';
    ml.querySelectorAll('[data-ply]').forEach(mv => mv.addEventListener('click', () => setPly(+mv.dataset.ply)));
  }

  function positionAt(ply) {
    const e = new Engine(review.startFen);
    for (let i = 0; i < ply; i++) {
      const m = e.uciToMove(review.uciMoves[i]);
      if (!m) break;
      e.makeMove(m);
    }
    return e;
  }

  function setPly(ply) {
    if (!review) return;
    ply = Math.max(0, Math.min(review.uciMoves.length, ply));
    sel = ply;
    engine = positionAt(ply);
    board.clearArrows();
    board.bind(engine);
    const badge = document.getElementById('rv-ply');
    if (badge) badge.textContent = ply === 0 ? 'старт' : `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'}`;
    document.querySelectorAll('#rv-moves .rv-mv').forEach(mv => mv.classList.toggle('cur', +mv.dataset.ply === ply));
    document.querySelectorAll('#rv-moves .mv').forEach(mv => mv.classList.toggle('cur', +mv.dataset.ply === ply));
    const ml = document.getElementById('rv-moves');
    if (ml) ml.scrollTop = ml.scrollHeight;
    renderDetails();
  }

  function renderDetails() {
    const el = document.getElementById('rv-details');
    if (!el || !analysis) return;
    const mv = analysis.moves.find(x => x.ply === sel);
    if (!mv) {
      el.innerHTML = `<div class="muted" style="font-size:.84rem">Ход соперника. Листайте ⟶ к своим ходам — они раскрашены.</div>`;
      document.getElementById('rv-coach').innerHTML = '';
      return;
    }
    const cat = CATS[mv.cat];
    // стрелка сыгранного хода: красная при ошибке
    const e = positionAt(sel - 1);
    const m = e.uciToMove(mv.uci);
    board.drawArrow(m.from, m.to, mv.cat === 'great' || mv.cat === 'good' ? 'gold' : 'red');
    let bestText = '';
    if (mv.cat !== 'great' && mv.cat !== 'good') {
      // подсказка лучшего хода — считаем в воркере по требованию
      bestText = '<div class="muted" style="font-size:.8rem">Лучший ход: <span class="spinner"></span></div>';
      ChessAI.selectMoveAsync(new Engine(mv.fenBefore), 3).then(best => {
        if (sel !== mv.ply) return;
        const box = document.getElementById('rv-best');
        if (!box || !best) { if (box) box.innerHTML = ''; return; }
        const be = new Engine(mv.fenBefore);
        const bm = be.uciToMove(best);
        box.innerHTML = `Лучший ход: <b style="color:var(--green)">${be.moveToSan(bm)}</b>`;
        board.drawArrow(bm.from, bm.to, 'gold');
      });
    }
    el.innerHTML = `
      <div class="rv-move-head" style="--c:${cat.color}"><b>${cat.mark} ${mv.san}</b><span>${cat.label}</span></div>
      <div class="muted" style="font-size:.78rem">Потеря: ${(mv.loss / 100).toFixed(1)} пешки · точность хода ${Math.round(mv.acc)}%</div>
      <div id="rv-best" style="font-size:.84rem;margin-top:6px">${bestText}</div>`;
    const coachId = review.meta.coachId || Coach.current().id;
    const phrase = mv.cat === 'great' || mv.cat === 'good' ? Coach.pick('excellent', coachId)
      : mv.cat === 'inacc' ? Coach.pick('inaccuracy', coachId)
      : Coach.pick('blunder', coachId);
    document.getElementById('rv-coach').innerHTML =
      `<div class="coach-bubble" style="--coach-color:${(Coach.all.find(c => c.id === coachId) || Coach.all[0]).color}">${Coach.avatarHtml(Coach.all.find(c => c.id === coachId) || Coach.all[0])}<div><b>${mv.san}</b><span>${phrase}</span></div></div>`;
  }

  function destroy() { board = null; engine = null; }
  return { page, destroy, analyzeGame };
})();
