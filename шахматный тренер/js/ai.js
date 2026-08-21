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
  const EVAL_CONFIG = { structure: true }; // A/B-флаг структурной оценки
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
    6: { name: 'Эксперт', elo: '~2200', depth: 5, timeMs: 5000, noise: 0 },
    7: { name: 'Кандидат в мастера', elo: '~2350', depth: 6, timeMs: 9000, noise: 0 },
  };

  class AI {
    constructor(engine) {
      this.e = engine;
      this.e.trackKeys = false;
      this.nodes = 0;
      this.deadline = 0;
      this.aborted = false;
      this.killers = [];   // ply -> тихие ходы, поднявшие альфу
      this.history = {};   // from*64+to -> вес
      this.useStructure = EVAL_CONFIG.structure !== false;
    }

    evaluate() {
      const b = this.e.board;
      let score = 0, phaseMaterial = 0;
      const pawnFileW = [0,0,0,0,0,0,0,0], pawnFileB = [0,0,0,0,0,0,0,0];
      const pawnRankW = [-8,-8,-8,-8,-8,-8,-8,-8], pawnRankB = [-8,-8,-8,-8,-8,-8,-8,-8]; // самый продвинутый
      let kingW = 60, kingB = 60, bishopsW = 0, bishopsB = 0;
      // Проход 1: материал/фаза + структура пешек + позиции королей
      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p) continue;
        const t = T[p], f = s & 7, r = s >> 3;
        if (t >= 2 && t <= 5) phaseMaterial += VAL[t];
        if (t === 1) {
          if (p <= 6) { pawnFileW[f]++; if (r > pawnRankW[f]) pawnRankW[f] = r; }
          else { pawnFileB[f]++; if (pawnRankB[f] < 0 || r < pawnRankB[f]) pawnRankB[f] = r; }
        } else if (t === 6) { if (p <= 6) kingW = s; else kingB = s; }
        else if (t === 3) { if (p <= 6) bishopsW++; else bishopsB++; }
      }
      const endgame = phaseMaterial < 2600;
      // Проход 2: PST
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
      if (this.useStructure) {
        const struct = this.structureScore(pawnFileW, pawnFileB, pawnRankW, pawnRankB, kingW, kingB, bishopsW, bishopsB, endgame);
        score += struct;
      }
      return this.e.whiteToMove ? score : -score;
    }

    // Структурная часть (со стороны белых, в сантипешках)
    structureScore(pfW, pfB, prW, prB, kW, kB, bw, bb, endgame) {
      let sc = 0;
      for (let f = 0; f < 8; f++) {
        // сдвоенные
        if (pfW[f] > 1) sc -= (pfW[f] - 1) * 12;
        if (pfB[f] > 1) sc += (pfB[f] - 1) * 12;
        // изолированные (нет пешек на соседних файлах)
        const wIso = pfW[f] && !(f > 0 && pfW[f-1]) && !(f < 7 && pfW[f+1]);
        const bIso = pfB[f] && !(f > 0 && pfB[f-1]) && !(f < 7 && pfB[f+1]);
        if (wIso) sc -= 14 * Math.min(2, pfW[f]);
        if (bIso) sc += 14 * Math.min(2, pfB[f]);
        // проходные (нет вражеских пешек на своём и соседних файлах впереди)
        if (pfW[f] && prW[f] >= 0 && !passedBlocked(false, f, prW[f])) {
          const rank = prW[f]; sc += 18 + rank * rank * 2;
        }
        if (pfB[f] && prB[f] >= 0 && prB[f] <= 7 && !passedBlocked(true, f, prB[f])) {
          const rank = 7 - prB[f]; sc -= 18 + rank * rank * 2;
        }
        function passedBlocked(black, file, rank) {
          for (let ff = Math.max(0, file - 1); ff <= Math.min(7, file + 1); ff++) {
            if (black) { if (pfW[ff]) { const r = prW[ff]; if (r >= 0 && r < rank) return true; } }
            else { if (pfB[ff]) { const r = prB[ff]; if (r >= 0 && r > rank) return true; } }
          }
          return false;
        }
      }
      // пара слонов
      if (bw >= 2) sc += 30;
      if (bb >= 2) sc -= 30;
      // щит короля (дебют/миттельшпиль)
      if (!endgame) {
        for (let k of [ [kW, +1], [kB, -1] ]) {
          const s = k[0], sign = k[1];
          if (s > 63) continue;
          const f = s & 7;
          let shield = 0;
          for (let ff = Math.max(0, f - 1); ff <= Math.min(7, f + 1); ff++) {
            if (sign > 0 ? pfW[ff] : pfB[ff]) shield++;
          }
          sc += sign * (shield === 3 ? 18 : shield === 2 ? 4 : shield <= 1 ? -16 : -6);
        }
      }
      return sc;
    }

    orderMoves(moves, best, ply) {
      const k = ply != null ? (this.killers[ply] || []) : [];
      for (const m of moves) {
        let sc = 0;
        if (best && m === best) sc = 1e9;
        else if (m.captured) sc = 100000 + VAL[T[m.captured]] * 10 - VAL[T[m.piece]];
        else if (m.promo) sc = 90000 + VAL[T[m.promo]];
        else if (ply != null && k[0] && m.from === k[0].from && m.to === k[0].to) sc = 80000;
        else if (ply != null && k[1] && m.from === k[1].from && m.to === k[1].to) sc = 79000;
        else if (ply != null) sc = this.history[m.from * 64 + m.to] || 0;
        m._score = sc;
      }
      moves.sort((a, b2) => b2._score - a._score);
      return moves;
    }

    // есть ли тяжёлый материал (null-move нельзя в цугцванге из одних пешек)
    hasBigMaterial() {
      const b = this.e.board;
      const want = this.e.whiteToMove ? 7 : 1; // коды чужих пешек не нужны — ищем СВОИ фигуры ≥ коня
      const own = this.e.whiteToMove ? [2, 3, 4, 5] : [8, 9, 10, 11];
      let found = 0;
      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq];
        if (p && own.indexOf(p) >= 0) { found++; if (found >= 2) return true; }
      }
      return false;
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

    negamax(depth, alpha, beta, ply, isNullParent) {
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
      // Null-move pruning: «соперник ходит дважды» — если и тогда мы впереди, ветка лишняя
      if (depth >= 3 && !inCheck && !isNullParent && this.hasBigMaterial()) {
        const R = 2 + (depth >= 6 ? 1 : 0);
        e.makeNullMove();
        const ns = -this.negamax(depth - 1 - R, -beta, -beta + 1, ply + 1, true);
        e.undoMove();
        if (this.aborted) return alpha;
        if (ns >= beta) { remember(key, { depth, score: beta, flag: 'lower' }); return beta; }
      }
      const moves = e.generateMoves();
      let anyLegal = false;
      this.orderMoves(moves, this._pv ? this._pv[ply] : null, ply);
      for (const m of moves) {
        if (!e.makeMove(m)) continue;
        anyLegal = true;
        let score;
        if (depth <= 1) score = -this.quiescence(-beta, -alpha, ply + 1);
        else score = -this.negamax(depth - 1, -beta, -alpha, ply + 1);
        e.undoMove();
        if (this.aborted) return alpha;
        if (score >= beta) {
          if (!m.captured && !m.promo) {
            const k = this.killers[ply] || (this.killers[ply] = []);
            if (!k.length || k[0].from !== m.from || k[0].to !== m.to) { k[1] = k[0]; k[0] = m; }
            this.history[m.from * 64 + m.to] = (this.history[m.from * 64 + m.to] || 0) + depth * depth;
          }
          remember(key, { depth, score, flag: 'lower' });
          return beta;
        }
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

  // Точка входа: выбрать ход для позиции, возвращает UCI-строку.
  // noiseExtra — добавка к шуму уровня: так боты получают точный заданный Эло.
  function selectMove(engine, levelId, noiseExtra) {
    const base = LEVELS[levelId] || LEVELS[3];
    const level = (noiseExtra === undefined || noiseExtra === null)
      ? base
      : Object.assign({}, base, { noise: base.noise + noiseExtra });
    const fen = engine.fen();
    const clone = new Engine(fen);
    const ai = new AI(clone);
    const move = ai.search(level);
    if (!move) return null;
    return clone.moveToUci(move);
  }

  let worker = null, requestId = 0;
  const pending = new Map();
  function selectMoveAsync(engine, levelId, noiseExtra) {
    // Fallback оставляет приложение рабочим в старых WebView без Worker.
    if (typeof Worker === 'undefined') return Promise.resolve(selectMove(engine, levelId, noiseExtra));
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
        worker.postMessage({ id, fen: engine.fen(), level: levelId, noise: noiseExtra });
      });
    } catch (e) { return Promise.resolve(selectMove(engine, levelId, noiseExtra)); }
  }

  // Оценка позиции без блокировки UI: тот же воркер
  function evalAsync(fenOrEngine, depth = 2, timeMs = 400) {
    const fen = typeof fenOrEngine === 'string' ? fenOrEngine : fenOrEngine.fen();
    if (typeof Worker === 'undefined') return Promise.resolve(quickEval(new Engine(fen), depth, timeMs));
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
        worker.postMessage({ id, fen, eval: { depth, timeMs } });
      });
    } catch (e) { return Promise.resolve(quickEval(new Engine(fen), depth, timeMs)); }
  }

  // Быстрая оценка позиции (в пешках, со стороны белых)
  function quickEval(engine, depth = 2, timeMs = 350) {
    const clone = new Engine(engine.fen());
    const ai = new AI(clone);
    ai.deadline = Date.now() + timeMs;
    ai.nodes = 0; ai.aborted = false;
    // Статическая материальная оценка как безопасный минимум:
    // если поиск прервётся по времени, значение останется осмысленным, а не 0.
    let score = ai.evaluate();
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

  const API = { selectMove, selectMoveAsync, evalAsync, quickEval, LEVELS, AI, evalConfig: EVAL_CONFIG, transpositionSize: () => TRANSPOSITIONS.size };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else global.ChessAI = API;
})(typeof window !== 'undefined' ? window : globalThis);
