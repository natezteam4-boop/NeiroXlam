import { Bot } from "grammy";
import type { BotFullInfo } from "grammy/types";
import { registerCommands } from "../commands";
import type { Env } from "../config";
import { setGroup } from "../database";
import { registerCallbacks } from "../handlers/callbacks";
import { registerMessages } from "../handlers/messages";
import { dedupe } from "../middleware";
import { registerPayments } from "../payments";
import { mainMenu } from "../keyboards";
export function createBot(env: Env, wait: (p: Promise<unknown>) => void, botInfo?: BotFullInfo): Bot {
  const bot = new Bot(env.BOT_TOKEN, botInfo ? { botInfo } : undefined);
  bot.use(dedupe(env)); registerPayments(bot, env); registerCommands(bot, env); registerCallbacks(bot, env);
  bot.on("my_chat_member", async (ctx) => {
    const u = ctx.myChatMember; if (u.chat.type === "private") return;
    const status = u.new_chat_member.status;
    if (status === "member" || status === "administrator") {
      await setGroup(env, u.chat.id, { enabled: 1 });
      await ctx.reply("😈 СмеХуятина в чате! Упомяните меня или ответьте на моё сообщение. Админы: /group — настройки.").catch(() => {});
    } else if (status === "left" || status === "kicked") await setGroup(env, u.chat.id, { enabled: 0 });
  });
  registerMessages(bot, env, wait);
  bot.catch((err) => { console.error("bot error", err.error); if (err.ctx.message?.successful_payment) throw err.error; });
  return bot;
}
export { mainMenu };
