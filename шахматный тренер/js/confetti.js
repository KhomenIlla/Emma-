/* Конфетти: канвас-оверлей, burst() на победах и ачивках. Без библиотек. */
window.Confetti = (function () {
  'use strict';
  let canvas = null, ctx = null, parts = [], raf = 0;
  const COLORS = ['#58cc02', '#ffc258', '#885efc', '#ff6ac1', '#53a8ff', '#ffffff'];

  function ensure() {
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'confetti-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:130';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    const fit = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    fit();
    window.addEventListener('resize', fit);
  }

  function burst(n, opts) {
    if (typeof document === 'undefined') return;
    ensure();
    const o = opts || {};
    const cx = o.x != null ? o.x : canvas.width / 2;
    const cy = o.y != null ? o.y : canvas.height * 0.32;
    const colors = o.colors || COLORS;
    for (let i = 0; i < (n || 70); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 4 + Math.random() * 8;
      parts.push({
        x: cx, y: cy,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5,
        w: 5 + Math.random() * 7, h: 4 + Math.random() * 6,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        color: colors[i % colors.length], life: 70 + Math.random() * 40,
      });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter(p => p.life > 0 && p.y < canvas.height + 30);
    for (const p of parts) {
      p.vy += 0.22; p.vx *= 0.99;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life / 30);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(tick);
    else { raf = 0; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  return { burst };
})();
