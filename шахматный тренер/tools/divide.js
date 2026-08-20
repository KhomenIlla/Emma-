/* divide.js FEN DEPTH — печатает "uci count" для каждого корневого хода */
const Engine = require('../js/engine.js');
const [fen, depthArg] = process.argv.slice(2);
const depth = parseInt(depthArg, 10);
const e = new Engine(fen);
e.trackKeys = false;

function perft(engine, d) {
  if (d === 0) return 1;
  let nodes = 0;
  for (const m of engine.generateMoves()) {
    if (!engine.makeMove(m)) continue;
    nodes += d === 1 ? 1 : perft(engine, d - 1);
    engine.undoMove();
  }
  return nodes;
}

for (const m of e.legalMoves()) {
  const uci = e.moveToUci(m);
  e.makeMove(m);
  console.log(uci + ' ' + (depth > 1 ? perft(e, depth - 1) : 1));
  e.undoMove();
}
