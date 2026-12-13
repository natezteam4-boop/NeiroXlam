import type { Bot, Context } from "grammy";
import { InlineKeyboard } from "grammy";
import { adminIds, getPlans, type Env } from "../config";
import { addFacts, clearHistory, effectivePlan, getGroup, upsertUser } from "../database";
import { groupKb } from "../keyboards";
import { groupView, renderView, type ViewName } from "../handlers/views";
import { esc, clip } from "../utils";
export const isPrivate = (ctx: Context): boolean => ctx.chat?.type === "private";
export async function isGroupAdmin(ctx: Context, userId: number): Promise<boolean> {
  try { const m = await ctx.getChatMember(userId); return m.status === "creator" || m.status === "administrator"; }
  catch { return false; }
}
export function registerCommands(bot: Bot, env: Env): void {
  const show = async (ctx: Context, name: ViewName) => {
    if (!ctx.from) return;
    if (!isPrivate(ctx)) {
      await ctx.reply("Это работает в личке 👇", { reply_markup: new InlineKeyboard().url("Открыть личку", `https://t.me/${(ctx.me.username as string)}`) });
      return;
    }
    const user = await upsertUser(env.DB, { id: ctx.from.id, username: ctx.from.username, first_name: ctx.from.first_name });
    const v = await renderView(name, env, user, (ctx.me.username as string));
    await ctx.reply(v.text, { parse_mode: "HTML", reply_markup: v.kb });
  };
  bot.command("start", async (ctx) => {
    if (!isPrivate(ctx)) return void (await ctx.reply("Я тут 😈 Упомяни меня или ответь на моё сообщение. Админы: /group — настройки."));
    await show(ctx, "main");
  });
  bot.command("help", async (ctx) => {
    if (!isPrivate(ctx)) return void (await ctx.reply("Упомяни меня или ответь на моё сообщение. Админы: /group. Остальное — в личке."));
    await show(ctx, "help");
  });
  bot.command("profile", (ctx) => show(ctx, "profile"));
  bot.command("memory", (ctx) => show(ctx, "memory"));
  bot.command("premium", (ctx) => show(ctx, "premium"));
  bot.command("settings", (ctx) => show(ctx, "settings"));
  bot.command("clear", (ctx) => show(ctx, "clearh"));
  bot.command("remember", async (ctx) => {
    if (!ctx.from || !isPrivate(ctx)) return;
    const text = clip((ctx.match ?? "").trim(), 200);
    if (!text) return void (await ctx.reply("Напиши, что запомнить: /remember я люблю кофе"));
    const user = await upsertUser(env.DB, { id: ctx.from.id, username: ctx.from.username, first_name: ctx.from.first_name });
    const max = getPlans(env)[effectivePlan(user)].maxFacts;
    const added = await addFacts(env.DB, user.id, [text], max);
    await ctx.reply(added ? "🧠 Запомнил!" : "Либо я уже это знаю, либо память заполнена (/memory).");
  });
  bot.command("group", async (ctx) => {
    if (isPrivate(ctx) || !ctx.from) return void (await ctx.reply("Эта команда — для групп."));
    if (!(await isGroupAdmin(ctx, ctx.from.id))) return void (await ctx.reply("Только админы группы."));
    const g = await getGroup(env, ctx.chat.id, "title" in ctx.chat ? ctx.chat.title : undefined);
    await ctx.reply(groupView(g), { parse_mode: "HTML", reply_markup: groupKb(g) });
  });
  bot.command("stats", async (ctx) => {
    if (!ctx.from || !adminIds(env).includes(ctx.from.id)) return;
    const q = async (sql: string) => (await env.DB.prepare(sql).first<{ c: number }>())?.c ?? 0;
    await ctx.reply(`Пользователей: ${await q("SELECT COUNT(*) c FROM users")}\n` +
      `Premium: ${await q("SELECT COUNT(*) c FROM users WHERE plan='premium' AND premium_until>strftime('%s','now')")}\n` +
      `Групп: ${await q("SELECT COUNT(*) c FROM groups WHERE enabled=1")}\n` +
      `Запросов сегодня: ${await q("SELECT COALESCE(SUM(count),0) c FROM usage WHERE owner_id=0 AND day=date('now')")}`);
  });
}
export { clearHistory, esc };
