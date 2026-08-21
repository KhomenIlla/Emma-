# -*- coding: utf-8 -*-
# Добавляет новые уроки в js/data/lessons.js (идемпотентно: по маркерам)
import io

p = 'js/data/lessons.js'
s = io.open(p, encoding='utf-8').read()
changed = False

AZB = "  // ============================== АЗБУКА =============================="
MAT = "  // ============================== МАТОВЫЕ СЕТИ =============================="

o45 = """      { id: 'o4', title: 'Против 1.d4: Ферзевый гамбит', steps: [
        { type: 'text', title: 'Надёжный ответ на ферзевую пешку', body: 'На 1.d4 надёжно играть 1...d5 и после 2.c4 поставить e7-e6. Это Ферзевый гамбит: чёрные получают крепкий центр и быстрое развитие.', fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1' },
        { type: 'quiz', fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1', userWhite: false, task: 'Займите центр: d7-d5', ok: 'Верно! Белым придётся решать, что делать с напряжением в центре.', expect: ['d7d5'], reply: ['c2c4'] },
        { type: 'quiz', fen: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2', userWhite: false, task: 'Поддержите d5 и откройте слона: e7-e6', ok: 'Отлично. Дальше - Nf6, Be7 и рокировка.', expect: ['e7e6'], reply: ['b1c3'] }
      ]},
      { id: 'o5', title: 'Что такое гамбит', steps: [
        { type: 'text', title: 'Жертва ради темпа', body: 'Гамбит - это жертва пешки (иногда фигуры) ради развития и инициативы. Королевский гамбит: 1.e4 e5 2.f4! - белые предлагают пешку, чтобы вскрыть центр и линии.', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' },
        { type: 'quiz', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', task: 'Предложите гамбит: f2-f4', ok: 'Чёрные могут взять e5xf4 - тогда у белых открытая линия f и быстрое развитие.', expect: ['f2f4'], reply: ['e5f4'] },
        { type: 'text', title: 'Правило гамбита', body: 'Принимать жертву необязательно. Помните: две фигуры в игре дороже пешки. Если соперник не доказал ошибочность гамбита - развитие окупает жертву.', fen: 'rnbqkbnr/pppp1p1p/8/8/5p2/8/PPPPP1PP/RNBQKBNR w KQkq - 0 3' }
      ]},
"""

t56 = """      { id: 't5', title: 'Отвлечение', steps: [
        { type: 'text', title: 'Убери защитника', body: 'Отвлечение - фигура принуждается встать или уйти с важного поля. В примере ферзь чёрных d8 защищён ладьёй a8: уберём обоих.', fen: '4k3/r2q4/8/8/8/8/8/R2QK3 w - - 0 1' },
        { type: 'quiz', fen: '4k3/r2q4/8/8/8/8/8/R2QK3 w - - 0 1', task: 'Отвлеките: Qxd8+!', ok: 'Ладья вынуждена взять - и сама попадает под удар.', expect: ['d1d8'], reply: ['a8d8'] },
        { type: 'quiz', fen: '4k3/3r4/8/8/8/8/8/R3K3 w - - 0 2', task: 'Заберите ладью: Rxa8+', ok: 'Ферзь за ферзя, но ладья выиграна - отвлечение сработало.', expect: ['a1a8'], reply: [] }
      ]},
      { id: 't6', title: 'Двойной удар ферзём', steps: [
        { type: 'text', title: 'Одним ходом - две цели', body: 'Ферзь бьёт сразу в двух направлениях. Найдите ход, который даёт шах королю e8 и одновременно атакует ладью a8.', fen: '4k3/r7/8/8/8/8/6Q1/4K3 w - - 0 1' },
        { type: 'quiz', fen: '4k3/r7/8/8/8/8/6Q1/4K3 w - - 0 1', task: 'Шах + атака ладьи: Qe4+!', ok: 'Король вынужден уйти - и ладья a8 теряется.', expect: ['g2e4'], reply: ['e8d7'] },
        { type: 'quiz', fen: '3k4/r7/8/8/8/8/8/4K3 w - - 0 2', task: 'Заберите ладью: Qxa8', ok: 'Двойной удар принёс целую ладью.', expect: ['e4a8'], reply: [] }
      ]},
"""

