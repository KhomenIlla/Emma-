# Как вывести «Шахматный тренер» в Telegram Mini App

Приложение уже готово к ТМА: `js/tg.js` подключает Telegram WebApp SDK (`index.html`), вызывает `ready()/expand()`, умеет хаптику, тему и CloudStorage, а вне Telegram тихо работает как обычный сайт. Осталось выложить файлы в интернет и привязать к боту.

---

## Шаг 1. Хостинг (бесплатно)

Нужен **HTTPS** — Telegram не откроет Mini App по HTTP.

### Вариант A: Netlify (рекомендую — сайт и бот в одном месте)

Работает и как хостинг статики, и как бекенд для функции `/start` (см. Шаг 4).

1. Залей проект в GitHub-репозиторий (папки `netlify/`, `netlify.toml`, все `js/`, `css/`, `assets/`, `index.html`, `sw.js`; `tools/` заливать не нужно).
2. [app.netlify.com](https://app.netlify.com) → регистрация через GitHub.
3. **Add new site → Import an existing project** → выбери репозиторий → Deploy.
   - Build command: оставь пустым.
   - Publish directory: `.` (точка).
   - Файл `netlify.toml` в проекте уже задаёт эти настройки сам.
4. Через минуту сайт жив: `https://<имя-сайта>.netlify.app`. Имя можно поменять: Site configuration → Change site name.

⚠️ **Важно:** перетаскивание папки в Netlify Drop тоже даёт сайт, но **без функций** — функция бота работает только при деплое из Git (или через Netlify CLI).

### Вариант B: GitHub Pages (только хостинг, без функций)

1. GitHub-репозиторий → Settings → Pages → Source: *Deploy from a branch* → ветка `main`, папка `/ (root)` → Save.
2. Сайт: `https://<username>.github.io/<repo>/`

Пути в проекте относительные, подпапка `/repo/` ничего не ломает. Минус: функций нет — `/start` молчит (это нормально, приложение открывается кнопкой меню).

### Вариант C: Vercel

1. [vercel.com](https://vercel.com) → Add New → Project → импорт репозитория → Deploy (функция уже лежит в `api/bot.js`).
2. Сайт: `https://<имя>.vercel.app`, функция: `https://<имя>.vercel.app/api/bot`.

---

## Шаг 2. Создание бота

1. Открой [@BotFather](https://t.me/BotFather) → `/newbot`.
2. Имя (например, «Шахматный тренер») → username (например, `chess_trainer_bot`, обязан кончаться на `bot`).
3. Токен сохрани — он понадобится в Шаге 4.

## Шаг 3. Привязка Mini App (обязательно, 1 минута)

`/mybots` → твой бот → **Bot Settings → Menu Button** → вписать URL сайта из Шага 1 → название кнопки «Тренироваться».

Всё: в чате бота слева от поля ввода появится кнопка-меню, открывающая приложение. `/start` при этом можно вообще не нажимать.

**Необязательный бонус** — прямая ссылка-карточка: `/newapp` → бот → название, short name (латиницей), описание, фото 640×360, URL. Получишь ссылку `https://t.me/<bot>/<shortname>`, которой удобно делиться.

---

## Шаг 4. Чтобы /start отвечал приветствием (Netlify, бесплатно)

Файл функции уже в проекте: `netlify/functions/bot.js`. Логика: Telegram присылает обновление → функция отвечает сообщением с кнопкой «♞ Тренироваться», открывающей Mini App.

1. **Переменные окружения.** Netlify → твой сайт → **Site configuration → Environment variables → Add a variable**:
   - `BOT_TOKEN` — токен из BotFather;
   - `APP_URL` — `https://<имя-сайта>.netlify.app`.
2. **Применить.** Deploys → **Trigger deploy → Clear cache and deploy site** (переменные читаются при деплое).
3. **Проверить функцию.** Открой в браузере `https://<имя-сайта>.netlify.app/.netlify/functions/bot` — должен быть текст `Chess trainer bot is running`. Если 404 — сайт задеплоен не из Git (см. предупреждение в Шаге 1A).
4. **Подключить вебхук.** Открой в браузере одну ссылку (подставь свои значения):
   ```
   https://api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://<имя-сайта>.netlify.app/.netlify/functions/bot
   ```
   Ответ должен быть `{"ok":true,...}`.
5. Проверка вебхука (при проблемах): `https://api.telegram.org/bot<ТОКЕН>/getWebhookInfo`.
6. Готово: нажми в боте `/start` — придёт приветствие с кнопкой запуска.

Для Vercel то же самое, но URL функции в setWebhook — `https://<имя>.vercel.app/api/bot`.

Тарифы: Netlify free — 125 000 вызовов функций в месяц; на приветствия `/start` это не потратить.

---

## Шаг 5. Локальная отладка в Telegram (без хостинга)

Telegram требует HTTPS, localhost напрямую не открыть:

```bash
npm i -g netlify-cli        # или cloudflared / ngrok
netlify dev --live          # даст публичный https-адрес локального сервера
```

Вставь выданный адрес в BotFather → Menu Button, меняй код — изменения видны на телефоне сразу.

---

## Чеклист после запуска

| Что проверить | Где в коде |
|---|---|
| Приложение растянуто на весь экран | `TG.init()` → `expand()` (`js/tg.js`) |
| Свайпы Telegram не мешают доске | `touch-action: none` на `.board` (`css/style.css`) |
| Вибрация на ходах/ошибках | `TG.tap/move/success/error` |
| Прогресс переживает переустановку Telegram | `Store.init()` ← CloudStorage (`js/store.js`) |
| В светлой теме Telegram всё читаемо | `TG.applyTheme()` |
| Офлайн: авиарежим → приложение открывается | `sw.js` |
| Обновления дошли пользователям | бамп `CACHE` в `sw.js` + `?v=` в `index.html` при каждом релизе |

Вне Telegram приложение работает как обычный сайт — Telegram-фичи отключаются безопасно.

## Частые грабли

1. **«Адрес недействителен» в BotFather** — нет HTTPS или опечатка.
2. **Белое окно** — открой URL браузером, посмотри консоль (F12); почти всегда 404 из-за неправильной корневой папки.
3. **Функция 404 на Netlify** — сайт задеплоен drag&drop, а не из Git. Переподключи репозиторий.
4. **Вебхук молчит** — проверь `getWebhookInfo`: поле `last_error_message` покажет причину (обычно не тот URL или не применились переменные окружения).
5. **Пользователи видят старую версию** — забыт бамп `CACHE`/`?v=`.
6. **Прогресс «пропал» при смене бота** — CloudStorage привязан к паре бот+пользователь, это ограничение Telegram.

## Итоговый порядок (копипаста)

```
Netlify (полный):
1. GitHub → залить проект (с netlify/ и netlify.toml, без tools/)
2. app.netlify.com → Add new site → Import from GitHub → Deploy
3. Site configuration → Environment variables: BOT_TOKEN, APP_URL
4. Deploys → Trigger deploy → Clear cache and deploy
5. t.me/BotFather → /newbot → создать бота
6. /mybots → Bot Settings → Menu Button → URL сайта
7. Открыть: api.telegram.org/bot<ТОКЕН>/setWebhook?url=https://<сайт>.netlify.app/.netlify/functions/bot
8. Нажать /start в боте → кнопка «♞ Тренироваться»

GitHub Pages (минимум):
1. GitHub → залить проект → Settings → Pages → main → Save
2. BotFather → /mybots → Bot Settings → Menu Button → URL сайта
3. Открыть бота → кнопка меню → играть
```

## Напоминания о тренировке (бесплатно, без сервера-DB)

Пользователь включает в Профиле → Настройки → «🔔 Напоминание о тренировке» и выбирает час.
Схема: мини-приложение шлёт Telegram initData на функцию → она проверяет подпись секретом бота
(подделать нельзя), сохраняет chat_id и час в Netlify Blobs (встроенный key-value, бесплатный).
Ежечасный cron (UTC) сверяет локальный час каждого подписчика и шлёт одно сообщение в день
с кнопкой «♞ Тренироваться» (web_app).

Что нужно после деплоя (переменные уже есть: BOT_TOKEN, APP_URL — ничего нового):
1. Убедиться, что в Netlify включены Scheduled Functions (Settings → Functions; на бесплатном тарифе доступно).
2. Проверить cron вручную: откройте https://<сайт>.netlify.app/.netlify/functions/reminder-cron —
   ответ вида «reminder cron: sent 0, skipped 0».
3. В Telegram-приложении включить напоминание — статус станет «✓ Напомню в Telegram в 19:00».

Файлы: netlify/functions/reminder-subscribe.js (подписка/отписка + валидация initData),
netlify/functions/reminder-cron.js (планировщик), расписание в netlify.toml.
