# -*- coding: utf-8 -*-
import io, re

p = 'js/app.js'
s = io.open(p, encoding='utf-8').read()

# вырезать старые renderHome и renderInsights (до следующей функции/async function)
start = s.index('  function renderHome(el) {')
end = s.index('  async function init() {')
s = s[:start] + '''  // Главная: фокусная иерархия — один CTA, три плитки, тишина (60-30-10)
  function renderHome(el) {
    const s = Store.get();
    const st = s.puzzleStats;
    const today = new Date().toISOString().slice(0, 10);
    const dg = s.dailyGoal.date === today ? s.dailyGoal.count : 0;
    const goal = s.dailyGoal.goal || 5;
    const name = s.profile.firstName || TG.userName();

    // контекстный CTA: план → дневная цель → блиц
    const plan = s.learningPlan;
    let ctaTitle, ctaSub, ctaGo;
    if (plan.onboarded && plan.week && plan.week.length) {
      const cur = plan.week.find(x => !plan.completed[x.id]) || plan.week[plan.week.length - 1];
      ctaTitle = cur.title;
      ctaSub = `Маршрут недели · ${plan.minutes} минут в день`;
      ctaGo = cur.route === 'learn' ? '#/learn?lesson=' + cur.lesson : '#/' + cur.route;
    } else if (dg < goal) {
      ctaTitle = 'Решить задачи';
      ctaSub = `До цели дня осталось ${goal - dg}`;
      ctaGo = '#/puzzles';
    } else {
      ctaTitle = 'Сыграть блиц 3+2';
      ctaSub = 'Дневная цель выполнена — можно и партию';
      ctaGo = '#/online';
    }

    el.innerHTML = `
      <div class="hero">
        <div class="hero-profile">
          <span class="hero-avatar-wrap">${s.profile.photoUrl ? `<span class="hero-avatar"><img src="${s.profile.photoUrl}" alt=""></span>` : Coach.avatarHtml(Coach.current(), 'hero-avatar')}</span>
          <div><div class="hero-greeting">${name ? 'Привет, ' + name + '!' : 'Привет, шахматист!'}</div>
          <div class="big-rating">${s.puzzleRating}<small>★</small></div></div>
        </div>
        <div style="text-align:center">
          <div class="hero-streak">🔥 <b>${Store.dayStreak() || st.streak}</b></div><div class="sub">серия</div>
        </div>
      </div>

      <div class="focus-cta" data-go="${ctaGo}" style="margin-top:12px">
        <h3>${ctaTitle}</h3>
        <div class="cta-sub">${ctaSub}</div>
        <button class="btn btn-green btn-block">Продолжить →</button>
      </div>

      <div class="tile-row" style="margin-top:12px">
        <div class="focus-tile" data-go="#/puzzles"><span class="ft-ico">🧩</span><span class="ft-name">Задачи</span><span class="ft-sub">${st.solved} решено</span></div>
        <div class="focus-tile" data-go="#/online"><span class="ft-ico">⚡</span><span class="ft-name">Онлайн</span><span class="ft-sub">блиц · часы</span></div>
        <div class="focus-tile" data-go="#/learn"><span class="ft-ico">🎓</span><span class="ft-name">Уроки</span><span class="ft-sub">23 урока</span></div>
      </div>

      <div class="card" style="margin-top:12px">
        <div class="theme-bar" style="margin:2px 0 8px">
          <div class="tb-label"><span>Сегодня</span><span>${dg}/${goal} ${dg >= goal ? '✅' : ''}</span></div>
          <div class="tb-track"><div class="tb-fill" style="width:${Math.min(100, dg / goal * 100)}%"></div></div>
        </div>
        <div class="theme-bar" style="margin:0">
          <div class="tb-label"><span>Неделя</span><span>${s.weekGoal.count}/${s.weekGoal.goal}</span></div>
          <div class="tb-track"><div class="tb-fill" style="width:${Math.min(100, s.weekGoal.count / s.weekGoal.goal * 100)}%; opacity:.75"></div></div>
        </div>
      </div>

      <div class="coach-home" data-go="#/coach">
        ${Coach.bubble('home')}
        <span class="coach-home-more">Выбрать тренера ›</span>
      </div>

      <div class="mini-links">
        <a href="#/play">♟ Боты</a>
        <a href="#/tournament">🏅 Турнир</a>
        <a href="#/repertoire">📖 Дебюты</a>
        <a href="#/today">☀️ Сессия</a>
        <a href="#/profile">📈 Профиль</a>
      </div>`;

    el.querySelectorAll('[data-go]').forEach(c =>
      c.addEventListener('click', () => { location.hash = c.dataset.go; TG.tap(); }));
    // план не создан/пропущен — предлагаем собрать (иначе CTA уже ведёт по плану)
    if (!plan.onboarded || !plan.week || !plan.week.length) {
      Plan.renderHome(el.querySelector('.focus-cta'));
    }
  }

''' + s[end:]

io.open(p, 'w', encoding='utf-8').write(s)
print('home rewritten')
