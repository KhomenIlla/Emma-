/* Тренеры. У каждого — папка с фото: assets/coaches/<id>/photo.png (можно добавить позже, без фото показывается эмодзи). */
window.Coach = (function () {
  'use strict';

  const COACHES = [
    { id: 'emma', name: 'Эмма', avatar: '👩‍🏫', role: 'спокойный стратег', color: '#a978e8', rate: 0.91, pitch: 1.05,
      desc: 'Объясняет суть позиции и помогает не спешить.', lines: {
      home: 'Сегодня не нужно быть идеальным. Достаточно сделать один осмысленный шаг.',
      puzzle: 'Перед ходом проверь: шахи, взятия, угрозы. Самый сильный ход часто уже на доске.',
      lesson: 'Не запоминайте вслепую — попробуйте объяснить идею своими словами.',
      lessonQuiz: 'Не торопитесь: посмотрите, какие поля контролирует каждая фигура.',
      analysis: 'Смотрим не на оценку, а на одну привычку, которая сделает следующую партию лучше.',
      play: 'Ход {move}. Думайте на шаг вперёд — позиция никуда не убежит.',
      correct: 'Отлично. Именно так: идея позиции важнее скорости.',
      error: 'Спокойно, позиция никуда не денется. Ещё раз проверьте шахи, взятия и угрозы.',
      win: 'Прекрасная работа! Зафиксируйте, почему этот ход сработал.',
      streak: 'Серия из {streak} задач — это уже настоящая привычка.'
    }},
    { id: 'ilya', name: 'Илья', avatar: '🧑‍💼', role: 'энергичный тактик', color: '#e69a4a', rate: 1.02, pitch: 1,
      desc: 'Подмечает тактические шансы и поддерживает темп.', lines: {
      home: 'Пять минут практики — уже победа над вчерашним собой. Поехали!',
      puzzle: 'Ищем ударный ход! Шах, взятие или двойная угроза — что здесь работает?',
      lesson: 'Видите идею? Отлично. Теперь закрепим её на доске.',
      lessonQuiz: 'Не гадайте: посчитайте варианты на один ход дальше.',
      analysis: 'Один понятный вывод после партии ценнее десяти случайных реваншей.',
      play: 'Ход {move}. Форсированные ходы посчитали? Тогда жмите!',
      correct: 'Есть попадание! Хорошо рассчитано.',
      error: 'Не тот удар. Возвращаемся к кандидатам: шах, взятие, угроза.',
      win: 'Вот это темп! Комбинация собрана.',
      streak: 'Горячая серия: {streak} задач подряд. Не сбавляем темп!'
    }},
    { id: 'artur', name: 'Артур', avatar: '🧔', role: 'классик-позиционщик', color: '#4a77a0', rate: 0.95, pitch: 0.95,
      desc: 'Играл бы как Капабланка: сначала гармония, потом атака.', lines: {
      home: 'Начнём с простого: сильные поля, безопасный король, активные фигуры. Остальное приложится.',
      puzzle: 'Сначала спросите: на чьей стороне слабости? Атаковать нужно слабости, а не фигуры.',
      lesson: 'Каждая классическая партия — урок. Замечайте не ходы, а идеи за ними.',
      lessonQuiz: 'Позиция подскажет ход: закрытая — манёвры, открытая — темп.',
      analysis: 'Итог партии — структура. Куда встали пешки, там и план.',
      play: 'Ход {move}. Помните принцип: не ослабляйте то, что не можете защитить.',
      correct: 'Точно. Так играют сильные позиционные игроки.',
      error: 'Не спешите. Сначала укрепите своё, потом атакуйте чужое.',
      win: 'Хорошая партия: план был, и вы ему следовали.',
      streak: '{streak} задач подряд — дисциплина побеждает талант.'
    }},
    { id: 'maksim', name: 'Максим', avatar: '🧐', role: 'холодный аналитик', color: '#10b981', rate: 0.98, pitch: 0.9,
      desc: 'Только факты: считаем варианты и делаем выводы.', lines: {
      home: 'Разберём холодно и по фактам: что случилось в прошлый раз и что исправить сейчас.',
      puzzle: 'Считайте форсированные ходы первыми: шахи, взятия, угрозы. Это не совет — алгоритм.',
      lesson: 'Теория без практики не удерживается в памяти. Прошли — закрепили на доске.',
      lessonQuiz: 'Оцените кандидатов по критериям: материал, темп, безопасность короля.',
      analysis: 'Ошибка — это данные. Показываю, где именно терялась оценка.',
      play: 'Ход {move}. Проверка сделана? Шахи, взятия, угрозы — в этом порядке.',
      correct: 'Расчёт подтверждён. Минус сомнения.',
      error: 'Расчёт оборвался на полуходе раньше. Досчитайте вариант до конца.',
      win: 'Победа закономерна: точность выше, чем у соперника.',
      streak: '{streak} подряд. Стабильность — тоже статистика.'
    }},
    { id: 'ekaterina', name: 'Екатерина', avatar: '👩‍📖', role: 'внимательный наставник', color: '#e47a91', rate: 0.92, pitch: 1.1,
      desc: 'Разбирает ошибки бережно и помогает строить привычку.', lines: {
      home: 'Маленькая регулярная тренировка меняет игру сильнее редких марафонов.',
      puzzle: 'Если ответ не виден сразу, сначала спросите: какая фигура соперника без защиты?',
      lesson: 'Ошибаться здесь безопасно. Главное — заметить идею и повторить её.',
      lessonQuiz: 'Сначала остановитесь и назовите план соперника. Потом выбирайте свой ход.',
      analysis: 'Неудачный ход — это не ярлык. Это подсказка, что тренировать дальше.',
      play: 'Ход {move}. Спросите себя: что изменится на доске после него?',
      correct: 'Верно. Вы заметили важную деталь позиции.',
      error: 'Это полезная попытка. Давайте ещё раз внимательно посмотрим на защиту фигур.',
      win: 'Готово! Вы не просто нашли ход — вы закрепили навык.',
      streak: 'Уже {streak} задач в серии. Регулярность действительно работает.'
    }},
    { id: 'yulya', name: 'Юля', avatar: '🙋‍♀️', role: 'оптимистка-мотиватор', color: '#f0c545', rate: 1.0, pitch: 1.15,
      desc: 'Болеет за вас и превращает тренировку в игру.', lines: {
      home: 'Привет! Пара задач сегодня — и ты уже сильнее, чем вчера. Погнали!',
      puzzle: 'Не бойся ошибиться тут — тут ошибаются бесплатно! Ищи самый громкий ход.',
      lesson: 'Уроки — как уровни в игре: прошёл один, открылся следующий.',
      lessonQuiz: 'Ты знаешь больше, чем тебе кажется. Просто действуй шаг за шагом.',
      analysis: 'Ошибки — это опыт в упаковке. Распакуем и заберём пользу себе.',
      play: 'Ход {move}. Уверенно! Но одним глазом — на короля.',
      correct: 'Ах, красота! Вот это я понимаю, ход.',
      error: 'Эй, бывает! Даже гроссмейстеры такое зевают. Ещё разок?',
      win: 'Ух! Победа! Обязательно запомни эту партию.',
      streak: '{streak} подряд — это уже серия огня! 🔥'
    }}
  ];

  function current() {
    const id = Store.get().coach && Store.get().coach.id;
    return COACHES.find(c => c.id === id) || COACHES[0];
  }

  // Аватар с фото: пока photo.png нет в assets/coaches/<id>/, показывается эмодзи
  function avatarHtml(c, cls) {
    return `<span class="${cls || 'coach-avatar'}" style="--coach-color:${c.color}"><img src="assets/coaches/${c.id}/photo.png" alt="" onerror="this.parentNode.classList.add('no-photo')"><i>${c.avatar}</i></span>`;
  }

  function message(event, variables) {
    const c = current();
    let phrase = c.lines[event] || c.lines.home;
    Object.entries(variables || {}).forEach(([name, value]) => { phrase = phrase.replaceAll(`{${name}}`, String(value)); });
    return phrase;
  }

  function bubble(context, variables) {
    const c = current();
    return `<div class="coach-bubble" style="--coach-color:${c.color}">
      ${avatarHtml(c)}<div><b>${c.name}</b><span>${message(context, variables)}</span></div><button class="coach-speak" data-speak="${context}" aria-label="Озвучить реплику">🔊</button>
    </div>`;
  }

  function speak(context) {
    if (!Store.get().coach.voice || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const phrase = message(context);
    const utterance = new SpeechSynthesisUtterance(phrase);
    const selected = voices().find(v => v.name === Store.get().coach.voiceName);
    if (selected) utterance.voice = selected;
    const c = current();
    utterance.lang = 'ru-RU'; utterance.rate = c.rate; utterance.pitch = c.pitch;
    window.speechSynthesis.speak(utterance);
  }

  function voices() {
    if (!('speechSynthesis' in window)) return [];
    return window.speechSynthesis.getVoices().filter(v => /^ru(-|_)/i.test(v.lang));
  }

  function page(el) {
    const active = current().id;
    el.innerHTML = `<h2 style="margin:4px 0 4px">🧑‍🏫 Ваш тренер</h2>
      <p class="muted" style="margin-top:0">Шесть наставников — выберите характер и голос. Фото тренеров подхватываются из папок <b>assets/coaches/</b> (файл photo.png).</p>
      <div class="coach-grid">${COACHES.map(c => `<button class="coach-card ${c.id === active ? 'selected' : ''}" data-coach="${c.id}" style="--coach-color:${c.color}">
        ${avatarHtml(c, 'coach-card-avatar')}<span class="coach-card-copy"><b>${c.name}</b><small>${c.role}</small><em>${c.desc}</em></span>
        <span class="coach-check">${c.id === active ? '✓ Выбран' : 'Выбрать'}</span>
      </button>`).join('')}</div>
      <div class="card" style="margin-top:14px"><h3>Голос тренера</h3><div class="voice-toggle"><span>Озвучивать подсказки</span><button class="btn btn-sm ${Store.get().coach.voice ? 'btn-green' : ''}" id="voice-toggle">${Store.get().coach.voice ? 'Включён' : 'Выключен'}</button></div>${voices().length ? `<label class="voice-picker">Голос<select id="voice-select"><option value="">Лучший голос устройства</option>${voices().map(v => `<option value="${v.name}" ${Store.get().coach.voiceName === v.name ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label><button class="btn btn-outline btn-sm" id="voice-preview">▶ Прослушать</button>` : '<div class="muted" style="font-size:.8rem;margin-top:8px">Русский системный голос не найден. Установите голос в настройках устройства.</div>'}</div>
      <div class="card" style="margin-top:14px"><h3>Как тренирует каждый</h3>
      <div class="muted" style="line-height:1.6">Эмма и Екатерина объясняют спокойно, Илья гонит темп, Артур требует гармонии, Максим считает варианты, Юля болеет за вас. Реплики у всех свои — выберите того, с кем приятно заниматься.</div></div>`;
    el.querySelectorAll('[data-coach]').forEach(button => button.addEventListener('click', () => {
      Store.setCoach(button.dataset.coach); TG.tap(); page(el);
    }));
    el.querySelector('#voice-toggle').addEventListener('click', () => { Store.setCoachVoice(!Store.get().coach.voice); TG.tap(); page(el); });
    const select = el.querySelector('#voice-select');
    if (select) select.addEventListener('change', () => Store.setCoachVoiceName(select.value));
    const preview = el.querySelector('#voice-preview');
    if (preview) preview.addEventListener('click', () => { if (!Store.get().coach.voice) Store.setCoachVoice(true); speak('home'); });
  }

  document.addEventListener('click', (event) => { const button = event.target.closest('[data-speak]'); if (button) speak(button.dataset.speak); });

  return { page, bubble, current, all: COACHES, speak, message, avatarHtml };
})();
