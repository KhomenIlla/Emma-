# -*- coding: utf-8 -*-
import io

p = 'js/store.js'
s = io.open(p, encoding='utf-8').read()

old = "    bots: { wins: 0, losses: 0, draws: 0, byLevel: {} },"
new = "    bots: { wins: 0, losses: 0, draws: 0, byLevel: {} },\n    online: { wins: 0, losses: 0, draws: 0 },"
assert old in s
s = s.replace(old, new)

old = "      bots: Object.assign(out.bots, s.bots || {}),"
new = "      bots: Object.assign(out.bots, s.bots || {}),\n      online: Object.assign(out.online, s.online || {}),"
assert old in s
s = s.replace(old, new)

anchor = "    // --- Партии с ботами: честный Эло против заданного рейтинга бота ---"
addition = """    // --- Онлайн-партии: тот же Эло-пул (gameRating), отдельные счётчики ---
    recordOnlineGame(opponentElo, outcome) {
      const s = this.get();
      const o = s.online;
      if (outcome === 'w') o.wins++;
      else if (outcome === 'l') o.losses++;
      else o.draws++;
      const score = outcome === 'w' ? 1 : outcome === 'd' ? 0.5 : 0;
      const expected = 1 / (1 + Math.pow(10, (opponentElo - s.gameRating) / 400));
      const delta = Math.round(24 * (score - expected));
      s.gameRating = Math.max(400, Math.min(2800, s.gameRating + delta));
      s.lastGameDelta = delta;
      persist();
      return delta;
    },

"""
assert anchor in s
s = s.replace(anchor, addition + anchor, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('store ok')

p = 'js/play.js'
s = io.open(p, encoding='utf-8').read()
s = s.replace('return { page, destroy };', 'return { page, destroy, BOTS, aiConfig };')
io.open(p, 'w', encoding='utf-8').write(s)
print('play ok')
