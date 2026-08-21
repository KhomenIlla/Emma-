global.window = global;
require('../js/engine.js');
const ChessAI = require('../js/ai.js');
function playGame(hiWhite, hiLevel, loLevel) {
  const e = new Engine();
  let plies = 0;
  while (plies < 160) {
    if (e.result() !== null) {
      if (e.result() === 'draw') return 0.5;
      return e.result() === 'w' ? 1 : 0;
    }
    const lvl = (e.whiteToMove === hiWhite) ? hiLevel : loLevel;
    const mv = ChessAI.selectMove(e, lvl);
    if (!mv) return 0.5;
    e.makeMove(e.uciToMove(mv));
    plies++;
  }
  return 0.5;
}
let hi = 0;
for (const hiWhite of [true, false]) {
  const sc = playGame(hiWhite, 6, 4);
  const pts = hiWhite ? sc : 1 - sc;
  hi += pts;
  console.log(`L6 ${hiWhite ? 'белыми' : 'чёрными'} vs L4: ${pts === 1 ? 'победа' : pts === 0 ? 'поражение' : 'ничья'}`);
}
console.log(`L6 vs L4: ${hi}/2`);
