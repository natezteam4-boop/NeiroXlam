import type { Api, Bot, Context } from "grammy";
import { adminIds, getPlans, type Env } from "../config";
import { getPayment, markRefunded, recordAndActivate, upsertUser } from "../database";
import { esc, fmtDate } from "../utils";
import { mainMenu } from "../keyboards";
export const parsePayload = (p: string): number | null => { const m = /^premium:(\d+)$/.exec(p); return m ? Number(m[1]) : null; };
export function validatePreCheckout(q: { from: { id: number }; currency: string; total_amount: number; invoice_payload: string }, priceStars: number): string | null {
  if (q.currency !== "XTR") return "Неверная валюта платежа.";
  if (parsePayload(q.invoice_payload) !== q.from.id) return "Этот счёт выставлен другому пользователю.";
  if (q.total_amount !== priceStars) return "Цена изменилась — запроси счёт заново.";
  return null;
}
export async function createPremiumInvoice(api: Api, env: Env, userId: number): Promise<string> {
  const plan = getPlans(env).premium;
  return api.createInvoiceLink("СмеХуятина Premium ⭐", "30 дней Premium: больше запросов, расширенная память, приоритетная обработка.",
    `premium:${userId}`, "", "XTR", [{ label: "Premium · 30 дней", amount: plan.priceStars }], { subscription_period: plan.periodSeconds });
}
export function registerPayments(bot: Bot, env: Env): void {
  bot.on("pre_checkout_query", async (ctx) => {
    const err = validatePreCheckout(ctx.preCheckoutQuery, getPlans(env).premium.priceStars);
    if (err) await ctx.answerPreCheckoutQuery(false, err); else await ctx.answerPreCheckoutQuery(true);
  });
  bot.on("message:successful_payment", async (ctx: Context) => {
    const sp = ctx.message!.successful_payment!, userId = ctx.from!.id;
    if (parsePayload(sp.invoice_payload) !== userId || sp.currency !== "XTR") { console.error("payment payload mismatch", sp.telegram_payment_charge_id); return; }
    const user = await upsertUser(env.DB, { id: userId, username: ctx.from!.username, first_name: ctx.from!.first_name });
    const exp = (sp as { subscription_expiration_date?: number }).subscription_expiration_date ?? 0;
    const activated = await recordAndActivate(env.DB, {
      charge_id: sp.telegram_payment_charge_id, provider_charge_id: sp.provider_payment_charge_id,
      user_id: user.id, payload: sp.invoice_payload, amount: sp.total_amount, currency: sp.currency,
      is_recurring: !!(sp as { is_recurring?: boolean }).is_recurring, expires_at: exp,
    }, getPlans(env).premium.periodSeconds);
    if (activated) {
      const fresh = await upsertUser(env.DB, { id: userId, username: ctx.from!.username, first_name: ctx.from!.first_name });
      await ctx.reply(`🎉 Premium активирован до <b>${fmtDate(fresh.premium_until)}</b>. Спасибо, что с нами!`, { parse_mode: "HTML", reply_markup: mainMenu() });
    }
  });
  bot.command("refund", async (ctx) => {
    if (!ctx.from || !adminIds(env).includes(ctx.from.id)) return;
    const chargeId = ctx.match?.trim();
    if (!chargeId) return void (await ctx.reply("Использование: /refund <telegram_charge_id>"));
    const pay = await getPayment(env.DB, chargeId);
    if (!pay) return void (await ctx.reply("Платёж не найден."));
    if (pay.refunded) return void (await ctx.reply("Уже возвращён."));
    try {
      await ctx.api.refundStarPayment(pay.user_id, chargeId); await markRefunded(env.DB, chargeId, pay.user_id);
      await ctx.reply(`✅ Возврат выполнен, Premium пользователя ${pay.user_id} отключён.`);
      await ctx.api.sendMessage(pay.user_id, "💸 Платёж возвращён, Premium отключён.").catch(() => {});
    } catch (e) { await ctx.reply(`Ошибка возврата: ${esc(String(e))}`); }
  });
}
