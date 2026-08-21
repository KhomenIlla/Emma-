/*
 * Шахматный движок: правила, FEN, SAN, генерация ходов.
 * Работает и в браузере, и в Node.js.
 */
(function (global) {
  'use strict';

  // ---- Коды фигур ----
  const EMPTY = 0;
  const WP = 1, WN = 2, WB = 3, WR = 4, WQ = 5, WK = 6;
  const BP = 7, BN = 8, BB = 9, BR = 10, BQ = 11, BK = 12;

  const PIECE_CHARS = { 1: 'P', 2: 'N', 3: 'B', 4: 'R', 5: 'Q', 6: 'K', 7: 'p', 8: 'n', 9: 'b', 10: 'r', 11: 'q', 12: 'k' };
  const CHAR_PIECES = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6, p: 7, n: 8, b: 9, r: 10, q: 11, k: 12 };
  const TYPE_OF = [0, 1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5, 6]; // 1=пешка ... 6=король
  const MAKE_PIECE = [[], [0, 1, 2, 3, 4, 5, 6], [0, 7, 8, 9, 10, 11, 12]]; // [цвет][тип 1..6]

  // ---- Флаги ходов ----
  const F_NORMAL = 0, F_DOUBLE = 1, F_EP = 2, F_KCASTLE = 4, F_QCASTLE = 8;

  // ---- Клетки ----
  const FILE = new Array(64), RANK = new Array(64);
  for (let s = 0; s < 64; s++) { FILE[s] = s & 7; RANK[s] = s >> 3; }
  const sqName = (s) => 'abcdefgh'[FILE[s]] + (RANK[s] + 1);
  const nameSq = (n) => 'abcdefgh'.indexOf(n[0]) + (parseInt(n[1], 10) - 1) * 8;

  // ---- Предвычисленные таблицы ходов ----
  const KNIGHT_MOVES = [], KING_MOVES = [];
  // Лучи: 8 направлений, орто 0-3, диаг 4-7
  const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  const ORTHO_DIRS = [0, 1, 2, 3], DIAG_DIRS = [4, 5, 6, 7];
  const RAYS = []; // RAYS[sq][dir] = массив клеток от sq в направлении dir

  (function buildTables() {
    const jumps = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
    for (let s = 0; s < 64; s++) {
      const f = FILE[s], r = RANK[s];
      const kn = [], kg = [];
      for (const [df, dr] of jumps) {
        const nf = f + df, nr = r + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) kn.push(nr * 8 + nf);
      }
      for (const [df, dr] of DIRS) {
        const nf = f + df, nr = r + dr;
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) kg.push(nr * 8 + nf);
      }
      KNIGHT_MOVES[s] = kn; KING_MOVES[s] = kg;
      RAYS[s] = DIRS.map(([df, dr]) => {
        const ray = [];
        let nf = f + df, nr = r + dr;
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { ray.push(nr * 8 + nf); nf += df; nr += dr; }
        return ray;
      });
    }
  })();

  // Клетка s атакована белой пешкой, стоящей на PAWN_ATTACKERS_W[s] и т.д.
  const PAWN_ATTACKERS_W = [], PAWN_ATTACKERS_B = [];
  for (let s = 0; s < 64; s++) {
    const f = FILE[s], r = RANK[s], w = [], b = [];
    if (r - 1 >= 0) {
      if (f - 1 >= 0) w.push((r - 1) * 8 + f - 1);
      if (f + 1 < 8) w.push((r - 1) * 8 + f + 1);
    }
    if (r + 1 < 8) {
      if (f - 1 >= 0) b.push((r + 1) * 8 + f - 1);
      if (f + 1 < 8) b.push((r + 1) * 8 + f + 1);
    }
    PAWN_ATTACKERS_W[s] = w; PAWN_ATTACKERS_B[s] = b;
  }

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  class Engine {
    constructor(fen) {
      this.board = new Array(64).fill(EMPTY);
      this.whiteToMove = true;
      this.castling = 0; // биты: 1=K, 2=Q, 4=k, 8=q
      this.ep = -1;      // клетка взятия на проходе
      this.halfmove = 0;
      this.fullmove = 1;
      this.trackKeys = true; // отслеживать повторения позиций (отключается в поиске)
      this.undoStack = [];
      this.positionKeys = []; // ключи для правила троекратного повторения
      this.loadFen(fen || START_FEN);
    }

    clone() {
      const e = new Engine(this.fen());
      return e;
    }

    // ---------- FEN ----------
    loadFen(fen) {
      const parts = fen.trim().split(/\s+/);
      if (parts.length < 2) throw new Error('Некорректный FEN: ' + fen);
      this.board.fill(EMPTY);
      let sq = 56; // начинаем с 8-й горизонтали
      for (const ch of parts[0]) {
        if (ch === '/') { sq -= 16; continue; }
        if (ch >= '1' && ch <= '8') { sq += ch.charCodeAt(0) - 48; continue; }
        this.board[sq++] = CHAR_PIECES[ch] || 0;
      }
      this.whiteToMove = parts[1] !== 'b';
      this.castling = 0;
      const c = parts[2] || '-';
      if (c.includes('K')) this.castling |= 1;
      if (c.includes('Q')) this.castling |= 2;
      if (c.includes('k')) this.castling |= 4;
      if (c.includes('q')) this.castling |= 8;
      this.ep = parts[3] && parts[3] !== '-' ? nameSq(parts[3]) : -1;
      this.halfmove = parts[4] !== undefined ? parseInt(parts[4], 10) || 0 : 0;
      this.fullmove = parts[5] !== undefined ? parseInt(parts[5], 10) || 1 : 1;
      this.undoStack = [];
      this.positionKeys = [this.positionKey()];
    }

    fen() {
      let out = '';
      for (let r = 7; r >= 0; r--) {
        let empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { empty++; continue; }
          if (empty) { out += empty; empty = 0; }
          out += PIECE_CHARS[p];
        }
        if (empty) out += empty;
        if (r) out += '/';
      }
      let c = '';
      if (this.castling & 1) c += 'K';
      if (this.castling & 2) c += 'Q';
      if (this.castling & 4) c += 'k';
      if (this.castling & 8) c += 'q';
      return out + ' ' + (this.whiteToMove ? 'w' : 'b') + ' ' + (c || '-') + ' ' +
        (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.halfmove + ' ' + this.fullmove;
    }

    positionKey() {
      let c = '';
      if (this.castling & 1) c += 'K';
      if (this.castling & 2) c += 'Q';
      if (this.castling & 4) c += 'k';
      if (this.castling & 8) c += 'q';
      // расположение + ход + рокировки + прохода (без счётчиков)
      let out = '';
      for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) {
        const p = this.board[r * 8 + f];
        out += p ? PIECE_CHARS[p] : '.';
      }
      return out + (this.whiteToMove ? 'w' : 'b') + c + this.ep;
    }

    // ---------- Атаки ----------
    isAttacked(sq, byWhite) {
      const b = this.board;
      const pawns = byWhite ? PAWN_ATTACKERS_W[sq] : PAWN_ATTACKERS_B[sq];
      const pawn = byWhite ? WP : BP;
      for (let i = 0; i < pawns.length; i++) if (b[pawns[i]] === pawn) return true;
      const kn = byWhite ? WN : BN;
      const km = KNIGHT_MOVES[sq];
      for (let i = 0; i < km.length; i++) if (b[km[i]] === kn) return true;
      const kg = byWhite ? WK : BK;
      const gm = KING_MOVES[sq];
      for (let i = 0; i < gm.length; i++) if (b[gm[i]] === kg) return true;
      const rays = RAYS[sq];
      for (let d = 0; d < 4; d++) {
        const ray = rays[d];
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]];
          if (!p) continue;
          if (byWhite ? (p === WR || p === WQ) : (p === BR || p === BQ)) return true;
          break;
        }
      }
      for (let d = 4; d < 8; d++) {
        const ray = rays[d];
        for (let i = 0; i < ray.length; i++) {
          const p = b[ray[i]];
          if (!p) continue;
          if (byWhite ? (p === WB || p === WQ) : (p === BB || p === BQ)) return true;
          break;
        }
      }
      return false;
    }

    kingSquare(white) {
      const k = white ? WK : BK;
      for (let s = 0; s < 64; s++) if (this.board[s] === k) return s;
      return -1;
    }

    inCheck(white) {
      if (white === undefined) white = this.whiteToMove;
      const ks = this.kingSquare(white);
      return ks >= 0 && this.isAttacked(ks, !white);
    }

    // ---------- Генерация ходов (псевдолегальные) ----------
    generateMoves(onlyCaptures) {
      const moves = [];
      const b = this.board, white = this.whiteToMove;
      const own = white ? 1 : 2, them = white ? 2 : 1;

      const push = (from, to, piece, flags, promo) => {
        const captured = flags === F_EP ? (white ? BP : WP) : b[to];
        if (onlyCaptures && !captured && !promo) return;
        moves.push({ from, to, piece, captured, flags, promo: promo || 0 });
      };

      for (let s = 0; s < 64; s++) {
        const p = b[s];
        if (!p) continue;
        if ((p <= 6) !== white) continue;
        const t = TYPE_OF[p];

        if (t === 1) { // пешка
          const dir = white ? 8 : -8;
          const startRank = white ? 1 : 6, promoRank = white ? 6 : 1;
          const r = RANK[s];
          const one = s + dir;
          if (!b[one]) {
            if (r === promoRank) {
              for (const pr of [5, 2, 4, 3]) push(s, one, p, F_NORMAL, MAKE_PIECE[own][pr]);
            } else if (!onlyCaptures) {
              push(s, one, p, F_NORMAL);
              const two = s + dir * 2;
              if (r === startRank && !b[two]) push(s, two, p, F_DOUBLE);
            }
          }
          for (const att of (white ? PAWN_ATTACKERS_B[s] : PAWN_ATTACKERS_W[s])) {
            // пешка на s бьёт на att: пешка белая бьёт вверх, т.е. att из PAWN_ATTACKERS_W[att] содержит s
            const target = b[att];
            if (target && (target <= 6) !== white) {
              if (r === promoRank) {
                for (const pr of [5, 2, 4, 3]) push(s, att, p, F_NORMAL, MAKE_PIECE[own][pr]);
              } else push(s, att, p, F_NORMAL);
            } else if (att === this.ep && !target) {
              push(s, att, p, F_EP);
            }
          }
        } else if (t === 2 || t === 6) { // конь / король
          const table = t === 2 ? KNIGHT_MOVES[s] : KING_MOVES[s];
          for (const to of table) {
            const q = b[to];
            if (!q || (q <= 6) !== white) push(s, to, p, F_NORMAL);
          }
          if (t === 6 && !onlyCaptures) this.addCastlings(moves, s, push);
        } else { // скользящие
          const dirs = t === 4 ? ORTHO_DIRS : t === 3 ? DIAG_DIRS : [0, 1, 2, 3, 4, 5, 6, 7];
          const rays = RAYS[s];
          for (let di = 0; di < dirs.length; di++) {
            const ray = rays[dirs[di]];
            for (let i = 0; i < ray.length; i++) {
              const to = ray[i], q = b[to];
              if (!q) { push(s, to, p, F_NORMAL); continue; }
              if ((q <= 6) !== white) push(s, to, p, F_NORMAL);
              break;
            }
          }
        }
      }
      return moves;
    }

    addCastlings(moves, s, push) {
      const white = this.whiteToMove;
      const home = white ? 4 : 60;
      if (s !== home) return;
      const kBit = white ? 1 : 4, qBit = white ? 2 : 8;
      const enemy = !white;
      if (this.inCheck(white)) return;
      // Короткая: f1,g1 (5,6) / f8,g8 (61,62) пусты, не атакованы
      if ((this.castling & kBit) && !this.board[home + 1] && !this.board[home + 2]) {
        if (!this.isAttacked(home + 1, enemy) && !this.isAttacked(home + 2, enemy)) {
          push(s, home + 2, this.board[s], F_KCASTLE);
        }
      }
      // Длинная: d1,c1,b1 (3,2,1) пусты; d1,c1 не атакованы
      if ((this.castling & qBit) && !this.board[home - 1] && !this.board[home - 2] && !this.board[home - 3]) {
        if (!this.isAttacked(home - 1, enemy) && !this.isAttacked(home - 2, enemy)) {
          push(s, home - 2, this.board[s], F_QCASTLE);
        }
      }
    }

    // ---------- Совершение ходов ----------
    makeMove(m) {
      const u = {
        m, castling: this.castling, ep: this.ep,
        halfmove: this.halfmove, fullmove: this.fullmove, keyPushed: false,
      };
      this.undoStack.push(u);
      const b = this.board;
      const white = this.whiteToMove;

      b[m.to] = m.promo || m.piece;
      b[m.from] = EMPTY;

      if (m.flags === F_EP) {
        b[white ? m.to - 8 : m.to + 8] = EMPTY;
      } else if (m.flags === F_KCASTLE) {
        const home = white ? 4 : 60;
        b[home + 1] = b[home + 3]; b[home + 3] = EMPTY;
      } else if (m.flags === F_QCASTLE) {
        const home = white ? 4 : 60;
        b[home - 1] = b[home - 4]; b[home - 4] = EMPTY;
      }

      // Права рокировки
      let c = this.castling;
      if (m.from === 4 || m.to === 4) c &= ~3;
      if (m.from === 0 || m.to === 0) c &= ~2;
      if (m.from === 7 || m.to === 7) c &= ~1;
      if (m.from === 60 || m.to === 60) c &= ~12;
      if (m.from === 56 || m.to === 56) c &= ~8;
      if (m.from === 63 || m.to === 63) c &= ~4;
      this.castling = c;

      this.ep = m.flags === F_DOUBLE ? (white ? m.from + 8 : m.from - 8) : -1;
      this.halfmove = (TYPE_OF[m.piece] === 1 || m.captured) ? 0 : this.halfmove + 1;
      if (!white) this.fullmove++;
      this.whiteToMove = !white;

      // Легальность: свой король не под шахом
      if (this.inCheck(white)) { this.undoMove(); return false; }
      if (this.trackKeys) { this.positionKeys.push(this.positionKey()); u.keyPushed = true; }
      return true;
    }

    // Нулевой ход для отсечения в поиске (только внутри ИИ-клона, не для UI)
    makeNullMove() {
      this.undoStack.push({ m: null, castling: this.castling, ep: this.ep,
        halfmove: this.halfmove, fullmove: this.fullmove, keyPushed: false });
      this.whiteToMove = !this.whiteToMove;
      this.ep = -1;
      this.halfmove++;
    }

    undoMove() {
      const u = this.undoStack.pop();
      if (!u) return null;
      if (u.m === null) {
        this.castling = u.castling; this.ep = u.ep;
        this.halfmove = u.halfmove; this.fullmove = u.fullmove;
        this.whiteToMove = !this.whiteToMove;
        return u;
      }
      const m = u.m, b = this.board;
      this.castling = u.castling; this.ep = u.ep;
      this.halfmove = u.halfmove; this.fullmove = u.fullmove;
      this.whiteToMove = !this.whiteToMove;
      const white = this.whiteToMove;

      b[m.from] = m.piece;
      b[m.to] = EMPTY;
      if (m.flags === F_EP) {
        b[white ? m.to - 8 : m.to + 8] = m.captured;
      } else if (m.captured) {
        b[m.to] = m.captured;
      }
      if (m.flags === F_KCASTLE) {
        const home = white ? 4 : 60;
        b[home + 3] = b[home + 1]; b[home + 1] = EMPTY;
      } else if (m.flags === F_QCASTLE) {
        const home = white ? 4 : 60;
        b[home - 4] = b[home - 1]; b[home - 1] = EMPTY;
      }
      if (u.keyPushed) this.positionKeys.pop();
      return m;
    }

    legalMoves() {
      const out = [];
      for (const m of this.generateMoves()) if (this.makeMove(m)) { this.undoMove(); out.push(m); }
      return out;
    }

    // ---------- Состояние партии ----------
    isCheckmate() { return this.inCheck() && this.legalMoves().length === 0; }
    isStalemate() { return !this.inCheck() && this.legalMoves().length === 0; }

    insufficientMaterial() {
      let minorW = 0, minorB = 0, bishopsW = [], bishopsB = [], other = 0;
      for (let s = 0; s < 64; s++) {
        const p = this.board[s], t = TYPE_OF[p];
        if (!p || t === 6) continue;
        if (t === 2) { if (p <= 6) minorW++; else minorB++; }
        else if (t === 3) { if (p <= 6) { minorW++; bishopsW.push((FILE[s] + RANK[s]) & 1); } else { minorB++; bishopsB.push((FILE[s] + RANK[s]) & 1); } }
        else other++;
      }
      if (other) return false;
      if (minorW === 0 && minorB === 0) return true; // K vs K
      if (minorW + minorB === 1) return true; // K+минор vs K
      if (minorW === 1 && minorB === 1 && bishopsW.length === 1 && bishopsB.length === 1 &&
        bishopsW[0] === bishopsB[0]) return true; // слоны одного цвета
      return false;
    }

    isThreefold() {
      const key = this.positionKeys[this.positionKeys.length - 1];
      let count = 0;
      for (const k of this.positionKeys) if (k === key) count++;
      return count >= 3;
    }

    isDraw() {
      return this.halfmove >= 100 || this.insufficientMaterial() || this.isThreefold() || this.isStalemate();
    }

    // Результат: 'w' | 'b' | 'draw' | null
    result() {
      if (this.legalMoves().length === 0) {
        if (this.inCheck()) return this.whiteToMove ? 'b' : 'w';
        return 'draw';
      }
      if (this.halfmove >= 100 || this.insufficientMaterial() || this.isThreefold()) return 'draw';
      return null;
    }

    // ---------- Нотация ----------
    moveToUci(m) {
      return sqName(m.from) + sqName(m.to) + (m.promo ? PIECE_CHARS[m.promo].toLowerCase() : '');
    }

    uciToMove(uci) {
      const from = nameSq(uci.slice(0, 2)), to = nameSq(uci.slice(2, 4));
      const promo = uci.length > 4 ? CHAR_PIECES[uci[4].toUpperCase()] : 0;
      for (const m of this.legalMoves()) {
        if (m.from === from && m.to === to && (!promo || TYPE_OF[m.promo] === TYPE_OF[promo])) return m;
      }
      return null;
    }

    moveToSan(m) {
      const t = TYPE_OF[m.piece];
      let san;
      if (m.flags === F_KCASTLE) san = 'O-O';
      else if (m.flags === F_QCASTLE) san = 'O-O-O';
      else {
        san = '';
        if (t === 1) {
          if (m.captured || m.flags === F_EP) san += 'abcdefgh'[FILE[m.from]] + 'x';
          san += sqName(m.to);
          if (m.promo) san += '=' + ' PNBRQK'[TYPE_OF[m.promo]];
        } else {
          // SAN-стандарт: буква фигуры прописная для обоих цветов
          san += ' PNBRQK'[t];
          // Уточнение при неоднозначности
          const rivals = [];
          for (const other of this.legalMoves()) {
            if (other.to === m.to && other.from !== m.from && TYPE_OF[other.piece] === t) rivals.push(other);
          }
          if (rivals.length) {
            const sameFile = rivals.some(r => FILE[r.from] === FILE[m.from]);
            const sameRank = rivals.some(r => RANK[r.from] === RANK[m.from]);
            if (!sameFile) san += 'abcdefgh'[FILE[m.from]];
            else if (!sameRank) san += (RANK[m.from] + 1);
            else san += sqName(m.from);
          }
          if (m.captured) san += 'x';
          san += sqName(m.to);
        }
      }
      if (this.makeMove(m)) {
        if (this.inCheck()) san += this.legalMoves().length === 0 ? '#' : '+';
        this.undoMove();
      }
      return san;
    }

    // SAN -> объект хода (по строке вида "Nf3", "exd5", "O-O", "Qxe7#")
    sanToMove(san) {
      const clean = san.replace(/[+#!?]/g, '');
      for (const m of this.legalMoves()) {
        if (this.moveToSan(m).replace(/[+#]/g, '') === clean) return m;
      }
      return null;
    }

    // Материал (в пешках) для стороны
    material(white) {
      const VAL = { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9 };
      let sum = 0;
      for (let s = 0; s < 64; s++) {
        const p = this.board[s];
        if (!p || TYPE_OF[p] === 6) continue;
        const v = VAL[TYPE_OF[p]] || 0;
        if ((p <= 6) === white) sum += v; else sum -= v;
      }
      return sum;
    }
  }

  // Экспорт
  Engine.WP = WP; Engine.WN = WN; Engine.WB = WB; Engine.WR = WR; Engine.WQ = WQ; Engine.WK = WK;
  Engine.BP = BP; Engine.BN = BN; Engine.BB = BB; Engine.BR = BR; Engine.BQ = BQ; Engine.BK = BK;
  Engine.EMPTY = EMPTY; Engine.TYPE_OF = TYPE_OF; Engine.PIECE_CHARS = PIECE_CHARS;
  Engine.F_NORMAL = F_NORMAL; Engine.F_DOUBLE = F_DOUBLE; Engine.F_EP = F_EP;
  Engine.F_KCASTLE = F_KCASTLE; Engine.F_QCASTLE = F_QCASTLE;
  Engine.START_FEN = START_FEN;
  Engine.sqName = sqName; Engine.nameSq = nameSq; Engine.FILE = FILE; Engine.RANK = RANK;

  if (typeof module !== 'undefined' && module.exports) { module.exports = Engine; global.Engine = Engine; }
  else global.Engine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
