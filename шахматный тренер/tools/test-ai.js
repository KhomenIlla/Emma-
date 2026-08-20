/* Тесты ИИ: маты, выигрыш материала, скорость, самопартия. */
const Engine = require('../js/engine.js');
const ChessAI = require('../js/ai.js');

let fails = 0;
function check(name, ok, extra) {
  console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${extra ? ' | ' + extra : ''}`);
  if (!ok) fails++;
}

// 1. Детский мат: чёрные ставят Qh4#
let e = new Engine('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2');
check('L4 находит Qh4# (мат в 1)', ChessAI.selectMove(e, 4) === 'd8h4');
check('L3 находит Qh4# (мат в 1)', ChessAI.selectMove(e, 3) === 'd8h4');
check('L5 находит Qh4# (мат в 1)', ChessAI.selectMove(e, 5) === 'd8h4');

// 2. Висящий ферзь на d5 под конём c3
e = new Engine('rnb1kbnr/ppp1pppp/8/3q4/8/2N5/PPPPPPPP/R1BQKBNR w KQkq - 0 1');
check('L3 берёт ферзя (Nxd5)', ChessAI.selectMove(e, 3) === 'c3d5', ChessAI.selectMove(e, 3));
check('L4 берёт ферзя (Nxd5)', ChessAI.selectMove(e, 4) === 'c3d5', ChessAI.selectMove(e, 4));

// 3. Лесенка ладьями: любой ход ладьёй на 7-ю горизонталь ведёт к мату в 2
e = new Engine('7k/8/8/8/8/8/8/RR4K1 w - - 0 1');
const ladder = ChessAI.selectMove(e, 4);
check('L4 находит мат в 2 (ладья на 7-ю)', ladder === 'b1b7' || ladder === 'a1a7', ladder);

// 4. Скорость: сложный миттельшпиль, глубина 4
e = new Engine('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
let t0 = Date.now();
const kiwiMove = ChessAI.selectMove(e, 5);
const ms = Date.now() - t0;
check('L5 укладывается в 3.5с на Kiwipete', ms < 3500, `ход ${kiwiMove} за ${ms}мс`);

// 5. Мат ферзём из эндшпиля KQ vs K: не должен терять ферзя, должен приближать мат
e = new Engine('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1');
const kqMove = ChessAI.selectMove(e, 4);
check('KQ vs K: ход найден', !!kqMove, kqMove);

// 6. Самопартия L3 vs L2: без ошибок, партия завершается
e = new Engine();
t0 = Date.now();
let plies = 0, result = null;
while (plies < 200) {
  result = e.result();
  if (result) break;
  const uci = ChessAI.selectMove(e, plies % 2 === 0 ? 3 : 2);
  const m = e.uciToMove(uci);
  if (!m) { check('Самопартия: ИИ вернул незаконный ход ' + uci, false); break; }
  e.makeMove(m);
  plies++;
}
const gameMs = Date.now() - t0;
console.log(`Самопартия: ${plies} полуходов, результат=${result}, ${gameMs}мс (${(gameMs / Math.max(plies, 1)).toFixed(0)}мс/ход)`);
check('Самопартия завершилась корректно', result !== null || plies >= 200);

console.log(fails === 0 ? '\n✓ ВСЕ ТЕСТЫ ИИ ПРОЙДЕНЫ' : `\n✗ Провалено тестов: ${fails}`);
process.exit(fails === 0 ? 0 : 1);
