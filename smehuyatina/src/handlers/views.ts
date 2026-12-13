import { InlineKeyboard } from "grammy";
import { getPlans, type Env } from "../config";
import { countFacts, effectivePlan, getUsage, listFacts, type GroupRow, type UserRow } from "../database";
import { backKb, mainMenu } from "../keyboards";
import { esc, fmtDate, today } from "../utils";
export type ViewName = "main" | "chat" | "memory" | "premium" | "profile" | "settings" | "help" | "clearh" | "clearf";
export interface View { text: string; kb: InlineKeyboard }
const TONES: Record<string, string> = { meme: "😈 Мемный", balanced: "🙂 Сбалансированный", serious: "🧐 Серьёзный" };
export async function renderView(name: ViewName, env: Env, user: UserRow, botUsername: string): Promise<View> {
  const plans = getPlans(env), plan = effectivePlan(user), cfg = plans[plan];
  switch (name) {
    case "main": return { text: "😈 <b>СмеХуятина AI</b>\nТвой мемный AI-друг. Просто напиши мне что-нибудь — или выбери раздел:", kb: mainMenu() };
    case "chat": return { text: "💬 <b>Общение</b>\nПиши любое сообщение прямо сюда — я отвечу. В группе упомяни меня через @" + esc(botUsername) + " или ответь на моё сообщение.", kb: new InlineKeyboard().url("➕ Добавить в группу", `https://t.me/${botUsername}?startgroup=true`).row().text("🆕 Новая тема", "c:hist:ask").row().text("◀️ В меню", "m:main") };
    case "memory": {
      const facts = await listFacts(env.DB, user.id, cfg.maxFacts);
      const list = facts.length ? facts.map((f, i) => `${i + 1}. ${esc(f.fact)}`).join("\n") : "Пока ничего не запомнил.";
      return { text: `🧠 <b>Моя память</b> (${facts.length}/${cfg.maxFacts})\n\n${list}\n\nДобавить вручную: <code>/remember я люблю кофе</code>`, kb: new InlineKeyboard().text("🧹 Забыть факты", "c:facts:ask").text("🗑 Очистить диалог", "c:hist:ask").row().text("◀️ В меню", "m:main") };
    }
    case "premium": {
      const p = plans.premium, f = plans.free;
      const head = plan === "premium" ? `⭐ <b>Premium активен</b> до ${fmtDate(user.premium_until)}\n\n` : "⭐ <b>Premium</b>\n\n";
      const body = `<b>FREE:</b> ${f.dailyRequests} запросов/день, память ${f.maxFacts} фактов + ${f.historyLimit} сообщений.\n` +
        `<b>PREMIUM:</b> ${p.dailyRequests} запросов/день, память ${p.maxFacts} фактов + ${p.historyLimit} сообщений, длинные ответы, приоритетная обработка` +
        (env.PREMIUM_AI_PROVIDER === "deepseek" && env.DEEPSEEK_API_KEY ? ", расширенная модель" : "") +
        `.\n\nЦена: <b>${p.priceStars} ⭐ / 30 дней</b> (автопродление, отмена в любой момент).`;
      const kb = new InlineKeyboard().text(plan === "premium" ? `➕ Продлить за ${p.priceStars} ⭐` : `⭐ Купить за ${p.priceStars} Stars`, "p:buy").row();
      if (plan === "premium" && user.sub_charge_id) kb.text("🚫 Отключить автопродление", "p:cancel").row();
      kb.text("◀️ В меню", "m:main"); return { text: head + body, kb };
    }
    case "profile": {
      const used = await getUsage(env.DB, user.id, today()), facts = await countFacts(env.DB, user.id);
      return { text: `👤 <b>Профиль</b>\n\nИмя: ${esc(user.first_name ?? "—")}\nID: <code>${user.id}</code>\n` +
        `Тариф: <b>${cfg.title}</b>${plan === "premium" ? ` (до ${fmtDate(user.premium_until)})` : ""}\n` +
        `Запросы сегодня: ${used}/${cfg.dailyRequests}\nФактов в памяти: ${facts}\nХарактер: ${TONES[user.tone] ?? user.tone}`, kb: backKb() };
    }
    case "settings": {
      const kb = new InlineKeyboard();
      for (const [id, label] of Object.entries(TONES)) kb.text(`${user.tone === id ? "✅ " : ""}${label}`, `s:tone:${id}`).row();
      kb.text(user.memory_on ? "🧠 Память: ВКЛ (выключить)" : "🧠 Память: ВЫКЛ (включить)", "s:mem:toggle").row().text("◀️ В меню", "m:main");
      return { text: "⚙️ <b>Настройки</b>\nВыбери характер общения и управляй памятью.", kb };
    }
    case "help": return { text: "ℹ️ <b>Помощь</b>\n\n/start — меню\n/profile — профиль и лимиты\n/memory — что я о тебе помню\n/remember <i>текст</i> — запомнить факт\n/clear — очистить диалог\n/premium — тарифы\n/settings — настройки\n\nВ группах: упомяни меня или ответь на моё сообщение. Админы настраивают меня через /group.", kb: backKb() };
    case "clearh": return { text: "🗑 Очистить историю диалога? Факты о тебе останутся.", kb: new InlineKeyboard().text("✅ Да, очистить", "c:hist:yes").text("Отмена", "m:memory") };
    case "clearf": return { text: "🧹 Удалить все запомненные факты о тебе?", kb: new InlineKeyboard().text("✅ Да, забыть", "c:facts:yes").text("Отмена", "m:memory") };
  }
}
export function groupView(g: GroupRow): string {
  const modes = { mention: "по упоминанию и reply", active: "активный (иногда сам вставляет реплики)", off: "выключен" } as const;
  return `⚙️ <b>Настройки группы</b>\nРежим: <b>${modes[g.mode]}</b>`;
}
