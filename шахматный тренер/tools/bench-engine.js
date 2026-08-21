/* Бенчмарк движка: скорость, тактика, спарринг НОВОЙ оценки против СТАРОЙ. */
global.window = global;
require('../js/engine.js');
const ChessAI = require('../js/ai.js');

const MIDDLEGAME = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 6 5';
const KIWIPETE = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';

// 1) Скорость
for (const [name, fen] of [['итальянская', MIDDLEGAME], ['kiwipete', KIWIPETE]]) {
  for (const depth of [4, 5]) {
    const e = new Engine(fen);
    const ai = new ChessAI.AI(e);
    ai.nodes = 0; ai.deadline = Date.now() + 120000; ai.aborted = false;
    const t0 = Date.now();
    let best = -Infinity;
    for (const m of ai.orderMoves(e.legalMoves().slice(), null, 0)) {
      if (!e.makeMove(m)) continue;
      const s = -ai.negamax(depth - 1, -Infinity, Infinity, 1);
      e.undoMove();
      if (s > best) best = s;
    }
    const ms = Date.now() - t0;
    console.log(`${name} d${depth}: ${ms}мс, ${ai.nodes} узлов, ${Math.round(ai.nodes / Math.max(1, ms))}k NPS`);
  }
}

// 2) Тактика (лучший ход по deep-поиску)
const TACTICS = [
  { name: 'вилка конём', fen: '3k4/5ppp/3N4/r7/8/8/8/6K1 w - - 0 1', expectIncludes: ['d6b7'] },
  { name: 'мат в 1', fen: 'rnbqkbnr/pppp1ppp/8/4p3/5PP1/8/PPPPP2P/RNBQKBNR b KQkq - 0 2', expectIncludes: ['d8h4'] },
  { name: 'висячая ладья', fen: '6k1/5ppp/8/8/8/8/5PPP/2R3K1 b - - 0 1', expectIncludes: [] },
];
for (const t of TACTICS) {
  const mv = ChessAI.selectMove(new Engine(t.fen), 5);
  const ok = !t.expectIncludes.length || t.expectIncludes.includes(mv);
  console.log(`${ok ? 'OK ' : 'FAIL'} ${t.name}: ${mv}`);
}

// 3) Спарринг: структура ON vs OFF (глубина 3, 10 партий, фиксированные дебюты)
function playGame(newEvalWhite, startFen) {
  const e = new Engine(startFen);
  let plies = 0;
  while (plies < 120) {
    const res = e.result();
    if (res !== null) {
      if (res === 'draw') return 0.5;
      return res === 'w' ? 1 : 0;
    }
    ChessAI.evalConfig.structure = (e.whiteToMove === newEvalWhite);
    const mv = ChessAI.selectMove(e, 3);
    if (!mv) return e.inCheck() ? (e.whiteToMove === newEvalWhite ? 0 : 1) : 0.5;
    e.makeMove(e.uciToMove(mv));
    plies++;
  }
  return 0.5;
}
const STARTS = [
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  MIDDLEGAME,
  KIWIPETE,
  'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PPP2PPP/R1BQ1RK1 w - - 0 9',
];
let newScore = 0, games = 0;
for (const fen of STARTS) {
  for (const newWhite of [true, false]) {
    ChessAI.evalConfig.structure = true;
    const sc = playGame(newWhite, fen);
    const asWhite = newWhite ? sc : 1 - sc;
    const asBlack = newWhite ? 1 - sc : sc;
    newScore += (newWhite ? sc : 1 - sc);
    games++;
    console.log(`партия ${games}: новый ${newWhite ? 'белыми' : 'чёрными'} → ${newWhite ? (sc === 1 ? 'победа' : sc === 0 ? 'поражение' : 'ничья') : (1 - sc === 1 ? 'победа' : 1 - sc === 0 ? 'поражение' : 'ничья')}`);
  }
}
console.log(`\nНовая оценка: ${newScore}/${games} (${Math.round(newScore / games * 100)}%)`);
