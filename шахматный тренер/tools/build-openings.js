/* Билдер энциклопедии дебютов: eco*.json (hayatbiralem/eco.json, MIT) → компактный openings.json.
   Формат вывода: [ ["A00","Name","e4 e5 Nf3 ..."], ... ] — ходы SAN без номеров, проверены движком. */
global.window = global;
require('../js/engine.js');
const fs = require('fs');

const seen = new Set();
const out = [];
let dropped = 0;

for (const L of ['A', 'B', 'C', 'D', 'E']) {
  const raw = JSON.parse(fs.readFileSync(`C:/Users/Lenove/AppData/Local/Temp/eco/eco${L}.json`, 'utf8'));
  for (const [fen, info] of Object.entries(raw)) {
    if (!info || !info.moves || !info.name) continue;
    // SAN-токены без номеров ходов
    const sans = info.moves.replace(/\d+\.(\.\.)?/g, ' ').replace(/[!?]+/g, '').trim().split(/\s+/).filter(Boolean);
    if (sans.length < 2 || sans.length > 30) continue;
    const key = info.eco + '|' + info.name + '|' + sans.join(' ');
    if (seen.has(key)) continue;
    // Проверка легальности линии нашим движком (с начальной позиции)
    const e = new Engine();
    let ok = true;
    for (const san of sans) {
      const m = e.sanToMove(san);
      if (!m) { ok = false; break; }
      e.makeMove(m);
    }
    if (!ok) { dropped++; continue; }
    // Фен из базы должен совпадать с нашей позицией после линии (отсекаем расхождения нотации)
    if (e.fen().split(' ').slice(0, 2).join(' ') !== fen.split(' ').slice(0, 2).join(' ')) { dropped++; continue; }
    seen.add(key);
    out.push([info.eco, info.name, sans.join(' ')]);
  }
}

out.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
fs.writeFileSync('../js/data/openings.json', JSON.stringify(out));
console.log(`Дебютов: ${out.length}, отброшено: ${dropped}`);
console.log('Примеры:', out.slice(0, 3).map(x => x.join(' | ')).join(' ; '));
console.log('Размер:', (fs.statSync('../js/data/openings.json').size / 1024).toFixed(0), 'КБ');
