/* Чанкование задач: валидация движком → чанки по 200 рейтинга → manifest.
   Вход: tools/tmp/puzzles_selected.json, выход: js/data/puzzles/*.json */
global.window = global;
require('../js/engine.js');
const fs = require('fs'), path = require('path');

const rows = JSON.parse(fs.readFileSync(path.join(__dirname, 'tmp/puzzles_selected.json'), 'utf8'));
const DIR = path.join(__dirname, '../js/data/puzzles');
const byChunk = {};
let dropped = 0, kept = 0;

for (const r of rows) {
  const e = new Engine(r.fen);
  const moves = r.moves.split(' ');
  let ok = true;
  for (let i = 0; i < moves.length; i++) {
    const m = e.uciToMove(moves[i]);
    if (!m) { ok = false; break; }
    e.makeMove(m);
  }
  // матовые темы должны кончаться матом
  if (ok && r.t.startsWith('mate')) {
    ok = e.inCheck() && e.legalMoves().length === 0;
  }
  if (!ok) { dropped++; continue; }
  kept++;
  const id = Math.floor(r.r / 200) * 200;
    const bucket = byChunk[id] || (byChunk[id] = []);
  bucket.push({ id: 'v2-' + id + '-' + bucket.length, fen: r.fen, moves: r.moves, r: r.r, t: r.t });
}

const chunks = [];
for (const id of Object.keys(byChunk).map(Number).sort((a, b) => a - b)) {
  const list = byChunk[id];
  const file = `js/data/puzzles/puzzles-${id}.json`;
  fs.writeFileSync(path.join(__dirname, '..', file), JSON.stringify(list));
  chunks.push({ id: String(id), min: id, max: id + 199, count: list.length, file });
}
fs.writeFileSync(path.join(DIR, 'manifest.json'), JSON.stringify({ version: 2, chunks }));
const totalKb = chunks.reduce((a, c) => a + fs.statSync(path.join(__dirname, '..', c.file)).size, 0);
console.log(`оставлено: ${kept}, отброшено: ${dropped}, чанков: ${chunks.length}, всего: ${(totalKb / 1024).toFixed(0)} КБ`);
