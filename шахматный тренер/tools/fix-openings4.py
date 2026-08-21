# -*- coding: utf-8 -*-
import io

p = 'js/openings.js'
s = io.open(p, encoding='utf-8').read()

s = s.replace("view = { line, sans: line[2].split(' '), ply: 0, backHash };",
              "view = { line, sans: line[3].split(' '), ply: 0, backHash };")

s = s.replace("    filtered = data.filter(([eco, name]) => {\n      if (QUERY.letter && eco[0].toLowerCase() !== QUERY.letter) return false;\n      if (QUERY.text) {\n        const ru = ruName(name);\n        return name.toLowerCase().includes(QUERY.text) || eco.toLowerCase().includes(QUERY.text) || (ru && ru.toLowerCase().includes(QUERY.text));\n      }\n      return true;\n    });",
"    filtered = data.filter(([eco, name, ru]) => {\n      if (QUERY.letter && eco[0].toLowerCase() !== QUERY.letter) return false;\n      if (QUERY.text) {\n        return (name || '').toLowerCase().includes(QUERY.text) || eco.toLowerCase().includes(QUERY.text) || (ru || '').toLowerCase().includes(QUERY.text);\n      }\n      return true;\n    });")

s = s.replace("listEl.innerHTML = slice.map(([eco, name, sans], i) =>",
              "listEl.innerHTML = slice.map(([eco, name, ru, sans], i) =>")

s = s.replace('<span class="op-name">${name}${ruName(name) ? `<small>${ruName(name)}</small>` : \'\'}</span>',
              '<span class="op-name">${ru || name}<small>${ru && ru !== name ? name : \'\'}</small></span>')

s = s.replace("return { page, destroy, view: (eco, name, sans, backHash) => openLine([eco, name, sans], backHash) };",
              "return { page, destroy, view: (line, backHash) => openLine(line, backHash) };")

s = s.replace('<h3 style="margin-top:8px">${view.line[1]}</h3>',
              '<h3 style="margin-top:8px">${view.line[2] || view.line[1]}</h3>')

s = s.replace('${ruName(view.line[1]) ? `<div class="muted" style="font-size:.85rem">${ruName(view.line[1])}</div>` : \'\'}',
              '${view.line[1] && view.line[2] ? `<div class="muted" style="font-size:.85rem">${view.line[1]}</div>` : \'\'}')

io.open(p, 'w', encoding='utf-8').write(s)
print('openings fixed')

p = 'js/repertoire.js'
s = io.open(p, encoding='utf-8').read()
s = s.replace("OpeningsPage.view(r[0], r[1], r[3], '#/repertoire');",
              "OpeningsPage.view(r, '#/repertoire');")
io.open(p, 'w', encoding='utf-8').write(s)
print('repertoire fixed')
