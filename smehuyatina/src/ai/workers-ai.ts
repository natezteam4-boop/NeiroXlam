import { AIError, cleanReply, type AIProvider, type ChatMessage, type ChatOptions } from "./types";

export const DEFAULT_MODEL = "@cf/zai-org/glm-4.7-flash";

export function extractText(res: any): string {
  const t =
    res?.response ??
    res?.choices?.[0]?.message?.content ??
    res?.result?.response ??
    res?.output_text ??
    "";
  return typeof t === "string" ? t : JSON.stringify(t);
}

export function classifyError(e: unknown): AIError {
  if (e instanceof AIError) return e;
  const msg = e instanceof Error ? e.message : String(e);
  if (/429|rate.?limit|too many|capacity|3040|quota|limit exceeded/i.test(msg)) return new AIError("rate_limit", msg);
  if (/timeout|timed out|abort/i.test(msg)) return new AIError("timeout", msg);
  return new AIError("upstream", msg);
}

export class WorkersAIProvider implements AIProvider {
  readonly name = "workers-ai";
  constructor(private ai: Ai, private model: string = DEFAULT_MODEL, private timeoutMs = 45_000) {}

  async chat(messages: ChatMessage[], opts: ChatOptions): Promise<string> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new AIError("timeout", "Workers AI timeout")), this.timeoutMs);
    });
    try {
      const res = await Promise.race([
        (this.ai as any).run(this.model, {
          messages,
          max_tokens: opts.maxTokens,
          temperature: opts.temperature ?? 0.9,
        }),
        timeout,
      ]);
      const text = cleanReply(extractText(res));
      if (!text) throw new AIError("empty", "Пустой ответ модели");
      return text;
    } catch (e) {
      throw classifyError(e);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
