export interface Env {
  AI: Ai; DB: D1Database; KV: KVNamespace; FILES?: R2Bucket;
  BOT_TOKEN: string; WEBHOOK_SECRET: string; ADMIN_IDS?: string;
  AI_PROVIDER?: string; AI_MODEL?: string; PREMIUM_AI_PROVIDER?: string;
  DEEPSEEK_API_KEY?: string; DEEPSEEK_MODEL?: string;
  FREE_DAILY_LIMIT?: string; PREMIUM_DAILY_LIMIT?: string; PREMIUM_PRICE_STARS?: string; GLOBAL_DAILY_LIMIT?: string;
}
export type PlanId = "free" | "premium";
export interface PlanConfig {
  id: PlanId; title: string; dailyRequests: number; historyLimit: number;
  maxFacts: number; maxTokens: number; perMinute: number; priceStars: number; periodSeconds: number;
}
const num = (v: string | undefined, d: number): number => {
  const n = Number(v); return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 ? n : d;
};
export function getPlans(env: Partial<Env>): Record<PlanId, PlanConfig> {
  return {
    free: { id: "free", title: "FREE", dailyRequests: num(env.FREE_DAILY_LIMIT, 20), historyLimit: 10, maxFacts: 10, maxTokens: 500, perMinute: 6, priceStars: 0, periodSeconds: 0 },
    premium: { id: "premium", title: "PREMIUM", dailyRequests: num(env.PREMIUM_DAILY_LIMIT, 300), historyLimit: 40, maxFacts: 100, maxTokens: 1200, perMinute: 20, priceStars: num(env.PREMIUM_PRICE_STARS, 250), periodSeconds: 30 * 24 * 3600 },
  };
}
export const GLOBAL_DEFAULT_LIMIT = 5000;
export function adminIds(env: Partial<Env>): number[] {
  return (env.ADMIN_IDS ?? "").split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n) && n > 0);
}
