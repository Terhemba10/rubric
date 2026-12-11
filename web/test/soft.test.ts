import { describe, expect, it } from "vitest";
import { soft } from "@/components/case-screen";

describe("soft reads on the case page", () => {
  it("gives the fallback when a read fails, and when it is too slow", async () => {
    expect(await soft(Promise.reject(new Error("boom")), "fallback")).toBe("fallback");
    expect(await soft(new Promise<string>(() => undefined), "late", 20)).toBe("late");
  });
  it("passes a good answer through", async () => {
    expect(await soft(Promise.resolve(7), 0)).toBe(7);
  });
});
