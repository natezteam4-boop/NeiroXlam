// Использование: BOT_TOKEN=... WORKER_URL=https://xxx.workers.dev WEBHOOK_SECRET=... npm run webhook
const { BOT_TOKEN, WORKER_URL, WEBHOOK_SECRET } = process.env;
if (!BOT_TOKEN || !WORKER_URL || !WEBHOOK_SECRET) {
  console.error("Нужны переменные BOT_TOKEN, WORKER_URL, WEBHOOK_SECRET");
  process.exit(1);
}
const api = (method, body) =>
  fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json());

console.log(await api("setWebhook", {
  url: `${WORKER_URL.replace(/\/$/, "")}/webhook`,
  secret_token: WEBHOOK_SECRET,
  allowed_updates: ["message", "callback_query", "pre_checkout_query", "my_chat_member"],
  drop_pending_updates: true,
}));
console.log(await api("setMyCommands", {
  commands: [
    { command: "start", description: "Главное меню" },
    { command: "help", description: "Помощь" },
    { command: "profile", description: "Профиль и лимиты" },
    { command: "memory", description: "Моя память" },
    { command: "clear", description: "Очистить диалог" },
    { command: "premium", description: "Premium за Stars" },
    { command: "settings", description: "Настройки" },
  ],
}));
