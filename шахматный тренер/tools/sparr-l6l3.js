global.window = global;
require('../js/engine.js');
const ChessAI = require('../js/ai.js');
function playGame(hiWhite) {
  const e = new Engine();
  let plies = 0;
  while (plies < 160) {
    if (e.result() !== null) {
      if (e.result() === 'draw') return 0.5;
      return e.result() === 'w' ? 1 : 0;
    }
    const lvl = (e.whiteToMove === hiWhite) ? 6 : 3;
    const mv = ChessAI.selectMove(e, lvl);
    if (!mv) return 0.5;
    e.makeMove(e.uciToMove(mv));
    plies++;
  }
  return 0.5;
}
let hi = 0;
for (const hiWhite of [true, false]) {
  const sc = playGame(hiWhite);
  const pts = hiWhite ? sc : 1 - sc;
  hi += pts;
  console.log(`L6 ${hiWhite ? 'белыми' : 'чёрными'} vs L3: ${pts === 1 ? 'победа' : pts === 0 ? 'поражение' : 'ничья'}`);
}
console.log(`L6 vs L3: ${hi}/2`);
