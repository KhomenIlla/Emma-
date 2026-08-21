/* Умная сессия: 10 минут на ваши слабости.
   Строит очередь: разминка (2 лёгкие) → фокус (топ-2 слабые темы × 3) → вызов (1 сложная).
   Ошибки в фокусе возвращаются через пару задач (drill). */
window.Drill = (function () {
  'use strict';

  function themeName(id) { return (window.PUZZLE_THEMES || {})[id] || id; }

  // Слабые темы только из задач (сигналы уроков не имеют задач)
  function weakThemes() {
    const byTheme = Store.get().puzzleStats.byTheme || {};
    return Object.entries(byTheme)
      .map(([id, v]) => ({ id, total: v.s + v.f, acc: v.s / Math.max(1, v.s + v.f), fails: v.f }))
      .filter(x => x.total >= 2 && x.f >= 1 && window.PUZZLE_THEMES && window.PUZZLE_THEMES[x.id])
      .sort((a, b) => b.fails - a.fails)
      .slice(0, 2);
  }

  async function pickNear(rating, theme, count, seen) {
    let rows = await PuzzleDB.query({ rating, theme, seen, limit: 12 });
    if (rows.length < count && theme) rows = rows.concat(await PuzzleDB.query({ rating, seen, limit: 12 }));
    rows.sort((a, b) => Math.abs(a.r - rating) - Math.abs(b.r - rating));
    const out = [];
    for (const r of rows) { if (!out.find(x => x.fen === r.fen)) out.push(r); if (out.length >= count) break; }
    return out;
  }

  async function buildQueue() {
    const s = Store.get();
    const rating = s.puzzleRating;
    const seen = s.seenPuzzles;
    const weak = weakThemes();
    const queue = [];
    const phases = [];

    const warm = await pickNear(rating - 150, null, 2, seen);
    warm.forEach(p => queue.push(Object.assign(p, { phase: 'warmup' })));
    phases.push({ name: 'Разминка', sub: '2 лёгкие задачи', ico: '🌤', n: warm.length });

    let focusTotal = 0;
    if (weak.length) {
      for (const w of weak) {
        const rows = await pickNear(rating, w.id, 3, seen);
        rows.forEach(p => queue.push(Object.assign(p, { phase: 'focus', theme: w.id })));
        focusTotal += rows.length;
        phases.push({ name: 'Фокус: ' + themeName(w.id), sub: `точность ${Math.round(w.acc * 100)}% · ${rows.length} задач`, ico: '🎯', n: rows.length });
      }
    } else {
      const rows = await pickNear(rating, null, 5, seen);
      rows.forEach(p => queue.push(Object.assign(p, { phase: 'focus' })));
      focusTotal = rows.length;
      phases.push({ name: 'Фокус: микс', sub: 'темы ещё набирают статистику', ico: '🎯', n: rows.length });
    }

    const chTheme = weak[0] ? weak[0].id : null;
    const chal = await pickNear(rating + 150, chTheme, 1, seen);
    chal.forEach(p => queue.push(Object.assign(p, { phase: 'challenge', theme: chTheme })));
    phases.push({ name: 'Вызов', sub: chTheme ? themeName(chTheme) + ' · выше рейтинга' : 'выше вашего рейтинга', ico: '🔥', n: chal.length });

    return { queue: queue.filter(p => p.fen), phases, weak, rating };
  }

  // ---------- Лендинг сессии ----------
  async function page(el) {
    el.innerHTML = `<h2 style="margin:4px 0 5px">🎯 Умная сессия</h2>
      <div class="card"><span class="spinner"></span> Смотрим вашу статистику…</div>`;
    const plan = await buildQueue();
    if (!plan.queue.length) {
      el.innerHTML = `<h2 style="margin:4px 0 5px">🎯 Умная сессия</h2>
        <div class="card"><div class="muted">Задачи под ваш рейтинг закончились — решите обычную тренировку, и база пополнится новыми.</div>
        <div class="btn-row"><button class="btn btn-green" data-go="#/puzzles">Открыть задачи</button></div></div>`;
      el.querySelector('[data-go]').addEventListener('click', () => { location.hash = '#/puzzles'; });
      return;
    }
    const mins = Math.max(4, Math.round(plan.queue.length * 1.1));
    el.innerHTML = `
      <h2 style="margin:4px 0 5px">🎯 Умная сессия</h2>
      <div class="card drill-plan">
        <div class="drill-head">План на ~${mins} минут · ${plan.queue.length} задач</div>
        ${plan.phases.map(ph => `<div class="drill-phase">
          <span class="dp-ico">${ph.ico}</span>
          <div><b>${ph.name}</b><small>${ph.sub}</small></div>
          <span class="dp-n">${ph.n}</span>
        </div>`).join('')}
        <div class="muted" style="font-size:.75rem;margin-top:8px">Ошибки в фокусе вернутся через пару задач — пока не решите. Решения идут в рейтинг и дневную цель.</div>
        <button class="btn btn-green btn-block" id="drill-start">Начать сессию →</button>
      </div>`;
    el.querySelector('#drill-start').addEventListener('click', () => {
      window.__smartQueue = plan;
      TG.tap();
      location.hash = '#/puzzles?session=smart';
    });
  }

  return { page, buildQueue, weakThemes, themeName };
})();
