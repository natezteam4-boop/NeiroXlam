import { GrammyError, type Context } from "grammy";
import { splitMessage } from "./index";
export async function sendLong(ctx: Context, text: string, replyTo?: number): Promise<void> {
  const parts = splitMessage(text, 4000);
  for (let i = 0; i < parts.length; i++) {
    const other = i === 0 && replyTo ? { reply_parameters: { message_id: replyTo, allow_sending_without_reply: true } } : {};
    for (let attempt = 0; attempt < 2; attempt++) {
      try { await ctx.reply(parts[i], other); break; }
      catch (e) {
        if (e instanceof GrammyError) {
          if (e.error_code === 429 && attempt === 0) { const wait = Math.min(e.parameters?.retry_after ?? 2, 5); await new Promise((r) => setTimeout(r, wait * 1000)); continue; }
          if (e.error_code === 403) return;
        }
        throw e;
      }
    }
  }
}
