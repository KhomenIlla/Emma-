# debug_perft.py — рекурсивно ищет первую позицию, где JS-движок расходится с python-chess
import chess, subprocess, sys

def js_divide(fen, depth):
    out = subprocess.run(
        ['node', 'tools/divide.js', fen, str(depth)],
        capture_output=True, text=True, timeout=300, shell=True
    ).stdout
    res = {}
    for line in out.strip().splitlines():
        parts = line.split()
        if len(parts) == 2:
            res[parts[0]] = int(parts[1])
    return res

def py_divide(fen, depth):
    res = {}
    b = chess.Board(fen)
    for m in b.legal_moves:
        b.push(m)
        res[m.uci()] = 1 if depth <= 1 else perft_py(b, depth - 1)
        b.pop()
    return res

def perft_py(b, d):
    if d == 0:
        return 1
    n = 0
    for m in b.legal_moves:
        b.push(m)
        n += perft_py(b, d - 1)
        b.pop()
    return n

def drill(fen, depth):
    js, py = js_divide(fen, depth), py_divide(fen, depth)
    if js == py:
        return None
    # ходы, где расходится количество
    all_moves = sorted(set(js) | set(py))
    bad = [u for u in all_moves if js.get(u, -1) != py.get(u, -1)]
    # сначала ходы, которых нет в js (пропущенные) — сразу диагностика
    missing = [u for u in bad if u not in js]
    extra = [u for u in bad if u in js]
    for u in bad:
        print(f"расхождение на {u}: js={js.get(u,'НЕТ')} py={py.get(u,'НЕТ')} | fen={fen} depth={depth}")
    if missing:
        print(f"!!! ПРОПУЩЕННЫЕ ХОДЫ в js: {missing} (fen={fen})")
        # показать все легальные ходы по python-chess vs js
        print('py ходы:', sorted(py.keys()))
        print('js ходы:', sorted(js.keys()))
        return fen
    if depth > 1:
        u = extra[0]
        b = chess.Board(fen); b.push(chess.Move.from_uci(u))
        return drill(b.fen(), depth - 1)
    return fen

cases = [
    ('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3),
    ('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3),
    ('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 4),
]
for fen, d in cases:
    print('=' * 60)
    r = drill(fen, d)
    if r:
        print('ПРОБЛЕМНАЯ ПОЗИЦИЯ:', r)
        b = chess.Board(r)
        print('легальные ходы py:', [m.uci() for m in b.legal_moves])
        break
