import { describe, expect, it } from "vitest";
import { parsePayload, validatePreCheckout } from "../src/payments";
const q = (o: Partial<Parameters<typeof validatePreCheckout>[0]> = {}) => ({ from: { id: 42 }, currency: "XTR", total_amount: 250, invoice_payload: "premium:42", ...o });
describe("pre_checkout", () => {
  it("принимает валидный счёт", () => expect(validatePreCheckout(q(), 250)).toBeNull());
  it("отклоняет чужой счёт", () => expect(validatePreCheckout(q({ invoice_payload: "premium:7" }), 250)).not.toBeNull());
  it("отклоняет другую валюту", () => expect(validatePreCheckout(q({ currency: "USD" }), 250)).not.toBeNull());
  it("отклоняет неверную сумму", () => expect(validatePreCheckout(q({ total_amount: 1 }), 250)).not.toBeNull());
  it("парсит payload", () => { expect(parsePayload("premium:123")).toBe(123); expect(parsePayload("evil:1")).toBeNull(); });
});
