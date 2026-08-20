/* Единая Elo-модель задач. K понижается с опытом, поэтому рейтинг стабилизируется. */
window.PuzzleRating = (function () {
  'use strict';
  function expected(player, puzzle) { return 1 / (1 + Math.pow(10, (puzzle - player) / 400)); }
  function delta(player, puzzle, solved, games = 0) {
    const k = games < 30 ? 32 : games < 150 ? 24 : 16;
    return Math.round(k * ((solved ? 1 : 0) - expected(player, puzzle)));
  }
  return { expected, delta };
})();
