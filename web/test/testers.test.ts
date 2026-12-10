import { describe, expect, it } from "vitest";
import { BUILDER_WALLETS, countTesters, isTestRater, KIND_LABEL, raterKind } from "@/lib/testers";

const r = (address: string, name: string, ai = false) => ({ address, name, ai });

describe("labels", () => {
  it("scripted raters are recognised by display name only", () => {
    expect(isTestRater("Test rater 1")).toBe(true);
    expect(isTestRater("test rater 12")).toBe(true);
    expect(isTestRater("Test rater")).toBe(false);
    expect(isTestRater("Tester Rachel")).toBe(false);
    expect(isTestRater("")).toBe(false);
  });
  it("the AI judge is known by its flag, whatever it is called", () => {
    expect(raterKind(r("g1a", "Gemini judge", true))).toBe("ai");
    expect(raterKind(r("g1a", "Test rater 3", true))).toBe("ai");
    expect(raterKind(r("g1b", "Test rater 3"))).toBe("test");
    expect(raterKind(r("g1c", "Ada"))).toBe("human");
    expect(KIND_LABEL.test).toContain("Test rater");
  });
});

describe("tester count", () => {
  it("counts real wallets and leaves out builders, scripts, the judge, owner and drawers", () => {
    const raters = [
      r("g1real1", "Ada"),
      r("g1real2", ""),
      r(BUILDER_WALLETS[0], "Terhemba"),
      r(BUILDER_WALLETS[1], "Terhemba 2"),
      r("g1t1", "Test rater 1"),
      r("g1t2", "Test rater 2"),
      r("g1judge", "Gemini judge", true),
      r("g1owner", "Owner"),
      r("g1drawer", "Drawer"),
    ];
    expect(countTesters(raters, ["g1owner", "g1drawer"])).toBe(2);
  });
  it("is zero with nobody", () => expect(countTesters([], [])).toBe(0));
});
