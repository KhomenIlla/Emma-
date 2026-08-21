# Ежедневные напоминания Telegram

Worker отправляет напоминание только тем пользователям, которые запустили бота и включили подписку. Он присылает карточку с тремя вариантами, отвечает «верно / есть ход получше» и даёт кнопку в Mini App с уровнем бота по рейтингу игрока. Никогда не добавляйте токен бота в этот репозиторий или в Mini App.

После входа в Cloudflare:

1. Создайте KV: `wrangler kv namespace create SUBSCRIBERS` и подставьте выданный `id` в `wrangler.toml`.
2. В папке `worker` задайте секреты: `wrangler secret put BOT_TOKEN` и `wrangler secret put INTERNAL_KEY`; добавьте переменные `MINI_APP_URL` (HTTPS URL приложения) и `DAILY_CARD_URL` (папка HTTPS с `mate-1.png`, `fork-2.png`, `attack-3.png`). Без карточек бот отправит тот же сценарий текстом.
3. Опубликуйте: `wrangler deploy`, затем установите webhook: `https://api.telegram.org/bot<TOKEN>/setWebhook?url=<WORKER_URL>/telegram/webhook`.
4. Пользователь включает ежедневные задачи командой `/start` и отключает их `/stop`. Рейтинг можно безопасно передавать из будущего серверного слоя в `POST /internal/player` с `Authorization: Bearer <INTERNAL_KEY>` и JSON `{"chatId":"…","rating":1200,"streak":3}`.

Расписание установлено на 17:00 UTC. Перед реальным запуском нужен явный opt-in и команда бота для отключения уведомлений.
