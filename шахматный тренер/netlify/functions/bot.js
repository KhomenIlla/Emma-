// Serverless-функция для Netlify: бот отвечает на /start кнопкой запуска Mini App.
// Положите файл в netlify/functions/bot.js (или functions/bot.js при локальной разработке).
//
// Перед деплоем задайте в Netlify → Site settings → Environment variables:
//   BOT_TOKEN — токен бота из @BotFather
//   APP_URL   — https-адрес вашего сайта, например https://chess-trainer.netlify.app
//
// После деплоя один раз откройте в браузере:
//   https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://<ваш-сайт>.netlify.app/.netlify/functions/bot

const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 200, body: 'Chess trainer bot is running' };
  }

  let body;
  try { body = JSON.parse(event.body); } catch { return { statusCode: 200, body: 'OK' }; }

  const { message } = body || {};
  const appUrl = process.env.APP_URL;

  if (message && appUrl && typeof message.text === 'string' && message.text.startsWith('/start')) {
    const name = message.from && message.from.first_name ? ', ' + message.from.first_name : '';
    const token = process.env.BOT_TOKEN;

    try {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: message.chat.id,
          text: `Привет${name}! ♞ Это «Шахматный тренер» — задачи, уроки и игра с ботом, полностью бесплатно и без интернета после первой загрузки.\n\nНажми кнопку ниже, чтобы начать:`,
          reply_markup: {
            inline_keyboard: [[{ text: '♞ Тренироваться', web_app: { url: appUrl } }]]
          }
        })
      });
    } catch (e) {
      console.error('sendMessage failed', e);
    }
  }

  return { statusCode: 200, body: 'OK' };
};

module.exports = { handler };
