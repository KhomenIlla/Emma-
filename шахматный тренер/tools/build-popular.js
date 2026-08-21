/* Сборка списка популярных дебютов из openings.json: ~66 известных названий,
   для каждого берём самую длинную линию. Выход: js/data/popular-openings.json
   Формат: [eco, name_en, name_ru, sans] */
global.window = global;
require('../js/engine.js');
const fs = require('fs');

const WANT = [
  // [подстрока поиска (EN), русское название]
  ['Sicilian Defense: Najdorf', 'Сицилианская: Наджедорф'],
  ['Sicilian Defense: Dragon', 'Сицилианская: Дракон'],
  ['Sicilian Defense: Classical', 'Сицилианская: Классическая'],
  ['Sicilian Defense: Scheveningen', 'Сицилианская: Шевенинген'],
  ['Sicilian Defense: Alapin', 'Сицилианская: Алапин'],
  ['Sicilian Defense: Rossolimo', 'Сицилианская: Россолимо'],
  ['Sicilian Defense: Sveshnikov', 'Сицилианская: Свешников'],
  ['French Defense: Winawer', 'Французская: Винавер'],
  ['French Defense: Classical', 'Французская: Классическая'],
  ['French Defense: Tarrasch', 'Французская: Тарраш'],
  ['French Defense: Advance', 'Французская: Продвинутая'],
  ['French Defense: Exchange', 'Французская: Разменная'],
  ['Caro-Kann Defense: Advance', 'Каро-Канн: Продвинутая'],
  ['Caro-Kann Defense: Classical', 'Каро-Канн: Классическая'],
  ['Caro-Kann Defense: Panov', 'Каро-Канн: Атака Панова'],
  ['Pirc Defense', 'Защита Пирца'],
  ['Modern Defense', 'Модерн'],
  ['Alekhine Defense', 'Защита Алехина'],
  ['Scandinavian Defense: Main', 'Скандинавская'],
  ['Scandinavian Defense', 'Скандинавская'],
  ['Italian Game: Giuoco Piano', 'Итальянская: Джуоко Пиано'],
  ['Italian Game: Two Knights', 'Итальянская: Два коня'],
  ['Italian Game: Hungarian', 'Итальянская: Венгерская'],
  ['Italian Game', 'Итальянская партия'],
  ['Ruy Lopez: Morphy Defense: Closed', 'Испанская: Закрытая'],
  ['Ruy Lopez: Berlin Defense', 'Испанская: Берлинская'],
  ['Ruy Lopez: Exchange', 'Испанская: Разменная'],
  ['Ruy Lopez: Morphy', 'Испанская: Защита Морфи'],
  ['Scotch Game', 'Шотландская партия'],
  ['Scotch Gambit', 'Шотландский гамбит'],
  ['Four Knights Game', 'Четыре коня'],
  ['Petrov: Three Knights', 'Петрова: Три коня'],
  ['Petrov Defense', 'Защита Петрова'],
  ['Philidor Defense', 'Защита Филидора'],
  ['Vienna Game', 'Венская партия'],
  ['King\'s Gambit Accepted', 'Королевский гамбит: принятый'],
  ['King\'s Gambit Declined', 'Королевский гамбит: отказанный'],
  ['Evans Gambit', 'Гамбит Эванса'],
  ['Danish Gambit', 'Датский гамбит'],
  ['Bishop\'s Opening', 'Дебют слона'],
  ['Center Game', 'Центральный гамбит'],
  ['King\'s Pawn Opening', 'Королевская пешка'],
  ['Queen\'s Gambit Declined: Orthodox', 'Ферзевый гамбит: Ортодоксальный'],
  ['Queen\'s Gambit Declined: Tartakower', 'Ферзевый гамбит: Тартаковер'],
  ['Queen\'s Gambit Declined: Exchange', 'Ферзевый гамбит: Разменный'],
  ['Queen\'s Gambit Declined', 'Ферзевый гамбит: Отказанный'],
  ['Queen\'s Gambit Accepted', 'Ферзевый гамбит: Принятый'],
  ['Slav Defense: Main', 'Славянская: Главная'],
  ['Slav Defense: Exchange', 'Славянская: Разменная'],
  ['Semi-Slav Defense: Meran', 'Полуславянская: Меран'],
  ['Semi-Slav Defense: Botvinnik', 'Полуславянская: Ботвинник'],
  ['Slav Defense', 'Славянская защита'],
  ['Catalan Opening: Open', 'Каталонское: Открытое'],
  ['Catalan Opening', 'Каталонское начало'],
  ['London System', 'Лондонская система'],
  ['Torre Attack', 'Атака Торре'],
  ['Colle System', 'Система Колле'],
  ['Queen\'s Indian Defense', 'Новоиндийская защита'],
  ['King\'s Indian Defense: Classical', 'Староиндийская: Классическая'],
  ['King\'s Indian Defense', 'Староиндийская защита'],
  ['Nimzo-Indian Defense: Rubinstein', 'Нимцович: Рубинштейн'],
  ['Nimzo-Indian Defense: Classical', 'Нимцович: Классическая'],
  ['Nimzo-Indian Defense', 'Защита Нимцовича'],
  ['Grunfeld Defense: Exchange', 'Грюнфельд: Разменная'],
  ['Grunfeld Defense', 'Защита Грюнфельда'],
  ['Benoni Defense: Modern', 'Бенони: Современный'],
  ['Benko Gambit', 'Гамбит Бенко'],
  ['Benoni Defense', 'Защита Бенони'],
  ['Dutch Defense: Leningrad', 'Голландская: Ленинградская'],
  ['Dutch Defense: Stonewall', 'Голландская: Каменная стена'],
  ['Dutch Defense', 'Голландская защита'],
  ['English Opening: Symmetrical', 'Английское: Симметричное'],
  ['English Opening: Reversed Sicilian', 'Английское: Обратная сицилианская'],
  ['English Opening', 'Английское начало'],
  ['Reti Opening', 'Дебют Рети'],
  ['Bird Opening', 'Дебёт Берда'],
  ['Budapest Gambit', 'Будапештский гамбит'],
  ['Trompowsky Attack', 'Атака Тромповского'],
];

const all = JSON.parse(fs.readFileSync('../js/data/openings.json', 'utf8'));
const out = [];
const usedEco = new Set();

for (const [needle, ru] of WANT) {
  // Ищем все линии, чьё имя начинается с needle; берём самую длинную (но ≤ 24 полуходов)
  let best = null;
  for (const [eco, name, sans] of all) {
    if (!name.startsWith(needle)) continue;
    const len = sans.split(' ').length;
    if (len < 4 || len > 24) continue;
    if (!best || len > best[3].split(' ').length) best = [eco, name, ru, sans];
  }
  if (best && !usedEco.has(best[0] + best[1])) {
    usedEco.add(best[0] + best[1]);
    out.push(best);
  }
}

// Не более 66
const final = out.slice(0, 66);
fs.writeFileSync('../js/data/popular-openings.json', JSON.stringify(final));
console.log('Популярных дебютов:', final.length, '| размер:', (fs.statSync('../js/data/popular-openings.json').size / 1024).toFixed(1), 'КБ');
console.log(final.slice(0, 5).map(x => x[0] + ' ' + x[2] + ' (' + x[3].split(' ').length + ' п/х)').join('\n'));
