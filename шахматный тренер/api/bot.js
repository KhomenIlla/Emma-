// Serverless-функция для Vercel: бот отвечает на /start кнопкой запуска Mini App.
// Положите файл в папку api/ и разверните проект на Vercel (бесплатный Hobby-тариф).
//
// Перед деплоем задайте в Vercel → Settings → Environment Variables:
//   BOT_TOKEN — токен бота из @BotFather
//   APP_URL   — https-адрес развёрнутого приложения, например https://chess-trainer.vercel.app
//
// После деплоя один раз откройте в браузере (подставив свои значения):
//   https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://<ваш-проект>.vercel.app/api/bot

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    // Открытие адреса в браузере: просто проверка, что функция жива.
    return res.status(200).send('Chess trainer bot is running');
  }

  const { message } = req.body || {};
  const appUrl = process.env.APP_URL;

  try {
    if (message && appUrl && typeof message.text === 'string' && message.text.startsWith('/start')) {
      const name = message.from && message.from.first_name ? ', ' + message.from.first_name : '';
      await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: message.chat.id,
          text:
            `Привет${name}! ♞ Это «Шахматный тренер» — задачи, уроки и игра с ботом, полностью бесплатно и без интернета после первой загрузки.\n\nНажми кнопку ниже, чтобы начать тренировку:`,
          reply_markup: {
            inline_keyboard: [[
              { text: '♞ Тренироваться', web_app: { url: appUrl } },
            ]],
          },
        }),
      });
    }
  } catch (e) {
    // Ошибка ответа не должна ломать вебхук — Telegram ждёт 200.
    console.error('sendMessage failed', e);
  }

  return res.status(200).send('OK');
}
