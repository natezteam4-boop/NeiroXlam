import { describe, expect, it } from "vitest";
import { buildSystemPrompt, DEFAULT_PERSONA } from "../src/personality";
describe("personality", () => {
  it("включает тон, имя и факты", () => {
    const p = buildSystemPrompt({ tone: "serious", facts: ["любит кофе"], isGroup: false, userName: "Аня" });
    expect(p).toContain("СмеХуятина"); expect(p).toContain(DEFAULT_PERSONA.tones.serious); expect(p).toContain("Аня"); expect(p).toContain("любит кофе");
  });
  it("добавляет групповой контекст", () => expect(buildSystemPrompt({ tone: "meme", facts: [], isGroup: true, userName: "x" })).toContain("групповом чате"));
  it("персонаж заменяется без изменения кода", () => {
    const p = buildSystemPrompt({ tone: "meme", facts: [], isGroup: false, userName: "x" }, { ...DEFAULT_PERSONA, base: "Я другой." });
    expect(p).toContain("Я другой.");
  });
});
