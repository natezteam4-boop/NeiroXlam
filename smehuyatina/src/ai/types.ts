export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  maxTokens: number;
  temperature?: number;
}

export interface AIProvider {
  readonly name: string;
  chat(messages: ChatMessage[], opts: ChatOptions): Promise<string>;
}

export type AIErrorKind = "rate_limit" | "timeout" | "upstream" | "empty";

export class AIError extends Error {
  constructor(public kind: AIErrorKind, message: string) {
    super(message);
    this.name = "AIError";
  }
}

export function cleanReply(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}
