// Ежечасный планировщик напоминаний (cron, UTC).
// Для каждого подписчика, у кого текущий локальный час совпадает с выбранным, —
// одно сообщение за день с кнопкой открытия мини-приложения.

const BOT_API = (token, method) => `https://api.telegram.org/bot${token}/${method}`;

async function sendReminder(token, appUrl, r) {
  const name = r.name ? ', ' + r.name : '';
  const body = {
    chat_id: r.chatId,
    text: `♞ Привет${name}! Пора на тренировку: пара задач займёт несколько минут, а серия и рейтинг скажут спасибо.`,
    reply_markup: JSON.stringify({ inline_keyboard: [[
      { text: '♞ Тренироваться', web_app: { url: appUrl } },
    ]] }),
  };
  const res = await fetch(BOT_API(token, 'sendMessage'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return res.ok;
}

exports.handler = async () => {
  const token = process.env.BOT_TOKEN;
  const appUrl = process.env.APP_URL;
  if (!token || !appUrl) return { statusCode: 200, body: 'reminder cron: no env' };

  let store;
  try { store = require('@netlify/blobs').getStore('reminders'); }
  catch (e) { return { statusCode: 200, body: 'reminder cron: no blobs' }; }

  const now = new Date();
  const utcHour = now.getUTCHours();
  const today = now.toISOString().slice(0, 10);
  let sent = 0, skipped = 0;

  const { blobs } = await store.list();
  for (const meta of blobs) {
    let r;
    try { r = JSON.parse(await store.get(meta.key)); } catch (e) { continue; }
    if (!r || !r.chatId) continue;
    const localHour = (((utcHour + Math.round((r.tz || 0) / 60)) % 24) + 24) % 24;
    if (localHour !== (r.hour | 0)) { skipped++; continue; }
    if (r.lastSent === today) { skipped++; continue; } // уже отправляли сегодня
    const ok = await sendReminder(token, appUrl, r).catch(() => false);
    if (ok) {
      sent++;
      r.lastSent = today;
      await store.setJSON(meta.key, r).catch(() => {});
    }
  }
  return { statusCode: 200, body: `reminder cron: sent ${sent}, skipped ${skipped}` };
};
