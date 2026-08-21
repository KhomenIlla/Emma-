/* Напоминания о тренировке: подписка через серверную функцию (Netlify).
   Вне деплоя — вежливый фолбэк: настройка сохраняется локально и синхронизируется после запуска. */
window.Reminders = (function () {
  'use strict';

  function hourText(h) { return `${h}:00`; }

  async function sync(on, hour) {
    const app = window.Telegram && window.Telegram.WebApp;
    const initData = app && app.initData;
    if (!initData) return { ok: false, reason: 'not-telegram' };
    try {
      const res = await fetch('/.netlify/functions/reminder-subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData, on, hour, tzOffsetMinutes: new Date().getTimezoneOffset() }),
      });
      return await res.json();
    } catch (e) { return { ok: false, reason: 'offline' }; }
  }

  function rowHtml() {
    const st = Store.get().settings;
    const r = st.reminder || { on: false, hour: 19 };
    const hours = Array.from({ length: 24 }, (_, h) => `<button class="chip ${r.hour === h ? 'sel' : ''}" data-h="${h}">${hourText(h)}</button>`).join('');
    return `<div class="set-row"><label>🔔 Напоминание о тренировке</label>
      <button class="btn btn-sm ${r.on ? 'btn-green' : ''}" id="rem-toggle">${r.on ? 'Вкл' : 'Выкл'}</button></div>
      <div class="set-row" id="rem-hours" style="display:${r.on ? '' : 'none'}"><label>Время (ваше)</label><div class="chips">${hours}</div></div>
      <div class="muted" id="rem-status" style="font-size:.72rem;margin-top:4px"></div>`;
  }

  function wire() {
    const st = Store.get().settings;
    const r = st.reminder || (st.reminder = { on: false, hour: 19 });
    const toggle = document.getElementById('rem-toggle');
    const status = document.getElementById('rem-status');
    if (!toggle) return;
    const save = () => { Store.setSettings({ reminder: r }); };

    toggle.addEventListener('click', async () => {
      r.on = !r.on;
      toggle.className = 'btn btn-sm ' + (r.on ? 'btn-green' : '');
      toggle.textContent = r.on ? 'Вкл' : 'Выкл';
      const hours = document.getElementById('rem-hours');
      if (hours) hours.style.display = r.on ? '' : 'none';
      save(); TG.tap();
      if (status) status.textContent = 'Синхронизируем…';
      const res = await sync(r.on, r.hour);
      if (status) status.textContent = r.on
        ? (res.ok ? '✓ Напомню в Telegram в ' + hourText(r.hour) : 'Напоминания заработают после деплоя (см. DEPLOY-TMA.md)')
        : '';
    });

    document.querySelectorAll('#rem-hours .chip').forEach(ch => ch.addEventListener('click', async () => {
      r.hour = +ch.dataset.h;
      document.querySelectorAll('#rem-hours .chip').forEach(x => x.classList.toggle('sel', x === ch));
      save(); TG.tap();
      if (r.on) {
        if (status) status.textContent = 'Синхронизируем…';
        const res = await sync(true, r.hour);
        if (status) status.textContent = res.ok ? '✓ Время обновлено: ' + hourText(r.hour) : 'Сохранится после деплоя';
      }
    }));
  }

  return { rowHtml, wire };
})();