e45 = """      { id: 'e4', title: 'Оппозиция королей', steps: [
        { type: 'text', title: 'Король против короля', body: 'В пешечных окончаниях всё решает оппозиция: короли друг напротив друга с одним полем между ними. Ходящий в оппозиции соперника заставляет его уступить дорогу.', fen: '8/4k3/8/3K4/8/8/8/8 w - - 0 1' },
        { type: 'quiz', fen: '8/4k3/8/3K4/8/8/8/8 w - - 0 1', task: 'Займите оппозицию: Kd6', ok: 'Короли встали лицом к лицу. Чёрные вынуждены уступить.', expect: ['d5d6'], reply: ['e7d7'] }
      ]},
      { id: 'e5', title: 'Пешечный прорыв', steps: [
        { type: 'text', title: 'Когда короли далеко', body: 'Если король не успевает к пешкам, спасает прорыв: пешка жертвуется, чтобы соседка прошла в ферзи. Белые пешки f5, g5, h5 против f7, g7, h7.', fen: '8/5ppp/8/5PPP/8/8/8/K6k w - - 0 1' },
        { type: 'quiz', fen: '8/5ppp/8/5PPP/8/8/8/K6k w - - 0 1', task: 'Начните прорыв: g5-g6!', ok: 'Пешка f7 вынуждена взять - дорога h-пешке открыта.', expect: ['g5g6'], reply: ['f7g6'] },
        { type: 'quiz', fen: '8/6p1/8/5P1P/8/8/8/K6k w - - 0 2', task: 'Продолжайте: h5-h6!', ok: 'Пешка неудержимо идёт в ферзи - прорыв удался.', expect: ['h5h6'], reply: [] }
      ]},
"""

middle = """  // ============================== МИТТЕЛЬШПИЛЬ ==============================
  {
    id: 'middlegame', title: 'Миттельшпиль', ico: '⚔️', desc: 'Слабые поля, форпосты и атака на короля - планы середины партии',
    lessons: [
      { id: 'mg1', title: 'Слабые поля и форпосты', steps: [
        { type: 'text', title: 'Поля, которые никто не защищает', body: 'Слабое поле - поле, которое не может быть защищено пешкой. Конь на таком поле - форпост: его нельзя прогнать. У чёрных слабое d5: пешка e6 уже ушла вперёд и не контролирует его.', fen: 'rnbqk2r/pppp1ppp/4pn2/3p1bB1/3P4/2N2N2/PPP1PPPP/R2QKB1R w KQkq - 5 5' },
        { type: 'quiz', fen: 'rnbqk2r/pppp1ppp/4pn2/3p1bB1/3P4/2N2N2/PPP1PPPP/R2QKB1R w KQkq - 5 5', task: 'Займите форпост: Nd5!', ok: 'Конь давит на e7 и c7. Чёрные меняют коня - и пешка e4 занимает центр.', expect: ['c3d5'], reply: ['e6d5'] },
        { type: 'text', title: 'Как искать слабые поля', body: 'Смотрите, куда не могут походить пешки соперника. Форпост + фигура на нём = устойчивое давление на позицию.', fen: 'rnbqk2r/ppp2ppp/4pn2/3pPbB1/3P4/5N2/PPP2PPP/R2QKB1R b KQkq - 0 6' }
      ]},
      { id: 'mg2', title: 'Атака на пункт h7', steps: [
        { type: 'text', title: 'Классическая связка', body: 'Ферзь на h5 и слон на d3 вместе смотрят на пешку h7 - самое слабое место лагеря короля. Если h7 защищена только королём - взятие решает игру.', fen: 'r1bq1r1k/pppp1ppp/2n5/7Q/8/3B4/PPPPPPPP/R1B2RK1 w - - 8 7' },
        { type: 'quiz', fen: 'r1bq1r1k/pppp1ppp/2n5/7Q/8/3B4/PPPPPPPP/R1B2RK1 w - - 8 7', task: 'Qxh7# - заберите пешку с матом!', ok: 'Ферзь защищён слоном d3: король не может взять, а g8 и g7 перекрыты. Мат!', expect: ['h5h7'], reply: [], mate: true }
      ]}
    ]
  },
"""

def insert_before(marker, block):
    global s, changed
    if block.strip() and marker in s and ("id: 'o4'" not in block or "id: 'o4'" not in s.split(marker)[0][-3000:]):
        pass
    if marker in s and not already(block):
        s = s.replace(marker, block + marker, 1)
        changed = True

def already(block):
    key = block.strip().split('\n')[0][:80]
    return key in s

# o4/o5: конец курса openings — перед АЗБУКОЙ стоит "    ]\n  },\n" + AZB; вставим o45 после o3.
# Надёжнее: вставить o45 прямо перед закрывающей последнего урока курса openings — по маркеру АЗБУКА,
# но o45 должен быть ВНУТРИ курса: заменим "    ]\n  },\n" + AZB на o45 + тем же.
azb_block = "    ]\n  },\n" + AZB
if azb_block in s and "id: 'o4'" not in s:
    s = s.replace(azb_block, o45 + "    ]\n  },\n" + AZB, 1)
    changed = True

mat_block = "    ]\n  },\n" + MAT
if mat_block in s and "id: 't5'" not in s:
    s = s.replace(mat_block, t56 + "    ]\n  },\n" + MAT, 1)
    changed = True

if "id: 'middlegame'" not in s:
    s = s.replace(MAT, middle + MAT, 1)
    changed = True

# e4/e5 в курс endgame — перед уроком e3
if "id: 'e4'" not in s:
    s = s.replace("      { id: 'e3', title: 'Мат ладьёй',", e45 + "      { id: 'e3', title: 'Мат ладьёй',", 1)
    changed = True

io.open(p, 'w', encoding='utf-8').write(s)
print('changed:', changed)
