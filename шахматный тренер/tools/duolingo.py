# -*- coding: utf-8 -*-
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, path + ': anchor not found'
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('ok', path)

# задачи: решение — конфетти
patch('js/trainer.js',
      "    if (window.Achievements) Achievements.evaluate({ event: 'puzzle', hour: new Date().getHours() });",
      """    if (window.Achievements) Achievements.evaluate({ event: 'puzzle', hour: new Date().getHours() });
    if (window.Confetti) Confetti.burst(50);""")

# партия с ботом: победа — крупное конфетти
patch('js/play.js',
      "    if (outcome === 'win' || outcome === 'goal-win') { Sfx.success(); TG.success(); }",
      """    if (outcome === 'win' || outcome === 'goal-win') { Sfx.success(); TG.success(); if (window.Confetti) Confetti.burst(130); }""")

# онлайн: победа
patch('js/online.js',
      "    if (key === 'w') { Sfx.success(); TG.success(); opponentChat(randomOf(CHAT.lost)); }",
      """    if (key === 'w') { Sfx.success(); TG.success(); opponentChat(randomOf(CHAT.lost)); if (window.Confetti) Confetti.burst(130); }""")

# турнир: медаль
patch('js/tournament.js',
      "      if (myPos === 1 && !T.marked) { T.marked = true; Sfx.success(); }",
      """      if (myPos <= 3 && !T.marked) { T.marked = true; Sfx.success(); if (window.Confetti) Confetti.burst(160); }""")

# ачивка — золотой всплеск
patch('js/achievements.js',
      """    if (fresh.length) {
      queue.push(...fresh);
      next();
      Sfx.ding();
      TG.success();
    }""",
      """    if (fresh.length) {
      queue.push(...fresh);
      next();
      Sfx.ding();
      TG.success();
      if (window.Confetti) Confetti.burst(46, { colors: ['#ffc258', '#ffde9e', '#ffffff', '#885efc'] });
    }""")

# подключение скрипта + версии
s = io.open('index.html', encoding='utf-8').read()
assert 'confetti.js' not in s
s = s.replace('<script src="js/music.js?v=3"></script>',
              '<script src="js/confetti.js?v=1"></script>\n  <script src="js/music.js?v=3"></script>')
for o, n in [('css/style.css?v=19', 'css/style.css?v=20'), ('js/trainer.js?v=14', 'js/trainer.js?v=15'),
             ('js/play.js?v=17', 'js/play.js?v=18'), ('js/online.js?v=4', 'js/online.js?v=5'),
             ('js/tournament.js?v=1', 'js/tournament.js?v=2'), ('js/achievements.js?v=2', 'js/achievements.js?v=3')]:
    s = s.replace(o, n)
io.open('index.html', 'w', encoding='utf-8').write(s)
print('ok index.html')

s = io.open('sw.js', encoding='utf-8').read()
s = s.replace("'./js/music.js?v=3',", "'./js/confetti.js?v=1', './js/music.js?v=3',")
s = s.replace('css/style.css?v=19', 'css/style.css?v=20')
for o, n in [('js/trainer.js?v=14', 'js/trainer.js?v=15'), ('js/play.js?v=17', 'js/play.js?v=18'),
             ('js/online.js?v=4', 'js/online.js?v=5'), ('js/tournament.js?v=1', 'js/tournament.js?v=2'),
             ('js/achievements.js?v=2', 'js/achievements.js?v=3'), ('chess-trainer-v44', 'chess-trainer-v45')]:
    s = s.replace(o, n)
io.open('sw.js', 'w', encoding='utf-8').write(s)
print('ok sw.js')
