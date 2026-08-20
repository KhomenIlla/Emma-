/* Разбивает экспорт задач на компактные JSON-файлы по 200 Elo. */
const fs = require('fs');
const source = fs.readFileSync('js/data/puzzles.js', 'utf8');
const match = source.match(/window\.PUZZLES = ([\s\S]*?);\r?\nwindow\.PUZZLE_THEMES/);
if (!match) throw new Error('Не найден массив PUZZLES');
const puzzles = JSON.parse(match[1]);
const buckets = new Map();
for (const puzzle of puzzles) {
  const start = Math.floor(puzzle.r / 200) * 200;
  if (!buckets.has(start)) buckets.set(start, []);
  buckets.get(start).push(puzzle);
}
const outDir = 'js/data/puzzles';
fs.mkdirSync(outDir, { recursive: true });
const manifest = [...buckets].sort(([a], [b]) => a - b).map(([start, items]) => {
  const id = String(start);
  const rows = items.map((item, index) => ({ ...item, id: `r${id}-${index}` }));
  fs.writeFileSync(`${outDir}/puzzles-${id}.json`, JSON.stringify(rows));
  return { id, min: start, max: start + 199, count: rows.length, file: `js/data/puzzles/puzzles-${id}.json` };
});
fs.writeFileSync(`${outDir}/manifest.json`, JSON.stringify({ version: 1, chunks: manifest }));
console.log(`Создано ${manifest.length} чанков, задач: ${puzzles.length}`);
