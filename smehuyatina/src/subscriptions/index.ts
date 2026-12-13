import { GLOBAL_DEFAULT_LIMIT, getPlans, type Env, type PlanId } from "../config";
import { getUsage, addUsage } from "../database";
import { today } from "../utils";
export type QuotaResult = { ok: true } | { ok: false; reason: "daily"; used: number; limit: number } | { ok: false; reason: "global" };
export async function checkQuota(env: Env, ownerId: number, plan: PlanId): Promise<QuotaResult> {
  const day = today(), limit = getPlans(env)[plan].dailyRequests, used = await getUsage(env.DB, ownerId, day);
  if (used >= limit) return { ok: false, reason: "daily", used, limit };
  const globalLimit = Number(env.GLOBAL_DAILY_LIMIT) || GLOBAL_DEFAULT_LIMIT;
  if ((await getUsage(env.DB, 0, day)) >= globalLimit) return { ok: false, reason: "global" };
  return { ok: true };
}
export async function consumeQuota(env: Env, ownerId: number, chars: number): Promise<void> {
  const day = today(); await addUsage(env.DB, ownerId, day, chars); await addUsage(env.DB, 0, day, chars);
}
