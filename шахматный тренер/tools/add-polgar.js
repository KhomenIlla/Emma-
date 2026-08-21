/* Полгар → задачи «мат в 1»: парсим PGN, берём одноходовые задачи,
   проверяем мат движком, дописываем в чанки 400/600. */
global.window = global;
require('../js/engine.js');
const fs = require('fs'), path = require('path');

const raw = fs.readFileSync(process.env.USERPROFILE + '/AppData/Local/Temp/polgar.pgn', 'latin1');
const blocks = raw.split(/\n\n(?=\[Event)/);
const out = [];
const seen = new Set();
let checked = 0;

for (const b of blocks) {
  if (out.length >= 500) break;
  const fenM = b.match(/\[FEN "([^"]+)"\]/);
  if (!fenM) continue;
  const fen = fenM[1];
  if (!b.includes('"Mate in one"')) continue;
  const mvM = b.match(/1\.([A-Za-z0-9=+#x\-]+)\s*\*/);
  if (!mvM) continue;
  const san = mvM[1].replace(/[+#!?]+$/, '');
  checked++;
  const e = new Engine(fen);
  const m = e.sanToMove(san);
  if (!m) continue;
  e.makeMove(m);
  if (!(e.inCheck() && e.legalMoves().length === 0)) continue;
  const key = fen;
  if (seen.has(key)) continue;
  seen.add(key);
  out.push({ id: 'polgar-' + out.length, fen, moves: e.moveToUci(m) ? '' : '' });
  // ^ placeholder, перезапишем ниже
  out[out.length - 1].moves = new Engine(fen).moveToUci(new Engine(fen).sanToMove(san));
  out[out.length - 1].r = 450 + Math.floor(Math.random() * 300); // 450–750
  out[out.length - 1].t = 'mate1';
}

console.log('просмотрено одноходовок:', checked, '| прошло проверку мата:', out.length);

// Раскладка по существующим чанкам
const DIR = path.join(__dirname, '../js/data/puzzles');
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
const byId = {};
for (const r of out) {
  const id = Math.floor(r.r / 200) * 200;
  (byId[id] || (byId[id] = [])).push({ id: r.id, fen: r.fen, moves: r.moves, r: r.r, t: r.t });
}
for (const chunk of manifest.chunks) {
  const add = byId[+chunk.id];
  if (!add) continue;
  const file = path.join(__dirname, '..', chunk.file);
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  chunk.count += add.length;
  fs.writeFileSync(file, JSON.stringify(rows.concat(add)));
  console.log('чанк', chunk.id, '+', add.length, '→ итого', chunk.count);
}
manifest.version = 3;
fs.writeFileSync(path.join(DIR, 'manifest.json'), JSON.stringify(manifest));
console.log('manifest v3 записан');
