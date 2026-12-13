export const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const nowSec = (): number => Math.floor(Date.now() / 1000);
export const today = (): string => new Date().toISOString().slice(0, 10);
export const clip = (s: string, n: number): string => (s.length > n ? s.slice(0, n) : s);
export const fmtDate = (sec: number): string => new Date(sec * 1000).toISOString().slice(0, 10);
/** Разбивает длинный текст на части <= max символов по абзацам/строкам/пробелам. */
export function splitMessage(text: string, max = 4000): string[] {
  const out: string[] = []; let rest = text.trim();
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n\n", max);
    if (cut < max * 0.5) cut = rest.lastIndexOf("\n", max);
    if (cut < max * 0.5) cut = rest.lastIndexOf(" ", max);
    if (cut < max * 0.5) cut = max;
    out.push(rest.slice(0, cut).trim()); rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest); return out;
}
