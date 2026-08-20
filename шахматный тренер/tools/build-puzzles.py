# build-puzzles.py — читает частичный lichess puzzle DB, фильтрует и выбирает сбалансированный набор задач.
# Выход: tools/tmp/puzzles_selected.json
import zstandard, csv, io, json, sys

THEME_PRIORITY = [
    ('mateIn1', 'mate1'), ('mateIn2', 'mate2'), ('mateIn3', 'mate3'),
    ('doubleCheck', 'doublecheck'),
    ('fork', 'fork'), ('pin', 'pin'), ('skewer', 'skewer'),
    ('discoveredAttack', 'discovered'),
    ('hangingPiece', 'hanging'), ('trappedPiece', 'trapped'),
    ('deflection', 'deflection'), ('attraction', 'attraction'),
    ('sacrifice', 'sacrifice'), ('overload', 'overload'),
    ('interference', 'interference'), ('quietMove', 'quiet'),
]
PRIORITY_KEYS = [k for k, _ in THEME_PRIORITY]
THEME_MAP = dict(THEME_PRIORITY)

# Целевое число задач на (тему, рейтинг-корзину)
CAPS = {
    'mate1': 14, 'mate2': 18, 'mate3': 12, 'doublecheck': 6,
    'fork': 14, 'pin': 12, 'skewer': 10, 'discovered': 10,
    'hanging': 12, 'trapped': 6, 'deflection': 8, 'attraction': 8,
    'sacrifice': 8, 'overload': 6, 'interference': 6, 'quiet': 6,
}
BUCKETS = [(500, 800), (800, 1100), (1100, 1400), (1400, 1700), (1700, 2000), (2000, 2400)]

def bucket_of(rating):
    for lo, hi in BUCKETS:
        if lo <= rating < hi:
            return (lo, hi)
    return None

def main():
    dctx = zstandard.ZstdDecompressor()
    reader = dctx.stream_reader(open('tools/tmp/puzzles_part.zst', 'rb'))
    text = io.TextIOWrapper(reader, encoding='utf-8', errors='replace')

    selected = {}  # (theme, bucket) -> list
    counts = {}
    total = 0
    scanned = 0
    try:
        rdr = csv.reader(text)
        header = next(rdr)
        assert header[:4] == ['PuzzleId', 'FEN', 'Moves', 'Rating'], header
        for row in rdr:
            scanned += 1
            if scanned > 600000:
                break
            try:
                fen, moves, rating, rd, popularity, nbplays = row[1], row[2], int(row[3]), int(row[4]), int(row[5]), int(row[6])
                themes = row[7].split(' ')
            except (IndexError, ValueError):
                continue
            if rating < 500 or rating >= 2400 or rd > 110:
                continue
            if popularity < 75 or nbplays < 400:
                continue
            # основная тема по приоритету
            theme = None
            for k in PRIORITY_KEYS:
                if k in themes:
                    theme = THEME_MAP[k]
                    break
            if not theme:
                continue
            # только «чистые» тактические задачи: без пометки master и т.п. — ок
            b = bucket_of(rating)
            if not b:
                continue
            key = (theme, b)
            lst = selected.setdefault(key, [])
            if len(lst) >= CAPS[theme]:
                continue
            lst.append({
                'fen': fen, 'moves': moves, 'r': rating, 'p': popularity,
                't': theme,
            })
    except (zstandard.ZstdError, EOFError, OSError) as e:
        print('конец потока:', e)

    out, total = [], 0
    for key, lst in sorted(selected.items()):
        # внутри корзины — самые популярные
        lst.sort(key=lambda x: -x['p'])
        out.extend(lst)
        total += len(lst)
        counts[f'{key[0]} {key[1][0]}-{key[1][1]}'] = len(lst)
    print(f'просмотрено строк: {scanned}, выбрано: {total}')
    for k, v in sorted(counts.items()):
        print(f'  {k}: {v}')
    json.dump(out, open('tools/tmp/puzzles_selected.json', 'w'), ensure_ascii=False)

if __name__ == '__main__':
    main()
