import type { Env, PlanId } from "../config";
import { nowSec } from "../utils";

export interface UserRow {
  id: number; username: string | null; first_name: string | null; plan: string;
  premium_until: number; tone: string; memory_on: number; msg_count: number;
  sub_charge_id: string | null; created_at: number;
}
export interface MessageRow {
  id: number; chat_id: number; user_id: number; name: string | null;
  role: "user" | "assistant"; content: string;
}
export interface GroupRow {
  chat_id: number; title: string | null; enabled: number;
  mode: "mention" | "active" | "off"; cooldown: number;
}
export function effectivePlan(u: Pick<UserRow, "plan" | "premium_until">, now = nowSec()): PlanId {
  return u.plan === "premium" && u.premium_until > now ? "premium" : "free";
}
export async function upsertUser(db: D1Database, u: { id: number; username?: string; first_name?: string }): Promise<UserRow> {
  const row = await db.prepare(`INSERT INTO users(id, username, first_name, created_at) VALUES(?1, ?2, ?3, ?4)
    ON CONFLICT(id) DO UPDATE SET username = excluded.username, first_name = excluded.first_name RETURNING *`)
    .bind(u.id, u.username ?? null, u.first_name ?? null, nowSec()).first<UserRow>();
  return row!;
}
export async function updateUserSettings(db: D1Database, id: number, patch: { tone?: string; memory_on?: number }): Promise<void> {
  await db.prepare("UPDATE users SET tone = COALESCE(?2, tone), memory_on = COALESCE(?3, memory_on) WHERE id = ?1")
    .bind(id, patch.tone ?? null, patch.memory_on ?? null).run();
}
export async function bumpMsgCount(db: D1Database, id: number): Promise<number> {
  const r = await db.prepare("UPDATE users SET msg_count = msg_count + 1 WHERE id = ?1 RETURNING msg_count").bind(id).first<{ msg_count: number }>();
  return r?.msg_count ?? 0;
}
export async function addMessage(db: D1Database, m: { chat_id: number; user_id: number; name?: string | null; role: "user" | "assistant"; content: string }, keep: number): Promise<void> {
  await db.batch([
    db.prepare("INSERT INTO messages(chat_id, user_id, name, role, content, created_at) VALUES(?1,?2,?3,?4,?5,?6)").bind(m.chat_id, m.user_id, m.name ?? null, m.role, m.content, nowSec()),
    db.prepare(`DELETE FROM messages WHERE chat_id = ?1 AND id NOT IN
      (SELECT id FROM messages WHERE chat_id = ?1 ORDER BY id DESC LIMIT ?2)`).bind(m.chat_id, keep),
  ]);
}
export async function getHistory(db: D1Database, chatId: number, limit: number): Promise<MessageRow[]> {
  const { results } = await db.prepare("SELECT id, chat_id, user_id, name, role, content FROM messages WHERE chat_id = ?1 ORDER BY id DESC LIMIT ?2").bind(chatId, limit).all<MessageRow>();
  return results.reverse();
}
export async function clearHistory(db: D1Database, chatId: number): Promise<void> {
  await db.prepare("DELETE FROM messages WHERE chat_id = ?1").bind(chatId).run();
}
export async function listFacts(db: D1Database, userId: number, limit: number): Promise<{ id: number; fact: string }[]> {
  const { results } = await db.prepare("SELECT id, fact FROM facts WHERE user_id = ?1 ORDER BY id DESC LIMIT ?2").bind(userId, limit).all<{ id: number; fact: string }>();
  return results.reverse();
}
export async function countFacts(db: D1Database, userId: number): Promise<number> {
  const r = await db.prepare("SELECT COUNT(*) AS c FROM facts WHERE user_id = ?1").bind(userId).first<{ c: number }>();
  return r?.c ?? 0;
}
export async function addFacts(db: D1Database, userId: number, facts: string[], max: number): Promise<number> {
  const existing = (await listFacts(db, userId, 1000)).map((f) => f.fact.toLowerCase());
  let count = existing.length, added = 0;
  for (const f of facts) {
    const t = f.trim();
    if (!t || existing.includes(t.toLowerCase())) continue;
    if (count >= max) break;
    await db.prepare("INSERT INTO facts(user_id, fact, created_at) VALUES(?1,?2,?3)").bind(userId, t, nowSec()).run();
    existing.push(t.toLowerCase()); count++; added++;
  }
  return added;
}
export async function clearFacts(db: D1Database, userId: number): Promise<void> {
  await db.prepare("DELETE FROM facts WHERE user_id = ?1").bind(userId).run();
}
export async function getUsage(db: D1Database, owner: number, day: string): Promise<number> {
  const r = await db.prepare("SELECT count FROM usage WHERE owner_id = ?1 AND day = ?2").bind(owner, day).first<{ count: number }>();
  return r?.count ?? 0;
}
export async function addUsage(db: D1Database, owner: number, day: string, chars: number): Promise<void> {
  await db.prepare(`INSERT INTO usage(owner_id, day, count, out_chars) VALUES(?1, ?2, 1, ?3)
    ON CONFLICT(owner_id, day) DO UPDATE SET count = count + 1, out_chars = out_chars + ?3`).bind(owner, day, chars).run();
}
export async function hitRate(db: D1Database, key: string, windowSec: number): Promise<number> {
  const window = Math.floor(nowSec() / windowSec);
  const r = await db.prepare(`INSERT INTO rate_limits(key, window, count) VALUES(?1, ?2, 1)
    ON CONFLICT(key) DO UPDATE SET count = CASE WHEN window = excluded.window THEN count + 1 ELSE 1 END,
    window = excluded.window RETURNING count`).bind(key, window).first<{ count: number }>();
  return r?.count ?? 1;
}
export async function markUpdate(db: D1Database, updateId: number): Promise<boolean> {
  const r = await db.prepare("INSERT OR IGNORE INTO processed_updates(update_id, created_at) VALUES(?1, ?2)").bind(updateId, nowSec()).run();
  return (r.meta.changes ?? 0) > 0;
}
export async function getGroup(env: Env, chatId: number, title?: string): Promise<GroupRow> {
  const cached = await env.KV.get<GroupRow>(`g:${chatId}`, "json");
  if (cached) return cached;
  let row = await env.DB.prepare("SELECT * FROM groups WHERE chat_id = ?1").bind(chatId).first<GroupRow>();
  if (!row) {
    await env.DB.prepare("INSERT OR IGNORE INTO groups(chat_id, title, updated_at) VALUES(?1, ?2, ?3)").bind(chatId, title ?? null, nowSec()).run();
    row = { chat_id: chatId, title: title ?? null, enabled: 1, mode: "mention", cooldown: 30 };
  }
  await env.KV.put(`g:${chatId}`, JSON.stringify(row), { expirationTtl: 300 });
  return row;
}
export async function setGroup(env: Env, chatId: number, patch: Partial<Pick<GroupRow, "enabled" | "mode" | "cooldown">>): Promise<GroupRow> {
  await getGroup(env, chatId);
  await env.DB.prepare(`UPDATE groups SET enabled = COALESCE(?2, enabled), mode = COALESCE(?3, mode),
    cooldown = COALESCE(?4, cooldown), updated_at = ?5 WHERE chat_id = ?1`)
    .bind(chatId, patch.enabled ?? null, patch.mode ?? null, patch.cooldown ?? null, nowSec()).run();
  await env.KV.delete(`g:${chatId}`);
  return getGroup(env, chatId);
}
export interface PaymentInput {
  charge_id: string; provider_charge_id?: string; user_id: number; payload: string;
  amount: number; currency: string; is_recurring: boolean; expires_at: number;
}
export async function recordAndActivate(db: D1Database, p: PaymentInput, periodSeconds: number): Promise<boolean> {
  const now = nowSec();
  const res = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO payments(charge_id, provider_charge_id, user_id, payload, amount, currency,
      is_recurring, expires_at, activated, refunded, created_at) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,0,0,?9)`)
      .bind(p.charge_id, p.provider_charge_id ?? null, p.user_id, p.payload, p.amount, p.currency, p.is_recurring ? 1 : 0, p.expires_at, now),
    db.prepare(`UPDATE users SET plan = 'premium',
      premium_until = CASE WHEN ?3 > 0 THEN MAX(premium_until, ?3) ELSE MAX(premium_until, ?4) + ?5 END,
      sub_charge_id = CASE WHEN ?6 = 1 THEN ?2 ELSE sub_charge_id END
      WHERE id = ?1 AND EXISTS (SELECT 1 FROM payments WHERE charge_id = ?2 AND activated = 0)`)
      .bind(p.user_id, p.charge_id, p.expires_at, now, periodSeconds, p.is_recurring ? 1 : 0),
    db.prepare("UPDATE payments SET activated = 1 WHERE charge_id = ?1 AND activated = 0").bind(p.charge_id),
  ]);
  return (res[2].meta.changes ?? 0) > 0;
}
export async function getPayment(db: D1Database, chargeId: string): Promise<{ charge_id: string; user_id: number; refunded: number } | null> {
  return db.prepare("SELECT charge_id, user_id, refunded FROM payments WHERE charge_id = ?1").bind(chargeId).first();
}
export async function markRefunded(db: D1Database, chargeId: string, userId: number): Promise<void> {
  await db.batch([
    db.prepare("UPDATE payments SET refunded = 1 WHERE charge_id = ?1").bind(chargeId),
    db.prepare("UPDATE users SET plan = 'free', premium_until = 0, sub_charge_id = NULL WHERE id = ?1").bind(userId),
  ]);
}
export async function expirePremium(db: D1Database): Promise<number[]> {
  const now = nowSec();
  const { results } = await db.prepare("SELECT id FROM users WHERE plan = 'premium' AND premium_until <= ?1").bind(now).all<{ id: number }>();
  if (results.length) await db.prepare("UPDATE users SET plan = 'free', sub_charge_id = NULL WHERE plan = 'premium' AND premium_until <= ?1").bind(now).run();
  return results.map((r) => r.id);
}
export async function cleanup(db: D1Database): Promise<void> {
  const now = nowSec();
  await db.batch([
    db.prepare("DELETE FROM processed_updates WHERE created_at < ?1").bind(now - 86400),
    db.prepare("DELETE FROM rate_limits WHERE window < ?1").bind(Math.floor(now / 60) - 1440),
    db.prepare("DELETE FROM usage WHERE day < date('now','-60 day')"),
  ]);
}
