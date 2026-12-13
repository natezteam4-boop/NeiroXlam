import { InlineKeyboard, type Bot, type Context } from "grammy";
import type { Env } from "../config";
import { clearFacts, clearHistory, getGroup, setGroup, updateUserSettings, upsertUser, type GroupRow } from "../database";
import { groupKb, mainMenu } from "../keyboards";
import { createPremiumInvoice } from "../payments";
import { isGroupAdmin } from "../commands";
import { groupView, renderView, type ViewName } from "./views";

export function registerCallbacks(bot: Bot, env: Env): void {
  bot.on("callback_query:data", async (ctx: Context) => {
    const from = ctx.from!;
    const data = ctx.callbackQuery!.data!;
    const [kind, a, b] = data.split(":");
    let toast: string | undefined;
    const edit = async (text: string, kb: InlineKeyboard) => {
      try { await ctx.editMessageText(text, { parse_mode: "HTML", reply_markup: kb }); }
      catch (e) { if (!String(e).includes("message is not modified")) throw e; }
    };
    try {
      if (kind === "g") {
        if (ctx.chat?.type === "private" || !ctx.chat) return void (await ctx.answerCallbackQuery());
        if (!(await isGroupAdmin(ctx, from.id))) return void (await ctx.answerCallbackQuery({ text: "Только для админов", show_alert: true }));
        const mode = b as GroupRow["mode"];
        if (a === "mode" && ["mention", "active", "off"].includes(mode)) {
          const g = await setGroup(env, ctx.chat.id, { mode, enabled: mode === "off" ? 0 : 1 });
          await edit(groupView(g), groupKb(g));
        }
        return void (await ctx.answerCallbackQuery());
      }
      if (ctx.chat?.type !== "private") return void (await ctx.answerCallbackQuery());
      const user = await upsertUser(env.DB, { id: from.id, username: from.username, first_name: from.first_name });
      const me = ctx.me.username as string;
      const render = async (name: ViewName) => {
        const fresh = await upsertUser(env.DB, { id: from.id, username: from.username, first_name: from.first_name });
        const v = await renderView(name, env, fresh, me);
        await edit(v.text, v.kb);
      };
      if (kind === "m") await render((a as ViewName) ?? "main");
      else if (kind === "s") {
        if (a === "tone" && ["meme", "balanced", "serious"].includes(b)) await updateUserSettings(env.DB, user.id, { tone: b });
        if (a === "mem") await updateUserSettings(env.DB, user.id, { memory_on: user.memory_on ? 0 : 1 });
        await render("settings");
      } else if (kind === "c") {
        if (a === "hist" && b === "ask") await render("clearh");
        else if (a === "hist" && b === "yes") { await clearHistory(env.DB, user.id); toast = "Диалог очищен 🧹"; await render("memory"); }
        else if (a === "facts" && b === "ask") await render("clearf");
        else if (a === "facts" && b === "yes") { await clearFacts(env.DB, user.id); toast = "Забыл всё 🫥"; await render("memory"); }
      } else if (kind === "p") {
        if (a === "buy") {
          const link = await createPremiumInvoice(ctx.api, env, user.id);
          await ctx.reply("Счёт готов 👇 Premium включится сразу после подтверждения оплаты.", { reply_markup: new InlineKeyboard().url("⭐ Оплатить Stars", link) });
        } else if (a === "cancel" && user.sub_charge_id) {
          await ctx.api.editUserStarSubscription(user.id, user.sub_charge_id, true);
          toast = "Автопродление отключено. Premium действует до конца оплаченного срока.";
        }
      }
    } catch (e) { console.error("callback error", e); toast = "Что-то пошло не так, попробуй ещё раз"; }
    await ctx.answerCallbackQuery(toast ? { text: toast, show_alert: toast.length > 40 } : undefined).catch(() => {});
  });
}
export { mainMenu, getGroup };
