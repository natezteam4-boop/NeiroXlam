import type { Context, MiddlewareFn } from "grammy";
import type { Env } from "../config";
import { hitRate, markUpdate } from "../database";
export function dedupe(env: Env): MiddlewareFn<Context> {
  return async (ctx, next) => {
    if (ctx.message?.successful_payment || ctx.preCheckoutQuery) return next();
    if (!(await markUpdate(env.DB, ctx.update.update_id))) return;
    await next();
  };
}
export async function allowRate(env: Env, key: string, perMinute: number): Promise<{ allowed: boolean; count: number }> {
  const count = await hitRate(env.DB, key, 60);
  return { allowed: count <= perMinute, count };
}
