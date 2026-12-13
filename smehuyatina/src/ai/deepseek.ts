import { AIError, cleanReply, type AIProvider, type ChatMessage, type ChatOptions } from "./types";
import { classifyError } from "./workers-ai";

/** Официальный DeepSeek API (OpenAI-совместимый). Включается конфигурацией, ключ — в Secrets. */
export class DeepSeekProvider implements AIProvider {
  readonly name = "deepseek";
  constructor(private apiKey: string, private model = "deepseek-chat", private timeoutMs = 45_000) {}

  async chat(messages: ChatMessage[], opts: ChatOptions): Promise<string> {
    try {
      const res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({
          model: this.model,
          messages,
          max_tokens: opts.maxTokens,
          temperature: opts.temperature ?? 0.9,
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (res.status === 429) throw new AIError("rate_limit", "DeepSeek 429");
      if (!res.ok) throw new AIError("upstream", `DeepSeek HTTP ${res.status}`);
      const data: any = await res.json();
      const text = cleanReply(data?.choices?.[0]?.message?.content ?? "");
      if (!text) throw new AIError("empty", "Пустой ответ модели");
      return text;
    } catch (e) {
      throw classifyError(e);
    }
  }
}
