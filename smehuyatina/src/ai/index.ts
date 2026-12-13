import type { Env, PlanId } from "../config";
import { DeepSeekProvider } from "./deepseek";
import { AIError, type AIProvider } from "./types";
import { DEFAULT_MODEL, WorkersAIProvider } from "./workers-ai";

export * from "./types";

/** Выбор провайдера целиком через конфигурацию (AI_PROVIDER / AI_MODEL / PREMIUM_AI_PROVIDER). */
export function getProvider(env: Env, plan: PlanId): AIProvider {
  const premiumDeepseek = plan === "premium" && env.PREMIUM_AI_PROVIDER === "deepseek" && !!env.DEEPSEEK_API_KEY;
  const provider = premiumDeepseek ? "deepseek" : (env.AI_PROVIDER ?? "workers-ai");
  if (provider === "deepseek") {
    if (!env.DEEPSEEK_API_KEY) throw new AIError("upstream", "DEEPSEEK_API_KEY не задан");
    return new DeepSeekProvider(env.DEEPSEEK_API_KEY, env.DEEPSEEK_MODEL ?? "deepseek-chat");
  }
  return new WorkersAIProvider(env.AI, env.AI_MODEL ?? DEFAULT_MODEL);
}
