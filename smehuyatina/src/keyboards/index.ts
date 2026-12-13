import { InlineKeyboard } from "grammy";
import type { GroupRow } from "../database";
export const mainMenu = (): InlineKeyboard => new InlineKeyboard()
  .text("💬 Общение", "m:chat").text("🧠 Моя память", "m:memory").row()
  .text("⭐ Premium", "m:premium").text("👤 Профиль", "m:profile").row()
  .text("⚙️ Настройки", "m:settings").text("ℹ️ Помощь", "m:help");
export const backKb = (): InlineKeyboard => new InlineKeyboard().text("◀️ В меню", "m:main");
export function groupKb(g: GroupRow): InlineKeyboard {
  const mark = (m: string) => (g.mode === m ? "✅ " : "");
  return new InlineKeyboard().text(`${mark("mention")}Только по упоминанию`, "g:mode:mention").row()
    .text(`${mark("active")}Активный режим`, "g:mode:active").row()
    .text(g.enabled && g.mode !== "off" ? "🔇 Отключить бота" : "🔔 Включить бота", g.enabled && g.mode !== "off" ? "g:mode:off" : "g:mode:mention");
}
