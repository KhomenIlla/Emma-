/* Энциклопедия дебютов ECO: 12 000+ линий из открытой базы (hayatbiralem/eco.json, MIT).
   Ленивая загрузка JSON, поиск, фильтр по коду ECO, пошаговый просмотр на доске. */
window.OpeningsPage = (function () {
  'use strict';
  let board = null, engine = null;
  let data = null, loading = null;          // база [ [eco, name, sans], ... ]
  let filtered = [], shown = 0;
  let view = null;                          // { line: [eco,name,sans], sans: [], ply }
  const QUERY = { text: '', letter: '' };
  const PAGE = 40;

  function ensureData() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch('js/data/popular-openings.json?v=1').then(r => r.json()).then(j => (data = j));
    return loading;
  }

  // Русские названия для самых ходовых дебютов (по подстроке английского имени)
  const RU = [
    ['King\'s Pawn', 'Королевская пешка'], ['Queen\'s Pawn', 'Ферзевая пешка'],
    ['Sicilian', 'Сицилианская защита'], ['French', 'Французская защита'], ['Caro', 'Защита Каро-Канн'],
    ['Italian', 'Итальянская партия'], ['Spanish', 'Испанская партия'], ['Ruy Lopez', 'Испанская партия'],
    ['Scandinavian', 'Скандинавская защита'], ['Pirc', 'Защита Пирца'], ['Modern', 'Модерн'],
    ['Alekhine', 'Защита Алехина'], ['Dutch', 'Голландская защита'], ['King\'s Indian', 'Староиндийская'],
    ['Queen\'s Indian', 'Новоиндийская'], ['Nimzo', 'Нимцович'], ['Grünfeld', 'Грюнфельд'],
    ['Benoni', 'Бенони'], ['London', 'Лондонская система'], ['Queen\'s Gambit', 'Ферзевый гамбит'],
    ['Slav', 'Славянская защита'], ['Semi-Slav', 'Полуславянская'], ['Catalan', 'Каталонское начало'],
    ['English', 'Английское начало'], ['Réti', 'Дебют Рети'], ['Reti', 'Дебют Рети'],
    ['King\'s Gambit', 'Королевский гамбит'], ['Vienna', 'Венская партия'], ['Scotch', 'Шотландская партия'],
    ['Four Knights', 'Четыре коня'], ['Three Knights', 'Три коня'], ['Petrov', 'Защита Петрова'],
    ['Philidor', 'Защита Филидора'], ['Bishop\'s Opening', 'Дебют слона'], ['Danish', 'Датский гамбит'],
    ['Evans', 'Гамбит Эванса'], ['Two Knights', 'Два коня'], ['Hungarian', 'Венгерская'],
    ['Berlin', 'Берлинский'], ['Four Knights'], ['Center Game', 'Центральный гамбит'],
    ['Elephant', 'Дебют слона'], ['Nordwalde'], ['Van Geet', 'Дебют Ван Гита'],
  ];
  function ruName(name) {
    for (const [en, ru] of RU) if (en && name.includes(en)) return ru;
    return null;
  }

  async function page(el) {
    el.innerHTML = `
      <div style="margin-bottom:10px"><a href="#/">← Главная</a></div>
      <h2 style="margin:4px 0 5px">📚 Энциклопедия дебютов</h2>
      <p class="muted" style="margin-top:0" id="op-status">Загружаем базу ECO…</p>
      <div class="card">
        <input id="op-search" type="search" placeholder="Название или код ECO (например, Сицилианская / B50 / Sicilian)" style="width:100%;padding:9px 12px;border-radius:9px;border:1px solid var(--line);background:var(--panel-2);color:var(--text);font-size:.9rem">
        <div class="chips" id="op-letters" style="margin-top:9px"></div>
        <div id="op-list"></div>
        <button class="btn btn-outline btn-block" id="op-more" style="display:none;margin-top:8px">Показать ещё</button>
      </div>`;
    const listEl = el.querySelector('#op-list');
    el.querySelector('#op-search').addEventListener('input', (ev) => { QUERY.text = ev.target.value.trim().toLowerCase(); shown = 0; renderList(listEl); });
    const letters = el.querySelector('#op-letters');
    letters.innerHTML = ['', 'a', 'b', 'c', 'd', 'e'].map(l =>
      `<button class="chip ${QUERY.letter === l ? 'sel' : ''}" data-l="${l}">${l ? l.toUpperCase() + ' (' + l.toUpperCase() + '00–99)' : 'Все'}</button>`).join('');
    letters.addEventListener('click', (ev) => {
      const c = ev.target.closest('.chip'); if (!c) return;
      QUERY.letter = c.dataset.l; shown = 0;
      letters.querySelectorAll('.chip').forEach(x => x.classList.toggle('sel', x === c));
      renderList(listEl); TG.tap();
    });
    el.querySelector('#op-more').addEventListener('click', () => { shown += PAGE; renderList(listEl); });
    await ensureData();
    el.querySelector('#op-status').textContent = `${data.length.toLocaleString('ru')} дебютных линий · база ECO (открытые данные)`;
    applyFilter(); renderList(listEl);
  }

  function applyFilter() {
    filtered = data.filter(([eco, name, ru]) => {
      if (QUERY.letter && eco[0].toLowerCase() !== QUERY.letter) return false;
      if (QUERY.text) {
        return (name || '').toLowerCase().includes(QUERY.text) || eco.toLowerCase().includes(QUERY.text) || (ru || '').toLowerCase().includes(QUERY.text);
      }
      return true;
    });
  }

  function renderList(listEl) {
    applyFilter();
    const slice = filtered.slice(0, shown + PAGE);
    shown = slice.length;
    listEl.innerHTML = slice.map(([eco, name, ru, sans], i) => `
      <div class="op-row" data-i="${i}">
        <span class="op-eco">${eco}</span>
        <span class="op-name">${ru || name}<small>${ru && ru !== name ? name : ''}</small></span>
        <span class="op-len">${sans.split(' ').length} п/х</span>
      </div>`).join('') || '<div class="muted" style="padding:12px 0">Ничего не найдено — попробуйте другое название или код.</div>';
    listEl.querySelectorAll('[data-i]').forEach(row => row.addEventListener('click', () => {
      openLine(filtered[+row.dataset.i]);
    }));
    const more = document.getElementById('op-more');
    if (more) more.style.display = shown < filtered.length ? '' : 'none';
  }

  function openLine(line, backHash) {
    view = { line, sans: line[3].split(' '), ply: 0, backHash };
    const el = document.getElementById('page');
    el.innerHTML = `
      <div style="margin-bottom:10px"><a href="#" id="op-back">← Энциклопедия</a></div>
      <div class="layout-2col">
        <div>
          <div class="board-wrap" id="op-board"></div>
          <div class="btn-row" style="justify-content:center">
            <button class="btn btn-sm" id="op-first">⏮</button>
            <button class="btn btn-sm" id="op-prev">⟵</button>
            <span class="badge" id="op-ply" style="align-self:center"></span>
            <button class="btn btn-sm btn-green" id="op-next">⟶</button>
            <button class="btn btn-sm" id="op-last">⏭</button>
          </div>
        </div>
        <div class="side-panel card">
          <span class="badge badge-gold">${view.line[0]}</span>
          <h3 style="margin-top:8px">${view.line[2] || view.line[1]}</h3>
          ${view.line[1] && view.line[2] ? `<div class="muted" style="font-size:.85rem">${view.line[1]}</div>` : ''}
          <div class="movelist" id="op-moves"></div>
          <div class="muted" style="font-size:.78rem;margin-top:8px">Листайте ходы — любой дебют можно пролистать до конца линии.</div>
        </div>
      </div>`;
    el.querySelector('#op-back').addEventListener('click', (e) => { e.preventDefault(); if (view.backHash) location.hash = view.backHash; else page(el); });
    el.querySelector('#op-first').addEventListener('click', () => setPly(0));
    el.querySelector('#op-prev').addEventListener('click', () => setPly(view.ply - 1));
    el.querySelector('#op-next').addEventListener('click', () => setPly(view.ply + 1));
    el.querySelector('#op-last').addEventListener('click', () => setPly(view.sans.length));
    board = new BoardView(el.querySelector('#op-board'), {});
    board.setInteractive(null);
    engine = new Engine();
    board.bind(engine);
    renderMoves();
    setPly(0);
  }

  function renderMoves() {
    const ml = document.getElementById('op-moves'); if (!ml) return;
    let html = '';
    for (let i = 0; i < view.sans.length; i += 2) {
      const n = i / 2 + 1;
      html += `<span class="mvnum">${n}.</span><span class="mv" data-ply="${i + 1}">${view.sans[i]}</span> ` +
        (view.sans[i + 1] ? `<span class="mv" data-ply="${i + 2}">${view.sans[i + 1]}</span> ` : '');
    }
    ml.innerHTML = html; ml.style.display = '';
    ml.querySelectorAll('[data-ply]').forEach(mv => mv.addEventListener('click', () => setPly(+mv.dataset.ply)));
  }

  function setPly(ply) {
    ply = Math.max(0, Math.min(view.sans.length, ply));
    view.ply = ply;
    const e = new Engine();
    for (let i = 0; i < ply; i++) {
      const m = e.sanToMove(view.sans[i]);
      if (!m) break;
      e.makeMove(m);
    }
    engine = e;
    board.setOrientation('w');
    board.bind(engine);
    const badge = document.getElementById('op-ply');
    if (badge) badge.textContent = ply === 0 ? 'старт' : `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '...'} ${view.sans[ply - 1]}`;
    document.querySelectorAll('#op-moves .mv').forEach(mv => mv.classList.toggle('cur', +mv.dataset.ply === ply));
    const ml = document.getElementById('op-moves');
    if (ml) ml.scrollTop = ml.scrollHeight;
  }

  function destroy() { board = null; engine = null; }
  return { page, destroy, view: (line, backHash) => openLine(line, backHash) };
})();
