# -*- coding: utf-8 -*-
# Store: экспорт/импорт прогресса кодом-фразой (Base32 + чексумма)
import io

p = 'js/store.js'
s = io.open(p, encoding='utf-8').read()

anchor = "  const api = {"
addition = """  // ---------- Перенос прогресса кодом-фразой ----------
  // Алфавит без похожих символов (0/O/1/I), группы по 4, в конце 2 символа чексуммы.
  const B32 = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  function b32encode(bytes) {
    let bits = 0, value = 0, out = '';
    for (const b of bytes) {
      value = (value << 8) | b; bits += 8;
      while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
    }
    if (bits > 0) out += B32[(value << (5 - bits)) & 31];
    return out;
  }
  function b32decode(str) {
    let bits = 0, value = 0; const out = [];
    for (const ch of str) {
      const idx = B32.indexOf(ch);
      if (idx < 0) throw new Error('недопустимый символ: ' + ch);
      value = (value << 5) | idx; bits += 5;
      if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
    }
    return new Uint8Array(out);
  }
  function compactState(st) {
    // только ценное и компактное; seenPuzzles и profile не переносятся
    return {
      v: 1, savedAt: st.savedAt,
      puzzleRating: st.puzzleRating, gameRating: st.gameRating,
      ratingHistory: (st.ratingHistory || []).slice(-20),
      puzzleStats: st.puzzleStats,
      bots: st.bots, online: st.online,
      lessons: st.lessons, learningPlan: st.learningPlan,
      reviews: Object.fromEntries(Object.entries(st.reviews || {}).map(([k, r]) => [k, { interval: r.interval, ease: r.ease, repetitions: r.repetitions }])),
      coach: { id: st.coach.id, voice: st.coach.voice }, music: st.music,
    };
  }

  const api = {"""

assert anchor in s
s = s.replace(anchor, addition, 1)

anchor2 = """    resetAll() {"""
addition2 = """    // Код-фраза для переноса: группы по 4 символа, чексумма в конце
    exportCode() {
      const st = this.get();
      const json = JSON.stringify(compactState(st));
      const bytes = new TextEncoder().encode(json);
      let sum = 0;
      for (const b of bytes) sum = (sum + b * 31) & 1023;
      const body = b32encode(bytes);
      const check = B32[sum >> 5] + B32[sum & 31];
      const full = (body + check).match(/.{1,4}/g).join(' ');
      return full;
    },

    importCode(codeStr) {
      const clean = (codeStr || '').toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, '');
      if (clean.length < 10) throw new Error('Код слишком короткий');
      const body = clean.slice(0, -2), check = clean.slice(-2);
      const bytes = b32decode(body);
      let sum = 0;
      for (const b of bytes) sum = (sum + b * 31) & 1023;
      if (B32[sum >> 5] + B32[sum & 31] !== check) throw new Error('Код повреждён (не совпала контрольная сумма)');
      const json = new TextDecoder().decode(bytes);
      const data = JSON.parse(json);
      if (!data || data.v !== 1) throw new Error('Неизвестный формат кода');
      const restored = normalize(data);
      // даты повторений восстанавливаем от текущего момента
      for (const [k, r] of Object.entries(restored.reviews || {})) {
        const old = (data.reviews || {})[k] || {};
        r.due = Date.now() + (old.interval || 1) * 24 * 60 * 60 * 1000;
      }
      restored.profile = state.profile;   // профиль Telegram не трогаем
      restored.seenPuzzles = state.seenPuzzles;
      restored.savedAt = Date.now();
      state = restored;
      persist();
      return true;
    },

    resetAll() {"""

assert anchor2 in s
s = s.replace(anchor2, addition2, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('store ok')
