// Подписка на напоминания о тренировке.
// POST { initData, hour, tzOffsetMinutes, on }
// initData проверяется подписью Telegram (секрет = BOT_TOKEN), chat_id берётся из него.
// Хранение: Netlify Blobs (бесплатный встроенный key-value стора функций).

const crypto = require('crypto');

function validateInitData(initData, botToken) {
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  params.delete('signature');
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computed = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  if (computed !== hash) return null;
  try { return JSON.parse(params.get('user') || '{}'); } catch (e) { return null; }
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 200, body: 'reminder subscribe' };
  const botToken = process.env.BOT_TOKEN;
  if (!botToken) return { statusCode: 200, body: JSON.stringify({ ok: false, reason: 'no-token' }) };

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return { statusCode: 400, body: 'bad json' }; }
  const user = validateInitData(body.initData || '', botToken);
  if (!user || !user.id) return { statusCode: 403, body: JSON.stringify({ ok: false, reason: 'bad-init-data' }) };

  const chatId = user.id;
  const hour = Math.max(0, Math.min(23, Number(body.hour) || 19));
  const tz = Math.max(-13 * 60, Math.min(14 * 60), Number(body.tzOffsetMinutes) || 0) | 0;

  let store;
  try { store = require('@netlify/blobs').getStore('reminders'); }
  catch (e) { return { statusCode: 200, body: JSON.stringify({ ok: false, reason: 'no-blobs' }) }; }

  const key = `user:${chatId}`;
  if (body.on === false) {
    await store.delete(key).catch(() => {});
    return { statusCode: 200, body: JSON.stringify({ ok: true, off: true }) };
  }
  await store.setJSON(key, {
    chatId, hour, tz,
    name: user.first_name || '',
    ts: Date.now(),
  }).catch(() => {});
  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
};
