/*
 * Страница «Профиль»: статистика задач, график рейтинга, точность по темам,
 * результаты партий с ботами, дневная цель.
 */
window.StatsPage = (function () {
  'use strict';

  function page(el) {
    const s = Store.get();
    const st = s.puzzleStats;
    const total = st.solved + st.failed;
    const acc = total ? Math.round(st.solved / total * 100) : 0;

    // дневная цель
    const today = new Date().toISOString().slice(0, 10);
    const dg = s.dailyGoal.date === today ? s.dailyGoal.count : 0;
    const goal = s.dailyGoal.goal || 5;
    const dgPct = Math.min(100, Math.round(dg / goal * 100));

    // следующий непройденный урок
    let nextLesson = null, nextCourse = null, lessonsDone = 0, lessonsTotal = 0;
    for (const c of window.COURSES) {
      for (const l of c.lessons) {
        lessonsTotal++;
        if (s.lessons.completed[l.id]) lessonsDone++;
        else if (!nextLesson) { nextLesson = l; nextCourse = c; }
      }
    }

    el.innerHTML = `
      <h2 style="margin:4px 0 12px">📈 Профиль</h2>
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div>
            <div class="muted" style="font-size:0.8rem">РЕЙТИНГ ЗАДАЧ</div>
            <div style="font-size:2.2rem;font-weight:800;color:var(--gold)">${s.puzzleRating}</div>
          </div>
          <div style="text-align:right">
            <div class="muted" style="font-size:0.8rem">ТОЧНОСТЬ</div>
            <div style="font-size:1.8rem;font-weight:800">${acc}%</div>
            <div class="muted" style="font-size:0.8rem">${st.solved} из ${total}</div>
          </div>
        </div>
        <div class="theme-bar" style="margin-top:12px">
          <div class="tb-label"><span>🎯 Дневная цель: ${dg}/${goal}</span><span>${dgPct >= 100 ? '✅ выполнено!' : ''}</span></div>
          <div class="tb-track"><div class="tb-fill" style="width:${dgPct}%"></div></div>
        </div>
      </div>

      <div class="card">
        <h3>Динамика рейтинга</h3>
        <canvas class="chart" id="rating-chart" width="600" height="160"></canvas>
      </div>

      <div class="card">
        <h3>Точность по темам</h3>
        <div id="theme-bars">${themeBars(s)}</div>
      </div>

      <div class="card">
        <h3>Партии с ботами</h3>
        <div class="stat-row"><span>Победы / Ничьи / Поражения</span><b>${s.bots.wins} / ${s.bots.draws} / ${s.bots.losses}</b></div>
        ${Object.entries(s.bots.byLevel).map(([lvl, r]) => `
          <div class="stat-row"><span>Уровень ${lvl} (${(ChessAI.LEVELS[lvl] || {}).name || ''})</span>
          <b style="color:var(--green)">${r.w}</b><b class="muted">${r.d}</b><b style="color:var(--red)">${r.l}</b></div>`).join('') || '<div class="muted">Сыграйте первую партию!</div>'}
        <div class="stat-row"><span>Лучшая серия задач</span><b>🔥 ${st.bestStreak}</b></div>
        <div class="stat-row"><span>Уроки пройдены</span><b>${lessonsDone} из ${lessonsTotal}</b></div>
      </div>

      ${nextLesson ? `
      <div class="card">
        <h3>Рекомендуем</h3>
        <div class="quick-card" id="next-lesson-card">
          <span class="qc-ico">${nextCourse.ico}</span>
          <div><div class="qc-title">${nextLesson.title}</div><div class="qc-sub">${nextCourse.title}</div></div>
        </div>
      </div>` : ''}

      <div class="card">
        <h3>Данные</h3>
        <div class="muted" style="font-size:0.82rem;margin-bottom:8px">Прогресс хранится локально${TG.available ? ' и в Telegram Cloud' : ''}. Видно задач: ${s.seenPuzzles.length}.</div>
        <button class="btn btn-red btn-sm" id="btn-reset">Сбросить весь прогресс</button>
      </div>`;

    drawChart(el.querySelector('#rating-chart'), s.ratingHistory);

    const nl = el.querySelector('#next-lesson-card');
    if (nl) nl.addEventListener('click', () => { location.hash = '#/learn'; });
    el.querySelector('#btn-reset').addEventListener('click', () => {
      const root = document.getElementById('modal-root');
      root.innerHTML = `
        <div class="modal-back">
          <div class="modal">
            <div class="emoji">⚠️</div>
            <h3>Сбросить прогресс?</h3>
            <div class="muted" style="margin-bottom:14px">Рейтинг, история и уроки будут удалены безвозвратно.</div>
            <div class="btn-row">
              <button class="btn" id="r-no">Отмена</button>
              <button class="btn btn-red" id="r-yes">Сбросить</button>
            </div>
          </div>
        </div>`;
      root.querySelector('#r-no').addEventListener('click', () => root.innerHTML = '');
      root.querySelector('#r-yes').addEventListener('click', () => {
        Store.resetAll(); root.innerHTML = '';
        page(el); App.updateTopbar();
      });
    });
  }

  function themeBars(s) {
    const byTheme = s.puzzleStats.byTheme || {};
    const entries = Object.entries(byTheme)
      .map(([t, r]) => ({ t, total: r.s + r.f, pct: r.s + r.f ? Math.round(r.s / (r.s + r.f) * 100) : 0 }))
      .filter(x => x.total >= 2)
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    if (!entries.length) return '<div class="muted">Решите несколько задач — здесь появится точность по темам.</div>';
    return entries.map(e => `
      <div class="theme-bar">
        <div class="tb-label"><span>${(window.PUZZLE_THEMES || {})[e.t] || e.t}</span><span class="muted">${e.pct}% (${e.total})</span></div>
        <div class="tb-track"><div class="tb-fill" style="width:${e.pct}%"></div></div>
      </div>`).join('');
  }

  function drawChart(canvas, history) {
    if (!canvas || !history || history.length < 2) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#a3a19e';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('График появится после первых задач', canvas.width / 2, canvas.height / 2);
      }
      return;
    }
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    const data = history.slice(-100);
    const min = Math.min(...data) - 25, max = Math.max(...data) + 25;
    const x = i => 10 + i * (w - 20) / (data.length - 1);
    const y = v => h - 12 - (v - min) * (h - 30) / (max - min);
    // сетка
    ctx.strokeStyle = '#3c3a37';
    ctx.lineWidth = 1;
    for (const frac of [0.25, 0.5, 0.75]) {
      ctx.beginPath(); ctx.moveTo(10, h * frac); ctx.lineTo(w - 10, h * frac); ctx.stroke();
    }
    // линия
    ctx.strokeStyle = '#81b64c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    data.forEach((v, i) => i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v)));
    ctx.stroke();
    // заливка
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(129,182,76,0.35)');
    grad.addColorStop(1, 'rgba(129,182,76,0)');
    ctx.lineTo(x(data.length - 1), h); ctx.lineTo(x(0), h); ctx.closePath();
    ctx.fillStyle = grad; ctx.fill();
    // точки на конце
    ctx.fillStyle = '#f0c545';
    ctx.beginPath();
    ctx.arc(x(data.length - 1), y(data[data.length - 1]), 4, 0, Math.PI * 2);
    ctx.fill();
    // подписи min/max
    ctx.fillStyle = '#a3a19e';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(max - 25, 12, 14);
    ctx.fillText(min + 25, 12, h - 4);
  }

  function destroy() {}

  return { page, destroy };
})();
