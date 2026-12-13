import { getProvider } from "../ai";
import type { ChatMessage } from "../ai";
import { getPlans, type Env, type PlanId } from "../config";
import { addFacts, addMessage, getHistory, listFacts, type UserRow } from "../database";
import { buildSystemPrompt, loadPersona } from "../personality";
import { clip } from "../utils";
export interface ReplyInput { user: UserRow; plan: PlanId; chatId: number; isGroup: boolean; text: string; name: string; }
export async function generateReply(env: Env, p: ReplyInput): Promise<string> {
  const plan = getPlans(env)[p.plan];
  const facts = p.user.memory_on ? (await listFacts(env.DB, p.user.id, plan.maxFacts)).map((f) => f.fact) : [];
  const persona = await loadPersona(env);
  const system = buildSystemPrompt({ tone: p.user.tone, facts, isGroup: p.isGroup, userName: p.name }, persona);
  let history: ChatMessage[] = [];
  if (p.isGroup || p.user.memory_on) {
    const rows = await getHistory(env.DB, p.chatId, p.isGroup ? 20 : plan.historyLimit);
    history = rows.map((r) => ({ role: r.role === "assistant" ? "assistant" : "user",
      content: p.isGroup && r.role === "user" ? `${r.name ?? "Аноним"}: ${r.content}` : r.content }));
  }
  const userContent = p.isGroup ? `${p.name}: ${p.text}` : p.text;
  return getProvider(env, p.plan).chat([{ role: "system", content: system }, ...history, { role: "user", content: userContent }], { maxTokens: plan.maxTokens });
}
export async function saveExchange(env: Env, p: ReplyInput, reply: string, skipUser = false): Promise<void> {
  const keep = p.isGroup ? 40 : getPlans(env)[p.plan].historyLimit;
  if (!skipUser) await addMessage(env.DB, { chat_id: p.chatId, user_id: p.user.id, name: p.name, role: "user", content: clip(p.text, 2000) }, keep);
  await addMessage(env.DB, { chat_id: p.chatId, user_id: 0, name: null, role: "assistant", content: clip(reply, 2000) }, keep);
}
export async function extractFacts(env: Env, user: UserRow, plan: PlanId): Promise<number> {
  const cfg = getPlans(env)[plan], rows = await getHistory(env.DB, user.id, 8);
  const dialog = rows.filter((r) => r.role === "user").map((r) => `- ${r.content}`).join("\n");
  if (!dialog) return 0;
  try {
    const out = await getProvider(env, "free").chat([
      { role: "system", content: "Извлеки из реплик пользователя устойчивые факты и предпочтения (имя, интересы, профессия, город, что нравится/не нравится). Не включай пароли, платёжные и паспортные данные. Верни ТОЛЬКО JSON-массив коротких строк на русском (до 3 штук), либо []." },
      { role: "user", content: dialog },
    ], { maxTokens: 200, temperature: 0.2 });
    const m = /\[[\s\S]*\]/.exec(out); if (!m) return 0;
    const arr = JSON.parse(m[0]); if (!Array.isArray(arr)) return 0;
    const facts = arr.filter((x): x is string => typeof x === "string" && x.length > 2 && x.length <= 200).slice(0, 3);
    return addFacts(env.DB, user.id, facts, cfg.maxFacts);
  } catch (e) { console.warn("extractFacts failed", e); return 0; }
}
