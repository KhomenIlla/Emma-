/*
 * ИИ-противник: негамакс с альфа-бета, форсированный поиск взятий,
 * оценочная функция с таблицами позиций фигур. Несколько уровней силы.
 */
(function (global) {
  'use strict';

  if (typeof Engine === 'undefined' && typeof require === 'function') {
    const engineModule = require('./engine.js');
    global.Engine = engineModule.Engine || global.Engine;
  }
  const T = Engine.TYPE_OF;
  const VAL = [0, 100, 320, 330, 500, 900, 20000];

  // Таблицы позиций (визуально, с 8-й горизонтали; для белых)
  const PST_P = [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0];
  const PST_N = [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50];
  const PST_B = [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20];
  const PST_R = [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0];
  const PST_Q = [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20];
  const PST_K_MID = [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20];
  const PST_K_END = [
    -50, -40, -30, -20, -20, -30, -40, -50,
    -30, -20, -10, 0, 0, -10, -20, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30,
    -50, -30, -30, -30, -30, -30, -30, -50];
  const PSTS = [null, PST_P, PST_N, PST_B, PST_R, PST_Q, null];

  // Индекс в визуальной таблице для белых на клетке s (a1=0)
  function pstIndexWhite(s) { return (7 - (s >> 3)) * 8 + (s & 7); }
  function pstIndexBlack(s) { return (s >> 3) * 8 + (s & 7); }

  const MATE = 100000;
  // Общая таблица транспозиций: сохраняет уже рассчитанные FEN между ходами бота.
  // Ограничение не даёт ей бесконтрольно расти на длинных сессиях.
  const TRANSPOSITIONS = new Map();
  const TT_LIMIT = 60000;
  function positionKey(engine) { return engine.fen().split(' ').slice(0, 4).join(' '); }
  function remember(key, value) {
    if (TRANSPOSITIONS.size >= TT_LIMIT) TRANSPOSITIONS.clear();
    TRANSPOSITIONS.set(key, value);
  }

  const LEVELS = {
    1: { name: 'Новичок', elo: '~700', depth: 1, timeMs: 50, noise: 400, random: true },
    2: { name: 'Любитель', elo: '~1100', depth: 1, timeMs: 100, noise: 120 },
    3: { name: 'Клубный игрок', elo: '~1500', depth: 2, timeMs: 600, noise: 40 },
    4: { name: 'Сильный любитель', elo: '~1800', depth: 3, timeMs: 1500, noise: 0 },
    5: { name: 'Мастер', elo: '~2100', depth: 4, timeMs: 3000, noise: 0 },
  };

  class AI {
    constructor(engine) {
      this.e = engine;
      this.e.trackKeys = false;
      this.nodes = 0;
      this.deadline = 0;
      this.aborted = false;
    }

    evaluate() {
      const b = this.e.board;
      let score = 0, phaseMaterial = 0;
      // Первый проход: материал для определения фазы
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p) continue;
        const t = T[p];
        if (t >= 2 && t <= 5) phaseMaterial += VAL[t];
      }
      const endgame = phaseMaterial < 2600; // меньше ~2 лёгких+2 тяжёлых
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p) continue;
        const t = T[p], white = p <= 6;
        const idx = white ? pstIndexWhite(s) : pstIndexBlack(s);
        let v = VAL[t];
        if (t === 6) v += (endgame ? PST_K_END : PST_K_MID)[idx];
        else v += PSTS[t][idx];
        score += white ? v : -v;
      }
      return this.e.whiteToMove ? score : -score;
    }

    orderMoves(moves, best) {
      for (const m of moves) {
        let sc = 0;
        if (best && m === best) sc = 1e9;
        else if (m.captured) sc = 100000 + VAL[T[m.captured]] * 10 - VAL[T[m.piece]];
        else if (m.promo) sc = 90000 + VAL[T[m.promo]];
        m._score = sc;
      }
      moves.sort((a, b2) => b2._score - a._score);
      return moves;
    }

    quiescence(alpha, beta, ply) {
      this.nodes++;
      if ((this.nodes & 1023) === 0 && Date.now() > this.deadline) { this.aborted = true; return alpha; }
      if (ply > 30) return this.evaluate();
      const e = this.e;

      // Под шахом: без stand-pat, ищем все спасения (и распознаём мат)
      if (e.inCheck()) {
        const evasions = this.orderMoves(e.generateMoves(), null);
        let anyLegal = false, best = -Infinity;
        for (const m of evasions) {
          if (!e.makeMove(m)) continue;
          anyLegal = true;
          const score = -this.quiescence(-beta, -alpha, ply + 1);
          e.undoMove();
          if (this.aborted) return alpha;
          if (score >= beta) return beta;
          if (score > best) best = score;
          if (score > alpha) alpha = score;
        }
        if (!anyLegal) return -MATE + ply;
        return best === -Infinity ? alpha : best;
      }

      const stand = this.evaluate();
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
      const moves = this.orderMoves(e.generateMoves(true), null);
      for (const m of moves) {
        // дельта-отсечение
        if (m.captured && stand + VAL[T[m.captured]] + 200 < alpha) continue;
        if (!e.makeMove(m)) continue;
        const score = -this.quiescence(-beta, -alpha, ply + 1);
        e.undoMove();
        if (this.aborted) return alpha;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }

    negamax(depth, alpha, beta, ply) {
      this.nodes++;
      if ((this.nodes & 1023) === 0 && Date.now() > this.deadline) { this.aborted = true; return alpha; }
      if (ply > 60) return this.evaluate(); // защита от бесконечных продлений шаха
      const e = this.e;
      if (e.halfmove >= 100) return 0;
      const inCheck = e.inCheck();
      if (inCheck) depth++; // продление шаха
      const key = positionKey(e), cached = TRANSPOSITIONS.get(key);
      if (cached && cached.depth >= depth) {
        if (cached.flag === 'exact') return cached.score;
        if (cached.flag === 'lower' && cached.score >= beta) return cached.score;
        if (cached.flag === 'upper' && cached.score <= alpha) return cached.score;
      }
      const startAlpha = alpha;
      const moves = e.generateMoves();
      let anyLegal = false;
      this.orderMoves(moves, this._pv ? this._pv[ply] : null);
      for (const m of moves) {
        if (!e.makeMove(m)) continue;
        anyLegal = true;
        let score;
        if (depth <= 1) score = -this.quiescence(-beta, -alpha, ply + 1);
        else score = -this.negamax(depth - 1, -beta, -alpha, ply + 1);
        e.undoMove();
        if (this.aborted) return alpha;
        if (score >= beta) { remember(key, { depth, score, flag: 'lower' }); return beta; }
        if (score > alpha) { alpha = score; if (!this._pv) this._pv = {}; this._pv[ply] = m; }
      }
      if (!anyLegal) return inCheck ? -MATE + ply : 0;
      remember(key, { depth, score: alpha, flag: alpha <= startAlpha ? 'upper' : 'exact' });
      return alpha;
    }

    search(level) {
      const e = this.e;
      const legal = e.legalMoves();
      if (!legal.length) return null;
      // Самый слабый уровень: почти всегда случайный ход
      if (level.random && Math.random() < 0.85) {
        return legal[Math.floor(Math.random() * legal.length)];
      }
      this._pv = {};
      this.nodes = 0;
      this.aborted = false;
      this.deadline = Date.now() + level.timeMs;

      let bestMove = legal[0], bestScore = -Infinity;
      // Итеративное углубление
      for (let d = 1; d <= level.depth; d++) {
        let iterBest = null, iterScore = -Infinity, alpha = -Infinity;
        const ordered = this.orderMoves(legal.slice(), d === 1 ? null : bestMove);
        for (const m of ordered) {
          if (!e.makeMove(m)) continue;
          // С шумом ищем точные оценки полным окном, иначе — с поднятием alpha
          let score;
          if (level.noise) {
            score = d === 1
              ? -this.quiescence(-Infinity, Infinity, 1)
              : -this.negamax(d - 1, -Infinity, Infinity, 1);
          } else {
            score = d === 1
              ? -this.quiescence(-Infinity, -alpha, 1)
              : -this.negamax(d - 1, -Infinity, -alpha, 1);
          }
          e.undoMove();
          if (this.aborted) break;
          if (level.noise) score += (Math.random() * 2 - 1) * level.noise;
          if (score > iterScore) { iterScore = score; iterBest = m; }
          if (score > alpha) alpha = score;
        }
        if (!this.aborted && iterBest) { bestMove = iterBest; bestScore = iterScore; }
        if (this.aborted || bestScore > MATE - 1000) break;
      }
      return bestMove;
    }
  }

  // Точка входа: выбрать ход для позиции, возвращает UCI-строку
  function selectMove(engine, levelId) {
    const level = LEVELS[levelId] || LEVELS[3];
    const fen = engine.fen();
    const clone = new Engine(fen);
    const ai = new AI(clone);
    const move = ai.search(level);
    if (!move) return null;
    return clone.moveToUci(move);
  }

  let worker = null, requestId = 0;
  const pending = new Map();
  function selectMoveAsync(engine, levelId) {
    // Fallback оставляет приложение рабочим в старых WebView без Worker.
    if (typeof Worker === 'undefined') return Promise.resolve(selectMove(engine, levelId));
    try {
      if (!worker) {
        worker = new Worker('js/ai-worker.js');
        worker.onmessage = event => {
          const { id, uci, error } = event.data || {}, resolve = pending.get(id);
          if (!resolve) return;
          pending.delete(id);
          resolve(error ? null : uci);
        };
        worker.onerror = () => { pending.forEach(resolve => resolve(null)); pending.clear(); worker = null; };
      }
      return new Promise(resolve => {
        const id = ++requestId;
        pending.set(id, resolve);
        worker.postMessage({ id, fen: engine.fen(), level: levelId });
      });
    } catch (e) { return Promise.resolve(selectMove(engine, levelId)); }
  }

  // Быстрая оценка позиции (в пешках, со стороны белых)
  function quickEval(engine, depth = 2, timeMs = 350) {
    const clone = new Engine(engine.fen());
    const ai = new AI(clone);
    ai.deadline = Date.now() + timeMs;
    ai.nodes = 0; ai.aborted = false;
    let score = 0;
    const legal = clone.legalMoves();
    if (!legal.length) return clone.inCheck() ? -9999 : 0;
    for (let d = 1; d <= depth; d++) {
      let best = -Infinity;
      for (const m of ai.orderMoves(legal.slice(), null)) {
        if (!clone.makeMove(m)) continue;
        const s = -ai.negamax(d - 1, -Infinity, Infinity, 1);
        clone.undoMove();
        if (ai.aborted) break;
        if (s > best) best = s;
      }
      if (!ai.aborted && best !== -Infinity) score = best;
      if (ai.aborted) break;
    }
    return clone.whiteToMove ? score : -score;
  }

  const API = { selectMove, selectMoveAsync, quickEval, LEVELS, AI, transpositionSize: () => TRANSPOSITIONS.size };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else global.ChessAI = API;
})(typeof window !== 'undefined' ? window : globalThis);
