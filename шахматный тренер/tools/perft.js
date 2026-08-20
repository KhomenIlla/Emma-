/* Perft-тесты генератора ходов: сравнение с эталонными значениями. */
const Engine = require('../js/engine.js');

const tests = [
  { name: 'Стартовая позиция', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    depths: [20, 400, 8902, 197281] },
  { name: 'Kiwipete', fen: 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1',
    depths: [48, 2039, 97862, 4085603] },
  { name: 'Позиция 3 (эндшпиль, прохода)', fen: '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
    depths: [14, 191, 2812, 43238, 674624] },
  { name: 'Позиция 4 (продвижения)', fen: 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1',
    depths: [6, 264, 9467, 422333] },
  { name: 'Позиция 5', fen: 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8',
    depths: [44, 1486, 62379, 2103487] },
  { name: 'Позиция 6', fen: 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10',
    depths: [46, 2079, 89890] },
];

function perft(engine, depth) {
  if (depth === 0) return 1;
  let nodes = 0;
  const moves = engine.generateMoves();
  for (const m of moves) {
    if (!engine.makeMove(m)) continue;
    nodes += depth === 1 ? 1 : perft(engine, depth - 1);
    engine.undoMove();
  }
  return nodes;
}

let allOk = true;
const t0 = Date.now();
for (const t of tests) {
  const e = new Engine(t.fen);
  e.trackKeys = false;
  for (let d = 1; d <= t.depths.length; d++) {
    const expected = t.depths[d - 1];
    const got = perft(e, d);
    const ok = got === expected;
    if (!ok) allOk = false;
    console.log(`${ok ? 'OK ' : 'FAIL'} ${t.name} d${d}: ${got}${ok ? '' : ' (ожидалось ' + expected + ')'}`);
    if (!ok) break;
  }
}
console.log(`\n${allOk ? '✓ ВСЕ PERFT-ТЕСТЫ ПРОЙДЕНЫ' : '✗ ЕСТЬ ОШИБКИ'} за ${((Date.now() - t0) / 1000).toFixed(1)}с`);

// Дополнительные проверки SAN и FEN
const e2 = new Engine();
const checks = [
  ['e2e4', 'e4'], ['d2d4', 'd4'], ['g1f3', 'Nf3'], ['b1c3', 'Nc3'],
];
for (const [uci, san] of checks) {
  const m = e2.uciToMove(uci);
  const got = e2.moveToSan(m);
  e2.makeMove(m);
  if (got !== san) { console.log(`FAIL SAN: ${uci} → ${got}, ожидалось ${san}`); allOk = false; }
  e2.undoMove();
}
// Рокировка в SAN
const e3 = new Engine('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1');
for (const uci of ['e1g1', 'e1c1']) {
  const m = e3.uciToMove(uci);
  const san = e3.moveToSan(m);
  e3.makeMove(m); e3.undoMove();
  console.log(`SAN ${uci} → ${san}`);
}
// Мат и шах в SAN: детский мат
const e4 = new Engine();
for (const uci of ['f2f3', 'e7e5', 'g2g4', 'd8h4']) {
  e4.makeMove(e4.uciToMove(uci));
}
console.log('Детский мат: result=' + e4.result() + ', isCheckmate=' + e4.isCheckmate());

module.exports = { perft };
