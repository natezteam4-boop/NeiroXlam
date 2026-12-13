import { describe, expect, it } from "vitest";
import { esc, splitMessage } from "../src/utils";
describe("splitMessage", () => {
  it("не режет короткий текст", () => expect(splitMessage("привет")).toEqual(["привет"]));
  it("режет длинный текст на части <= лимита без потерь", () => {
    const text = Array.from({ length: 300 }, (_, i) => `Абзац номер ${i} с текстом.`).join("\n\n");
    const parts = splitMessage(text, 1000);
    expect(parts.length).toBeGreaterThan(1); expect(parts.every((p) => p.length <= 1000)).toBe(true);
    expect(parts.join(" ").replace(/\s+/g, " ")).toBe(text.replace(/\s+/g, " "));
  });
  it("режет текст без пробелов жёстко", () => expect(splitMessage("а".repeat(250), 100).map((p) => p.length)).toEqual([100, 100, 50]));
  it("экранирует HTML", () => expect(esc("<b>&")).toBe("&lt;b&gt;&amp;"));
});
