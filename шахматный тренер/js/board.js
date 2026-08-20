/*
 * Доска: отрисовка позиции из Engine, тап-тап ходы, подсветки, превращение пешки.
 * Плюс мини-синтезатор звуков (WebAudio, без внешних файлов).
 */
(function (global) {
  'use strict';

  const GLYPH = { 1: '♟', 2: '♞', 3: '♝', 4: '♜', 5: '♛', 6: '♚' }; // для меню превращения
  const WHITE_GLYPH = { 1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔' };
  const BLACK_GLYPH = { 1: '♟', 2: '♞', 3: '♝', 4: '♜', 5: '♛', 6: '♚' };
  const FILES = 'abcdefgh';
  function pieceMarkup(type, white) {
    return white ? WHITE_GLYPH[type] : BLACK_GLYPH[type];
  }

  // ---------- Звуки ----------
  const Sfx = {
    ctx: null, enabled: true,
    _ac() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
        catch (e) { return null; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type, gain, when) {
      const ac = this._ac(); if (!ac || !this.enabled) return;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(gain || 0.08, ac.currentTime + (when || 0));
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (when || 0) + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(ac.currentTime + (when || 0)); o.stop(ac.currentTime + (when || 0) + dur + 0.02);
    },
    // Короткие, различимые звуки: обычный ход и взятие. Без внешних аудиофайлов.
    move() { this.tone(620, 0.035, 'triangle', 0.14); this.tone(390, 0.055, 'sine', 0.09, 0.018); },
    capture() { this.tone(230, 0.07, 'square', 0.10); this.tone(130, 0.11, 'triangle', 0.10, 0.026); },
    success() { this.tone(523, 0.12, 'sine', 0.1); this.tone(784, 0.18, 'sine', 0.1, 0.11); },
    // «Дзинь!» — яркий колокольчик на верный ход (геймифицированный фидбек)
    ding() { this.tone(988, 0.09, 'sine', 0.11); this.tone(1319, 0.16, 'sine', 0.10, 0.07); this.tone(1976, 0.10, 'triangle', 0.035, 0.07); },
    error() { this.tone(160, 0.2, 'sawtooth', 0.06); },
    check() { this.tone(660, 0.08, 'sine', 0.09); this.tone(550, 0.08, 'sine', 0.09, 0.09); },
  };

  class BoardView {
    /**
     * container: DOM-элемент
     * opts: { onUserMove(uci), interactive: 'w'|'b'|'both'|null, orientation: 'w'|'b',
     *         showCoords: bool, onPositionClick() }
     */
    constructor(container, opts) {
      this.container = container;
      this.opts = Object.assign({ orientation: 'w', showCoords: true, interactive: null }, opts);
      this.engine = null;
      this.selected = -1;
      this.legalCache = [];
      this.custom = []; // [{sq, cls}]
      this.squares = [];
      this.dragSq = -1;
      this.dragGhost = null;
      this.dragSourceEl = null;
      this.dragSize = { w: 0, h: 0 };
      this.suppressClick = false;
      this.renderedPly = null;

      container.innerHTML = '';
      this.el = document.createElement('div');
      this.el.className = 'board';
      container.appendChild(this.el);
      this._build();
    }

    _build() {
      for (let disp = 0; disp < 64; disp++) {
        const sq = this._dispToSq(disp);
        const div = document.createElement('div');
        const light = (Engine.FILE[sq] + Engine.RANK[sq]) % 2 === 1;
        div.className = 'sq ' + (light ? 'light' : 'dark');
        div.dataset.sq = sq;
        div.addEventListener('click', () => this._click(sq));
        this._bindPointer(div, sq);
        this.el.appendChild(div);
        this.squares[sq] = div;
      }
      // Оверлей превращения (скрыт)
      this.promoEl = document.createElement('div');
      this.promoEl.className = 'promo-overlay';
      this.promoEl.style.display = 'none';
      this.el.appendChild(this.promoEl);
      // Слой вынесен из сетки: анимация фигур не может изменить размеры 8×8 клеток.
      this.animationLayer = document.createElement('div');
      this.animationLayer.className = 'board-animation-layer';
      this.el.appendChild(this.animationLayer);
    }

    _bindPointer(div, sq) {
      div.addEventListener('pointerdown', (event) => {
        if (!this._canMove()) return;
        const p = this.engine.board[sq];
        if (p && (p <= 6) === this.engine.whiteToMove) {
          this._startDrag(sq, event);
          div.setPointerCapture && div.setPointerCapture(event.pointerId);
        }
      });
    }

    // Перетаскивание фигуры: фантом следует за указателем, клетка под ним подсвечена
    _startDrag(sq, event) {
      const div = this.squares[sq];
      const pieceEl = div && div.querySelector('.piece');
      if (!pieceEl) return;
      this.dragSq = sq;
      this.dragGhost = pieceEl.cloneNode(true);
      this.dragGhost.classList.add('piece-drag');
      const r = div.getBoundingClientRect();
      this.dragSize = { w: r.width, h: r.height };
      this.dragGhost.style.width = r.width + 'px';
      this.dragGhost.style.height = r.height + 'px';
      this.dragSourceEl = pieceEl;
      pieceEl.style.visibility = 'hidden';
      this.animationLayer.appendChild(this.dragGhost);
      this._moveDrag(event);
      this._dragMove = (ev) => this._moveDrag(ev);
      this._dragEnd = (ev) => this._endDrag(ev);
      window.addEventListener('pointermove', this._dragMove, { passive: true });
      window.addEventListener('pointerup', this._dragEnd);
      window.addEventListener('pointercancel', this._dragEnd);
    }

    _squareAt(clientX, clientY) {
      const r = this.el.getBoundingClientRect();
      if (clientX < r.left || clientX >= r.right || clientY < r.top || clientY >= r.bottom) return -1;
      const col = Math.floor((clientX - r.left) / (r.width / 8));
      const row = Math.floor((clientY - r.top) / (r.height / 8));
      return this._dispToSq(row * 8 + Math.max(0, Math.min(7, col)));
    }

    _moveDrag(event) {
      if (!this.dragGhost) return;
      const r = this.el.getBoundingClientRect();
      const { w, h } = this.dragSize;
      this.dragGhost.style.transform = `translate3d(${event.clientX - r.left - w / 2}px, ${event.clientY - r.top - h * 0.55}px, 0) scale(1.08)`;
      const over = this._squareAt(event.clientX, event.clientY);
      this.squares.forEach((d, i) => d.classList.toggle('drag-over', i === over && over !== this.dragSq));
    }

    _endDrag(event) {
      window.removeEventListener('pointermove', this._dragMove);
      window.removeEventListener('pointerup', this._dragEnd);
      window.removeEventListener('pointercancel', this._dragEnd);
      const ghost = this.dragGhost, from = this.dragSq;
      this.dragGhost = null; this.dragSq = -1;
      this.squares.forEach(d => d.classList.remove('drag-over'));
      if (ghost) ghost.remove();
      if (this.dragSourceEl) this.dragSourceEl.style.visibility = '';
      this.dragSourceEl = null;
      if (from < 0) return;
      const to = this._squareAt(event.clientX, event.clientY);
      if (to < 0 || to === from) return; // отпустили мимо доски или на месте — тап-выбор сработает сам
      const moves = this.legalCache.filter(m => m.from === from && m.to === to);
      if (!moves.length) return;
      this.selected = -1;
      this.suppressClick = true;
      if (moves.length > 1 || moves[0].promo) this._askPromo(moves);
      else this._emit(this.engine.moveToUci(moves[0]));
    }

    _dispToSq(disp) {
      const row = disp >> 3, col = disp & 7;
      return this.opts.orientation === 'w' ? (7 - row) * 8 + col : row * 8 + (7 - col);
    }

    bind(engine) {
      const ply = engine.undoStack.length;
      const move = engine.undoStack[ply - 1] && engine.undoStack[ply - 1].m;
      // Анимируем только следующий ход уже показанной позиции; первичная отрисовка и перемотка не прыгают.
      const shouldAnimate = this.engine === engine && this.renderedPly !== null && ply === this.renderedPly + 1 && move;
      this.engine = engine;
      this.refresh();
      this.renderedPly = ply;
      if (shouldAnimate) this._animateMove(move);
    }
    setInteractive(color) { this.opts.interactive = color; }
    setOrientation(o) {
      if (this.opts.orientation === o) return;
      this.opts.orientation = o;
      this.selected = -1;
      this._rebuildSquares();
      this.refresh();
    }
    flip() { this.setOrientation(this.opts.orientation === 'w' ? 'b' : 'w'); }

    _rebuildSquares() {
      this.squares = [];
      const kids = Array.from(this.el.children).filter(c => c.classList.contains('sq'));
      kids.forEach(k => k.remove());
      for (let disp = 0; disp < 64; disp++) {
        const sq = this._dispToSq(disp);
        const div = document.createElement('div');
        const light = (Engine.FILE[sq] + Engine.RANK[sq]) % 2 === 1;
        div.className = 'sq ' + (light ? 'light' : 'dark');
        div.dataset.sq = sq;
        div.addEventListener('click', () => this._click(sq));
        this._bindPointer(div, sq);
        this.el.insertBefore(div, this.promoEl);
        this.squares[sq] = div;
      }
    }

    refresh() {
      const e = this.engine;
      if (!e) return;
      this.legalCache = e.legalMoves();
      // Последний ход
      let lastFrom = -1, lastTo = -1;
      const undo = e.undoStack[e.undoStack.length - 1];
      if (undo) { lastFrom = undo.m.from; lastTo = undo.m.to; }
      const checkSq = e.inCheck() ? e.kingSquare(e.whiteToMove) : -1;

      for (let sq = 0; sq < 64; sq++) {
        const div = this.squares[sq];
        if (!div) continue;
        // классы подсветки
        let cls = 'sq ' + ((Engine.FILE[sq] + Engine.RANK[sq]) % 2 === 1 ? 'light' : 'dark');
        if (sq === lastFrom) cls += ' last-from';
        if (sq === lastTo) cls += ' last-to';
        if (sq === this.selected) cls += ' selected';
        if (sq === checkSq) cls += ' check';
        for (const c of this.custom) if (c.sq === sq) cls += ' ' + c.cls;
        div.className = cls;

        // содержимое
        let inner = '';
        const p = e.board[sq];
        if (p) {
          inner += `<span class="piece ${p <= 6 ? 'piece-w' : 'piece-b'}">${pieceMarkup(Engine.TYPE_OF[p], p <= 6)}</span>`;
        }
        if (this.selected >= 0) {
          for (const m of this.legalCache) {
            if (m.from === this.selected && m.to === sq) {
              inner += m.captured || m.flags === Engine.F_EP ? '<span class="ring"></span>' : '<span class="dot"></span>';
              break;
            }
          }
        }
        // координаты на краевых клетках
        if (this.opts.showCoords) {
          const isBottomRow = this._isBottomRow(sq), isLeftCol = this._isLeftCol(sq);
          if (isBottomRow) inner += `<span class="coord file">${FILES[Engine.FILE[sq]]}</span>`;
          if (isLeftCol) inner += `<span class="coord rank">${Engine.RANK[sq] + 1}</span>`;
        }
        div.innerHTML = inner;
      }
    }

    _animateMove(move) {
      const from = this.squares[move.from], to = this.squares[move.to];
      const finalPiece = to && to.querySelector('.piece');
      if (!from || !to || !finalPiece) return;
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      if (!a.width || !b.width) return;
      const ghost = finalPiece.cloneNode(true);
      ghost.classList.add('piece-fly');
      // left/top задают начальную точку один раз; в кадрах меняется исключительно transform.
      ghost.style.left = `${a.left - this.el.getBoundingClientRect().left}px`;
      ghost.style.top = `${a.top - this.el.getBoundingClientRect().top}px`;
      ghost.style.width = `${a.width}px`;
      ghost.style.height = `${a.height}px`;
      finalPiece.style.visibility = 'hidden';
      this.animationLayer.appendChild(ghost);
      requestAnimationFrame(() => { ghost.style.transform = `translate3d(${b.left - a.left}px, ${b.top - a.top}px, 0)`; });
      const done = () => { finalPiece.style.visibility = ''; ghost.remove(); };
      ghost.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 260);
    }

    _isBottomRow(sq) {
      return this.opts.orientation === 'w' ? Engine.RANK[sq] === 0 : Engine.RANK[sq] === 7;
    }
    _isLeftCol(sq) {
      return this.opts.orientation === 'w' ? Engine.FILE[sq] === 0 : Engine.FILE[sq] === 7;
    }

    _canMove() {
      if (!this.opts.interactive || !this.engine) return false;
      if (this.opts.interactive === 'both') return true;
      const wantWhite = this.opts.interactive === 'w';
      return this.engine.whiteToMove === wantWhite;
    }

    _click(sq) {
      if (this.suppressClick) { this.suppressClick = false; return; }
      if (this.opts.onPositionClick) this.opts.onPositionClick();
      if (!this._canMove()) { this.selected = -1; this.refresh(); return; }
      const e = this.engine;
      const p = e.board[sq];
      const ownPiece = p && (p <= 6) === e.whiteToMove;

      if (this.selected >= 0) {
        // попытка хода
        const moves = this.legalCache.filter(m => m.from === this.selected && m.to === sq);
        if (moves.length) {
          this.selected = -1;
          if (moves.length > 1 || moves[0].promo) this._askPromo(moves);
          else this._emit(e.moveToUci(moves[0]));
          return;
        }
      }
      if (ownPiece) {
        this.selected = (this.selected === sq) ? -1 : sq;
        this.refresh();
        if (this.selected >= 0) TG.tap();
      } else {
        this.selected = -1;
        this.refresh();
      }
    }

    _askPromo(moves) {
      const white = this.engine.whiteToMove;
      const box = document.createElement('div');
      box.className = 'promo-box';
      for (const type of [5, 2, 4, 3]) { // Ф К Л С
        const m = moves.find(x => x.promo && Engine.TYPE_OF[x.promo] === type);
        if (!m) continue;
        const b = document.createElement('button');
        b.innerHTML = `<span class="piece ${white ? 'piece-w' : 'piece-b'}">${GLYPH[type]}</span>`;
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          this.promoEl.style.display = 'none';
          this._emit(this.engine.moveToUci(m));
        });
        box.appendChild(b);
      }
      this.promoEl.innerHTML = '';
      this.promoEl.appendChild(box);
      this.promoEl.style.display = 'flex';
      this.promoEl.onclick = (ev) => { ev.stopPropagation(); this.promoEl.style.display = 'none'; this.refresh(); };
    }

    _emit(uci) {
      this.refresh();
      if (this.opts.onUserMove) this.opts.onUserMove(uci);
    }

    // Публичные подсветки для страниц
    addHighlight(sq, cls) { this.custom.push({ sq, cls }); this.refresh(); }
    clearHighlights() { this.custom = []; this.refresh(); }
    flashSquare(sq, cls) {
      const div = this.squares[sq];
      if (!div) return;
      div.classList.add(cls);
      setTimeout(() => { div.classList.remove(cls); }, 500);
    }
    shake() { this.el.style.animation = 'shake 0.35s'; setTimeout(() => this.el.style.animation = '', 400); }
  }

  global.BoardView = BoardView;
  global.Sfx = Sfx;
})(window);
