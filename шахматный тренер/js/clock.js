/* Шахматные часы: базовое время + инкремент, тик 100 мс, флаг при нуле.
   Используется и в игре с ботом, и в «онлайне». */
window.Clock = (function () {
  'use strict';

  class ChessClock {
    // baseSec, incSec; onFlag('w'|'b') — когда время закончилось; onRender() — каждый тик
    constructor(baseSec, incSec, onFlag, onRender, onLow) {
      this.ms = { w: baseSec * 1000, b: baseSec * 1000 };
      this.inc = incSec * 1000;
      this.base = baseSec;
      this.onFlag = onFlag;
      this.onRender = onRender;
      this.onLow = onLow;
      this.lowFired = {};
      this.active = null;
      this.timer = null;
      this.last = 0;
      this.running = false;
      this.flagged = false;
    }

    start(side) {
      this.active = side;
      this.running = true;
      this.last = Date.now();
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(() => this._tick(), 100);
    }

    onMove(side) {
      if (!this.running) return;
      this.ms[side] += this.inc;
      this.active = side === 'w' ? 'b' : 'w';
      this.last = Date.now();
      if (this.onRender) this.onRender();
    }

    _tick() {
      if (!this.running || !this.active) return;
      const now = Date.now();
      this.ms[this.active] -= now - this.last;
      this.last = now;
      if (!this.lowFired[this.active] && this.ms[this.active] < 10000 && this.base <= 600) {
        this.lowFired[this.active] = true;
        if (this.onLow) this.onLow(this.active);
      }
      if (this.ms[this.active] <= 0) {
        this.ms[this.active] = 0;
        this.running = false;
        this.flagged = true;
        clearInterval(this.timer);
        if (this.onRender) this.onRender();
        if (this.onFlag) this.onFlag(this.active);
        return;
      }
      if (this.onRender) this.onRender();
    }

    stop() { this.running = false; if (this.timer) clearInterval(this.timer); }

    // mm:ss; при <10с — s.d (десятые)
    fmt(side) {
      const t = Math.max(0, this.ms[side]);
      const s = t / 1000;
      if (s < 10) return s.toFixed(1).replace('.', ',');
      const m = Math.floor(s / 60);
      const sec = Math.floor(s % 60);
      return m + ':' + (sec < 10 ? '0' : '') + sec;
    }

    low(side) { return this.ms[side] < 20000 && this.base >= 60; }
  }

  return ChessClock;
})();
