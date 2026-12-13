import { describe, expect, it } from "vitest";
import { getPlans } from "../src/config";
import { effectivePlan } from "../src/database";
describe("plans", () => {
  it("значения по умолчанию и переопределение из env", () => {
    expect(getPlans({}).free.dailyRequests).toBe(20);
    expect(getPlans({ PREMIUM_PRICE_STARS: "99", FREE_DAILY_LIMIT: "5" } as any).premium.priceStars).toBe(99);
    expect(getPlans({ FREE_DAILY_LIMIT: "5" } as any).free.dailyRequests).toBe(5);
    expect(getPlans({ FREE_DAILY_LIMIT: "abc" } as any).free.dailyRequests).toBe(20);
  });
  it("Premium считается активным только до premium_until", () => {
    expect(effectivePlan({ plan: "premium", premium_until: 2000 }, 1000)).toBe("premium");
    expect(effectivePlan({ plan: "premium", premium_until: 500 }, 1000)).toBe("free");
    expect(effectivePlan({ plan: "free", premium_until: 9999 }, 1000)).toBe("free");
  });
});
