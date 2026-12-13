import { InlineKeyboard, type Bot, type Context } from "grammy";
import { AIError } from "../ai";
import { getPlans, type Env } from "../config";
import { addMessage, bumpMsgCount, effectivePlan, getGroup, hitRate, upsertUser } from "../database";
import { extractFacts, generateReply, saveExchange, type ReplyInput } from "../memory";
import { allowRate } from "../middleware";
import { checkQuota, consumeQuota } from "../subscriptions";
import { clip } from "../utils";
import { sendLong } from "../utils/telegram";

const AI_ERRORS: Record<string, string> = {
  rate_limit: "Нейросеть сейчас перегружена 🥵 Попробуй через минуту.",
  timeout: "Я задумался слишком надолго и завис 😵 Повтори, пожалуйста.",
  empty: "Хм, мысль не родилась. Скажи по-другому? 🤔",
  upstream: "Что-то сломалось на моей стороне 🛠 Попробуй позже.",
};

export function registerMessages(bot: Bot, env: Env, wait: (p: Promise<unknown>) => void): void {
  bot.on("message:text", async (ctx: Context) => {
    const msg = ctx.message!, from = ctx.from, chat = ctx.chat!;
    if (!from || from.is_bot) return;
    let text = msg.text!.trim();
    if (!text || text.startsWith("/")) return;
    const isGroup = chat.type === "group" || chat.type === "supergroup";
    if (chat.type === "channel") return;
    const name = from.first_name || from.username || "Аноним";
    let chargeOwner = from.id;
    let quotaPlanOverride = false;
    if (isGroup) {
      const g = await getGroup(env, chat.id, "title" in chat ? chat.title : undefined);
      if (!g.enabled || g.mode === "off") return;
      const uname = (ctx.me.username as string).toLowerCase();
      const mentioned = text.toLowerCase().includes(`@${uname}`);
      const isReplyToMe = msg.reply_to_message?.from?.id === ctx.me.id;
      let triggered = mentioned || isReplyToMe;
      if (mentioned) text = text.replace(new RegExp(`@${uname}`, "ig"), "").trim() || "привет";
      if (!triggered) {
        await addMessage(env.DB, { chat_id: chat.id, user_id: from.id, name, role: "user", content: clip(text, 1000) }, 40);
        if (g.mode === "active" && Math.random() < 0.12 && (await hitRate(env.DB, `gcd:${chat.id}`, Math.max(10, g.cooldown))) === 1) {
          triggered = true; chargeOwner = chat.id; quotaPlanOverride = true;
        } else return;
      }
      if ((await hitRate(env.DB, `gf:${chat.id}`, 60)) > 8) return;
    }
    const user = await upsertUser(env.DB, { id: from.id, username: from.username, first_name: from.first_name });
    const plan = quotaPlanOverride ? "free" : effectivePlan(user);
    const cfg = getPlans(env)[plan];
    const rate = await allowRate(env, `u:${from.id}`, cfg.perMinute);
    if (!rate.allowed) { if (rate.count === cfg.perMinute + 1 && !isGroup) await ctx.reply("Помедленнее, я не успеваю 🐢"); return; }
    const quota = await checkQuota(env, chargeOwner, plan);
    if (!quota.ok) {
      if (quota.reason === "global") return void (await ctx.reply("Сегодня я перегружен запросами 🥵 Загляни завтра."));
      if (isGroup && quotaPlanOverride) return;
      const kb = new InlineKeyboard().text("⭐ Premium", "m:premium");
      return void (await ctx.reply(`Лимит на сегодня исчерпан (${quota.used}/${quota.limit}) 😴 Он обновится в 00:00 UTC.` +
        (plan === "free" ? `\nС Premium — до ${getPlans(env).premium.dailyRequests} запросов в день.` : ""),
        isGroup ? undefined : { reply_markup: kb }));
    }
    await ctx.replyWithChatAction("typing").catch(() => {});
    const input: ReplyInput = { user, plan, chatId: isGroup ? chat.id : user.id, isGroup, text: clip(text, 2000), name };
    try {
      const reply = await generateReply(env, input);
      await sendLong(ctx, reply, isGroup ? msg.message_id : undefined);
      await consumeQuota(env, chargeOwner, reply.length);
      if (isGroup || user.memory_on) await saveExchange(env, input, reply);
      if (!isGroup && user.memory_on) {
        const n = await bumpMsgCount(env.DB, user.id);
        if (n % 8 === 0) wait(extractFacts(env, user, plan));
      }
    } catch (e) {
      console.error("reply error", e);
      const kind = e instanceof AIError ? e.kind : "upstream";
      await ctx.reply(AI_ERRORS[kind] ?? AI_ERRORS.upstream).catch(() => {});
    }
  });
}
