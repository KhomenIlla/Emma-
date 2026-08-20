/* Экран ежедневной сессии: собирает маршрут, повторения и слабые темы. */
window.TodayPage = (function () {
  'use strict';
  function page(el) {
    const p = Store.get().learningPlan;
    const due = Store.dueReviews();
    const weak = Store.getWeaknesses()[0];
    const current = p.week && p.week.find(x => !p.completed[x.id]);
    const lessonIndex = {};
    window.COURSES.forEach(c => c.lessons.forEach(l => { lessonIndex[l.id] = { lesson: l, course: c }; }));
    const tasks = [];
    if (weak) tasks.push({ icon: '🧩', title: `Разминка: ${window.PUZZLE_THEMES[weak.id] || weak.id}`, text: `2 лёгкие задачи · точность ${Math.round(weak.accuracy * 100)}%`, go: '#/puzzles?theme=' + weak.id + '&session=warmup' });
    else tasks.push({ icon: '🧩', title: 'Разминка: тактика', text: '2 лёгкие задачи по вашему рейтингу', go: '#/puzzles?session=warmup' });
    if (due[0] && lessonIndex[due[0]]) tasks.push({ icon: '🔁', title: `Повторение: ${lessonIndex[due[0]].lesson.title}`, text: 'Коротко закрепим то, что уже изучали', go: '#/learn?lesson=' + due[0] + '&review=' + due[0] });
    else if (due[0] && due[0].startsWith('rep:')) tasks.push({ icon: '🔁', title: 'Повторение дебютной линии', text: 'Вернитесь к ветке репертуара по SM‑2', go: '#/repertoire' });
    if (current) tasks.push({ icon: current.icon, title: current.title, text: `Главная часть занятия · ${p.minutes} минут`, go: current.route === 'learn' ? '#/learn?lesson=' + current.lesson : '#/' + current.route });
    tasks.push({ icon: '🎯', title: 'Ключевая задача дня', text: 'Одна задача чуть выше текущего уровня', go: '#/puzzles?session=challenge' });
    el.innerHTML = `<div style="margin-bottom:10px"><a href="#/">← Главная</a></div><h2 style="margin:4px 0 4px">☀️ Сегодня</h2><p class="muted" style="margin-top:0">Небольшая сессия, которая действительно двигает вашу игру.</p><div class="today-session">${tasks.map((t, i) => `<div class="today-step"><div class="today-num">${i + 1}</div><div class="today-icon">${t.icon}</div><div class="today-copy"><b>${t.title}</b><span>${t.text}</span></div><button class="btn btn-sm btn-green" data-go="${t.go}">${i === 0 ? 'Начать' : 'Открыть'}</button></div>`).join('')}</div>${Coach.bubble('home')}<div class="card" style="margin-top:12px"><h3>Как это работает</h3><div class="muted" style="font-size:.86rem;line-height:1.5">Сначала разогреваем тактическое зрение, затем повторяем нужное вовремя, а потом делаем главный шаг вашего маршрута.</div></div>`;
    el.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { TG.tap(); location.hash = b.dataset.go; }));
  }
  return { page };
})();
