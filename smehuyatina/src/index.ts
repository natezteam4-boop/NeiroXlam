import { Bot, webhookCallback } from "grammy";
import type { BotFullInfo } from "grammy/types";
import { createBot } from "./bot";
import type { Env } from "./config";
import { cleanup, expirePremium } from "./database";
async function getBotInfo(env: Env): Promise<BotFullInfo> {
  const cached = await env.KV.get<BotFullInfo>("botinfo", "json");
  if (cached) return cached;
  const tmp = new Bot(env.BOT_TOKEN); await tmp.init();
  await env.KV.put("botinfo", JSON.stringify(tmp.botInfo)); return tmp.botInfo;
}
async function maintenance(env: Env): Promise<void> {
  const expired = await expirePremium(env.DB), api = new Bot(env.BOT_TOKEN).api;
  for (const id of expired) await api.sendMessage(id, "⭐ Срок Premium закончился. Вернуться на Premium можно в /premium.").catch(() => {});
  await cleanup(env.DB);
}
export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/health") return new Response("ok");
    if (url.pathname !== "/webhook" || req.method !== "POST") return new Response("Not found", { status: 404 });
    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) return new Response("Not configured", { status: 500 });
    const bot = createBot(env, (p) => ctx.waitUntil(p), await getBotInfo(env));
    return webhookCallback(bot, "cloudflare-mod", { secretToken: env.WEBHOOK_SECRET })(req);
  },
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> { ctx.waitUntil(maintenance(env)); },
} satisfies ExportedHandler<Env>;
