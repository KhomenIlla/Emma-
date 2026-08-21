/* Telegram-бот: ежедневная карточка, варианты ответа и персональный переход в тренер.
 * Секрет BOT_TOKEN задаётся только через `wrangler secret put BOT_TOKEN`.
 * MINI_APP_URL и DAILY_CARD_URL задаются в Cloudflare как переменные окружения.
 */
const DAILY_TASKS = [
  { id: 'mate-1', maxRating: 1250, title: 'Мат в 1', prompt: 'Белые ходят. Какой ход завершает партию?', options: [['a', 'Фh7+'], ['b', 'Фe8#'], ['c', 'Кf2']], correct: 'b', best: 'Фe8#' },
  { id: 'fork-2', maxRating: 1650, title: 'Тактическая вилка', prompt: 'Ваш ход. Найдите самый сильный тактический удар.', options: [['a', 'Кd5'], ['b', 'Кe7+'], ['c', 'Сb5']], correct: 'b', best: 'Кe7+' },
  { id: 'attack-3', maxRating: 9999, title: 'Атака на короля', prompt: 'Белые ходят. Как продолжить атаку точнее всего?', options: [['a', 'Фh5'], ['b', 'Сxh7+'], ['c', 'Лe1']], correct: 'b', best: 'Сxh7+' }
];
function dayKey() { return new Date().toISOString().slice(0, 10); }
function taskFor(rating = 1200) { return DAILY_TASKS.find(task => rating <= task.maxRating) || DAILY_TASKS[0]; }
function botLevel(rating = 1200) { return Math.max(1, Math.min(5, Math.round((Number(rating) - 650) / 380) + 1)); }
function miniApp(env, path) { return `${String(env.MINI_APP_URL || '').replace(/\/$/, '')}#${path}`; }
function keyboard(rows) { return { inline_keyboard: rows }; }
async function telegram(env, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: response.ok, data: await response.json().catch(() => ({})) };
}
async function player(env, chatId) { return JSON.parse((await env.SUBSCRIBERS.get(`player:${chatId}`)) || '{"rating":1200,"streak":0}'); }
function taskButtons(task) { return task.options.map(([id, text]) => [{ text, callback_data: `daily:${dayKey()}:${task.id}:${id}` }]); }
async function sendDailyTask(env, chatId) {
  const profile = await player(env, chatId), task = taskFor(profile.rating);
  const caption = `♟️ <b>Задача дня: ${task.title}</b>\n${task.prompt}\n\nВыберите вариант — Вера сразу разберёт ответ.`;
  const reply_markup = keyboard([...taskButtons(task), [{ text: '🎓 Открыть доску', web_app: { url: miniApp(env, '/puzzles?session=challenge') } }]]);
  // Telegram принимает фото по HTTPS URL. Если карточки ещё не опубликованы, бот отправит текст.
  const photo = env.DAILY_CARD_URL && `${env.DAILY_CARD_URL.replace(/\/$/, '')}/${task.id}.png`;
  if (photo && (await telegram(env, 'sendPhoto', { chat_id: chatId, photo, caption, parse_mode: 'HTML', reply_markup })).ok) return;
  await telegram(env, 'sendMessage', { chat_id: chatId, text: caption, parse_mode: 'HTML', reply_markup });
}
async function handleCallback(env, callback) {
  const [kind, date, taskId, answer] = String(callback.data || '').split(':');
  if (kind !== 'daily') return;
  const chatId = callback.message?.chat?.id, task = DAILY_TASKS.find(item => item.id === taskId);
  if (!chatId || !task || date !== dayKey()) return telegram(env, 'answerCallbackQuery', { callback_query_id: callback.id, text: 'Эта задача уже обновилась. Откройте новую.' });
  const answerKey = `answer:${date}:${chatId}`;
  if (await env.SUBSCRIBERS.get(answerKey)) return telegram(env, 'answerCallbackQuery', { callback_query_id: callback.id, text: 'Ответ уже принят сегодня.' });
  await env.SUBSCRIBERS.put(answerKey, answer, { expirationTtl: 172800 });
  const profile = await player(env, chatId), level = botLevel(profile.rating), correct = answer === task.correct;
  await telegram(env, 'answerCallbackQuery', { callback_query_id: callback.id, text: correct ? 'Верный ход! Отлично.' : 'Есть ход точнее — смотрите разбор.' });
  const text = correct
    ? `✅ <b>Верно: ${task.best}</b>\nСегодня отличный настрой. Давайте проверим его в партии с тренером — уровень подберём по вашему рейтингу.`
    : `❌ <b>Есть ход получше: ${task.best}</b>\nВера объяснит идею на доске и даст подходящую задачу.`;
  const buttonText = correct ? `♟️ Играть с тренером · уровень ${level}` : '🎓 Разобрать и потренироваться';
  const path = correct ? `/play?level=${level}&source=daily` : '/puzzles?session=challenge';
  await telegram(env, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', reply_markup: keyboard([[{ text: buttonText, web_app: { url: miniApp(env, path) } }]]) });
}
async function handleMessage(env, message) {
  const chatId = message.chat?.id, command = String(message.text || '').split(/\s/)[0].toLowerCase();
  if (!chatId) return;
  if (command === '/stop') { await env.SUBSCRIBERS.put(`chat:${chatId}`, 'off'); return telegram(env, 'sendMessage', { chat_id: chatId, text: 'Напоминания выключены. Вернуться можно командой /start.' }); }
  if (command === '/start') { await env.SUBSCRIBERS.put(`chat:${chatId}`, 'on'); return telegram(env, 'sendMessage', { chat_id: chatId, text: 'Вера будет присылать одну короткую задачу в день. /stop — отключить.', reply_markup: keyboard([[{ text: '🎓 Открыть тренер', web_app: { url: miniApp(env, '/') } }]]) }); }
}
export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil((async () => { const users = await env.SUBSCRIBERS.list({ prefix: 'chat:' }); await Promise.all(users.keys.map(async ({ name }) => { const chatId = name.slice('chat:'.length); if (await env.SUBSCRIBERS.get(name) === 'on') await sendDailyTask(env, chatId); })); })());
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/telegram/webhook') { const update = await request.json(); if (update.callback_query) await handleCallback(env, update.callback_query); if (update.message) await handleMessage(env, update.message); return Response.json({ ok: true }); }
    // Прогресс пишет только доверенный серверный слой; Mini App не передаёт бот-токен.
    if (request.method === 'POST' && url.pathname === '/internal/player') {
      if (request.headers.get('authorization') !== `Bearer ${env.INTERNAL_KEY}`) return new Response('Unauthorized', { status: 401 });
      const { chatId, rating, streak } = await request.json();
      if (!/^-?\d+$/.test(String(chatId))) return new Response('Bad chat id', { status: 400 });
      await env.SUBSCRIBERS.put(`player:${chatId}`, JSON.stringify({ rating: Math.max(300, Math.min(3200, Number(rating) || 1200)), streak: Math.max(0, Number(streak) || 0) }));
      return Response.json({ ok: true });
    }
    return new Response('Chess Trainer bot worker', { status: 200 });
  }
};
