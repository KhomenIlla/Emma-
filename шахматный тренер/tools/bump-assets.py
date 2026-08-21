# -*- coding: utf-8 -*-
import io, re

p = 'sw.js'
s = io.open(p, encoding='utf-8').read()

pieces = []
for set_dir in ['neowood', 'glass']:
    for c in 'wb wk wn wp wq wr bb bk bn bp bq br'.split():
        pieces.append(f"'./assets/pieces/{set_dir}/{c}.png'")
add = ["'./assets/sounds/tenseconds.mp3'", "'./assets/boards/brown.png'", "'./assets/boards/blue.png'", "'./assets/boards/marble.jpg'"] + pieces
anchor = "'./assets/icon-512.png',"
assert anchor in s
s = s.replace(anchor, anchor + '\n  ' + ', '.join(add) + ',', 1)

for old, new in [('js/board.js?v=12', 'js/board.js?v=13'), ('js/clock.js?v=1', 'js/clock.js?v=2'),
                 ('js/online.js?v=2', 'js/online.js?v=3'), ('js/stats.js?v=6', 'js/stats.js?v=7'),
                 ('chess-trainer-v37', 'chess-trainer-v38')]:
    s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8').write(s)

# index.html тоже бамп
p = 'index.html'
s = io.open(p, encoding='utf-8').read()
for old, new in [('js/board.js?v=12', 'js/board.js?v=13'), ('js/clock.js?v=1', 'js/clock.js?v=2'),
                 ('js/online.js?v=2', 'js/online.js?v=3'), ('js/stats.js?v=6', 'js/stats.js?v=7')]:
    s = s.replace(old, new)
io.open(p, 'w', encoding='utf-8').write(s)
print('versions ok')
