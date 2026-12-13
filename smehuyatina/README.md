# 😈 СмеХуятина AI — Natez Team

Telegram-бот с характером на Cloudflare Workers: grammY + Workers AI (GLM 4.7 Flash) + D1 + KV + Telegram Stars.

## Возможности
- AI Provider Layer (`src/ai`): Workers AI по умолчанию, DeepSeek включается конфигом. Таймауты, лимиты, ошибки обработаны.
- Personality Engine (`src/personality`): характер правится в коде или без деплоя через KV-ключ `persona`.
- Память в D1: история диалога, факты (авто-извлечение + `/remember`), очистка, полная изоляция пользователей.
- Группы: ответы по упоминанию/reply, активный режим, антифлуд, `/group` для админов, отключение бота.
- Premium за Telegram Stars (подписка 30 дней, автопродление): invoice, `pre_checkout_query`, `successful_payment`, идемпотентность по `charge_id`, возвраты `/refund`, отмена автопродления, автоистечение (cron).
- Лимиты: дневные по тарифам, глобальный дневной лимит проекта, rate limit в минуту, дедупликация апдейтов.

## Быстрый старт
```bash
npm install
npx wrangler login
npx wrangler d1 create smehuyatina        # id → wrangler.toml (database_id)
npx wrangler kv namespace create KV       # id → wrangler.toml (kv_namespaces.id)
npm run migrate:remote
```

### Секреты (никогда не коммить)
```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put WEBHOOK_SECRET
npx wrangler secret put ADMIN_IDS
# опционально: npx wrangler secret put DEEPSEEK_API_KEY
```

### Workers AI
Включён binding `[ai]` в `wrangler.toml`, отдельного ключа не нужно. Модель задаётся через `AI_MODEL`; проверьте актуальное имя модели и доступность в каталоге Workers AI перед деплоем.

### Деплой и webhook
```bash
npm run deploy
BOT_TOKEN=... WORKER_URL=https://smehuyatina-bot.<account>.workers.dev WEBHOOK_SECRET=... npm run webhook
```

### Переключение на DeepSeek
- Для всех: `AI_PROVIDER = "deepseek"` + секрет `DEEPSEEK_API_KEY`.
- Только для Premium: `PREMIUM_AI_PROVIDER = "deepseek"` + секрет.

### Конфигурация
В `wrangler.toml`: `FREE_DAILY_LIMIT`, `PREMIUM_DAILY_LIMIT`, `PREMIUM_PRICE_STARS`, `GLOBAL_DAILY_LIMIT`.

## Разработка
```bash
npm install
npm run typecheck && npm test
npm run migrate:local && npm run dev
```
Для локальных секретов создайте `.dev.vars` (в `.gitignore`).

## Перед запуском
Живой запуск, Workers AI, D1 и реальные платежи Telegram Stars требуют проверки после настройки Cloudflare и Telegram. Тесты покрывают отдельные функции; они не подтверждают работу интеграций с внешними сервисами.
