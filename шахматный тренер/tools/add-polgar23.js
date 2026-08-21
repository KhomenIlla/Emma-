/* Полгар: маты в 2 и в 3 → наши задачи с флагом pf (ход игрока первым).
   Формат ходов в книге: «1.Qd8+ Kxd8 2.Bg5#» — игрок ходит на нечётных ходах текста. */
global.window = global;
require('../js/engine.js');
const fs = require('fs'), path = require('path');

const raw = fs.readFileSync(process.env.USERPROFILE + '/AppData/Local/Temp/polgar.pgn', 'latin1');
const blocks = raw.split(/\n\n(?=\[Event)/);
const out = [];
const seen = new Set();

function convert(section, cap, rMin, rMax) {
  let n = 0;
  for (const b of blocks) {
    if (n >= cap) break;
    if (!b.includes('"' + section + '"')) continue;
    const fenM = b.match(/\[FEN "([^"]+)"\]/);
    if (!fenM) continue;
    const fen = fenM[1];
    if (seen.has(fen)) continue;
    // основная линия: убираем комментарии {...} и варианты (...), снимаем нумерацию
    const line = b.replace(/\{[^}]*\}/g, ' ').replace(/\([^)]*\)/g, ' ')
      .split('\n').filter(l => /^[\s\d]/.test(l) && !l.startsWith('[')).join(' ');
    const sans = line.split(/\s+/)
      .filter(t => t && !/^[\d.]+$/.test(t) && t !== '*' && !/^\d+\.{2,}/.test(t) && !/^\d+\.$/.test(t))
      .map(t => t.replace(/[+#!?]+$/, '').replace(/^\d+\.+/, ''))
      .filter(t => /^[a-hKQRBNO][a-h1-8xO=+#\-]*$/.test(t));
    if (sans.length !== (section === 'Mate in two' ? 3 : 5)) continue;
    const e = new Engine(fen);
    const uci = [];
    let ok = true;
    for (const san of sans) {
      const m = e.sanToMove(san);
      if (!m) { ok = false; break; }
      uci.push(e.moveToUci(m));
      e.makeMove(m);
    }
    if (!ok) continue;
    if (!(e.inCheck() && e.legalMoves().length === 0)) continue; // последний ход — мат
    seen.add(fen);
    out.push({ id: 'polgar-' + section.slice(-3) + '-' + n, fen, moves: uci.join(' '), pf: 1,
      r: rMin + Math.floor(Math.random() * (rMax - rMin)), t: section === 'Mate in two' ? 'mate2' : 'mate3' });
    n++;
  }
  console.log(section + ': ' + n);
}

convert('Mate in two', 400, 900, 1300);
convert('Mate in three', 300, 1300, 1800);

// раскладка по чанкам
const DIR = path.join(__dirname, '../js/data/puzzles');
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, 'manifest.json'), 'utf8'));
const byId = {};
for (const r of out) {
  const id = Math.floor(r.r / 200) * 200;
  (byId[id] || (byId[id] = [])).push(r);
}
for (const chunk of manifest.chunks) {
  const add = byId[+chunk.id];
  if (!add) continue;
  const file = path.join(__dirname, '..', chunk.file);
  const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
  chunk.count += add.length;
  fs.writeFileSync(file, JSON.stringify(rows.concat(add)));
  console.log('чанк', chunk.id, '+', add.length, '→', chunk.count);
}
manifest.version = 4;
fs.writeFileSync(path.join(DIR, 'manifest.json'), JSON.stringify(manifest));
console.log('итого новых:', out.length, '| manifest v4');
