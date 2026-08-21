# -*- coding: utf-8 -*-
# Подключает Coach.pick() в игру: приветствие, комментарии ходов, зевки, возврат, итоги
import io

p = 'js/play.js'
s = io.open(p, encoding='utf-8').read()

# 1) Приветствие в начале партии
s = s.replace("    Sfx.gameStart();",
"""    Sfx.gameStart();
    if (opponent) setTimeout(() => coachSay(Coach.pick('start', game.bot.id)), 600);""")

# 2) Комментарии ходов по категориям (вместо жёстких строк)
old_comment = """  function commentGoodMove(m, san, loss) {
    let text;
    if (m.flags === Engine.F_KCASTLE || m.flags === Engine.F_QCASTLE) text = 'Рокировка — король в безопасности. Хорошая основа для атаки.';
    else if (m.promo) text = 'Пешка прошла в ферзи! Теперь реализуйте перевес.';
    else if (loss <= 50) text = ['Отличный ход!', 'Точно в цель!', 'Сильный ход!'][Math.floor(Math.random() * 3)];
    else if (loss <= 150) text = 'Хороший ход, но есть варианты получше.';
    else text = 'Есть варианты получше — присмотритесь к позиции ещё раз.';
    coachSay(text);
  }"""
new_comment = """  function commentGoodMove(m, san, loss) {
    const botId = game.bot && game.bot.id;
    let cat;
    if (m.flags === Engine.F_KCASTLE || m.flags === Engine.F_QCASTLE) cat = 'castle';
    else if (m.promo) cat = 'excellent';
    else if (loss <= 50) {
      const isCheck = engine.inCheck();
      cat = m.captured && Math.random() < 0.6 ? 'capture' : isCheck ? 'check' : 'excellent';
    }
    else if (loss <= 150) cat = 'good';
    else cat = 'inaccuracy';
    coachSay(Coach.pick(cat, botId));
  }"""
assert old_comment in s
s = s.replace(old_comment, new_comment)

# 3) Зевок 1-го уровня: фраза-предупреждение + инструкция
s = s.replace("""    if (tier === 1) {
      coachSay(`Давайте поищем более оптимальные варианты. Красная стрелка — чем ответит соперник. Можно вернуть ход и попробовать снова.`, true);
      return;
    }""",
"""    if (tier === 1) {
      coachSay(`${Coach.pick('blunder', game.bot.id)} Красная стрелка — чем ответит соперник. Можно вернуть ход и попробовать снова.`, true);
      return;
    }""")

# 4) Возврат хода — реплика вместо константы
s = s.replace("    coachSay('Ход возвращён. Вспомните подсказку и попробуйте другой вариант.');",
              "    coachSay(Coach.pick('takeback', game.bot && game.bot.id));")

# 5) Итог партии: реплика тренера в модалке
s = s.replace("""    const root = document.getElementById('modal-root');
    const deltaHtml =""",
"""    const outcomeLine = outcomeKey === 'w' ? Coach.pick('win', game.bot.id)
      : outcomeKey === 'l' ? Coach.pick('loss', game.bot.id)
      : outcomeKey ? Coach.pick('draw', game.bot.id) : '';
    const root = document.getElementById('modal-root');
    const deltaHtml =""")
s = s.replace("""            <div class="elo-badge"><small>${game.bot.name}</small><b>${game.botElo}</b></div>
          </div>""",
"""            <div class="elo-badge"><small>${game.bot.name}</small><b>${game.botElo}</b></div>
          </div>
          ${outcomeLine ? `<div class="muted" style="font-size:.84rem;margin:-6px 0 12px">💬 ${outcomeLine}</div>` : ''}""")

io.open(p, 'w', encoding='utf-8').write(s)
print('play.js connected')
