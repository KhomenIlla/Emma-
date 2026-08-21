# -*- coding: utf-8 -*-
import io

# openings.js: openLine принимает ссылку возврата, экспортируем view()
p = 'js/openings.js'
s = io.open(p, encoding='utf-8').read()
s = s.replace(
    "  function openLine(line) {\n    view = { line, sans: line[2].split(' '), ply: 0 };",
    "  function openLine(line, backHash) {\n    view = { line, sans: line[2].split(' '), ply: 0, backHash };")
s = s.replace(
    "    el.querySelector('#op-back').addEventListener('click', (e) => { e.preventDefault(); page(el); });",
    "    el.querySelector('#op-back').addEventListener('click', (e) => { e.preventDefault(); if (view.backHash) location.hash = view.backHash; else page(el); });")
s = s.replace(
    "  return { page, destroy };",
    "  return { page, destroy, view: (eco, name, sans, backHash) => openLine([eco, name, sans], backHash) };")
io.open(p, 'w', encoding='utf-8').write(s)
print('openings patched')

# repertoire.js: секция популярных дебютов
p = 'js/repertoire.js'
s = io.open(p, encoding='utf-8').read()
anchor = "      c.addEventListener('click', () => open(el, l)); grid.appendChild(c);\n    });\n  }"
addition = """      c.addEventListener('click', () => open(el, l)); grid.appendChild(c);
    });
    renderPopular(el);
  }

  // Популярные дебюты (66 главных линий базы ECO) — просмотр ходов на доске
  let popular = null;
  function renderPopular(el) {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.marginTop = '12px';
    card.innerHTML = '<h3>⭐ Популярные дебюты</h3><div class="muted" style="font-size:.8rem;margin-bottom:6px">66 главных линий — нажмите, чтобы пролистать ходы на доске</div><div id="pop-list"><span class="spinner"></span> Загружаем…</div>';
    el.appendChild(card);
    const listEl = card.querySelector('#pop-list');
    const draw = (rows) => {
      listEl.innerHTML = rows.map((r, i) => `<div class="op-row" data-i="${i}"><span class="op-eco">${r[0]}</span><span class="op-name">${r[2]}<small>${r[1]}</small></span><span class="op-len">${r[3].split(' ').length} п/х</span></div>`).join('');
      listEl.querySelectorAll('[data-i]').forEach(row => row.addEventListener('click', () => {
        const r = rows[+row.dataset.i];
        OpeningsPage.view(r[0], r[1], r[3], '#/repertoire');
        TG.tap();
      }));
    };
    if (popular) { draw(popular); return; }
    fetch('js/data/popular-openings.json').then(r => r.json()).then(j => { popular = j; draw(j); }).catch(() => { listEl.innerHTML = 'Не удалось загрузить список.'; });
  }"""
assert anchor in s, 'repertoire anchor not found'
s = s.replace(anchor, addition, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('repertoire patched')
