# -*- coding: utf-8 -*-
import io, re

# stats.js: чипы фигур — палитры вместо удалённых наборов
p = 'js/stats.js'
s = io.open(p, encoding='utf-8').read()
old = """            <button class="chip ${(s.settings.pieces || 'classic') === 'classic' ? 'sel' : ''}" data-p="classic">Классика</button>
            <button class="chip ${s.settings.pieces === 'neowood' ? 'sel' : ''}" data-p="neowood">Дерево</button>
            <button class="chip ${s.settings.pieces === 'glass' ? 'sel' : ''}" data-p="glass">Стекло</button>
            <button class="chip ${s.settings.pieces === 'unicode' ? 'sel' : ''}" data-p="unicode">Юникод</button>
            <button class="chip ${s.settings.pieces === 'custom' ? 'sel' : ''}" data-p="custom">Кастом</button>"""
new = """            <button class="chip ${(s.settings.pieces || 'classic') === 'classic' ? 'sel' : ''}" data-p="classic">Классика</button>
            <button class="chip ${s.settings.pieces === 'ivory' ? 'sel' : ''}" data-p="ivory">Слоновая кость</button>
            <button class="chip ${s.settings.pieces === 'contrast' ? 'sel' : ''}" data-p="contrast">Контраст</button>
            <button class="chip ${s.settings.pieces === 'unicode' ? 'sel' : ''}" data-p="unicode">Юникод</button>
            <button class="chip ${s.settings.pieces === 'custom' ? 'sel' : ''}" data-p="custom">Кастом</button>"""
assert old in s
s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8').write(s)
print('stats ok')

# sw.js: убрать neowood/glass/tenseconds, бампы
p = 'sw.js'
s = io.open(p, encoding='utf-8').read()
s = re.sub(r",?\s*'\./assets/pieces/(?:neowood|glass)/[^']+'", '', s)
s = s.replace(" './assets/sounds/tenseconds.mp3',", '')
s = s.replace("'./assets/icon-512.png',\n\n,", "'./assets/icon-512.png',")  # защита от двойных запятых
s = s.replace(',,', ',').replace(', ,', ',')
for o, n in [('js/pieces.js?v=1', 'js/pieces.js?v=2'), ('js/board.js?v=13', 'js/board.js?v=14'),
             ('js/stats.js?v=9', 'js/stats.js?v=10'), ('chess-trainer-v43', 'chess-trainer-v44')]:
    s = s.replace(o, n)
io.open(p, 'w', encoding='utf-8').write(s)
print('sw ok')

p = 'index.html'
s = io.open(p, encoding='utf-8').read()
for o, n in [('js/pieces.js?v=1', 'js/pieces.js?v=2'), ('js/board.js?v=13', 'js/board.js?v=14'), ('js/stats.js?v=9', 'js/stats.js?v=10')]:
    s = s.replace(o, n)
io.open(p, 'w', encoding='utf-8').write(s)
print('index ok')
