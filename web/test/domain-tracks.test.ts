import { describe, expect, it } from "vitest";
import { either, int, str, struct, DecodeError } from "@/lib/chain/decode";
import { categoryStats, stats, taskInfoFor } from "@/lib/chain/types";
import { accuracy, badgeHint, badgeLabel, badgeProgress, resultLabel, settingOf, sortBadges, waitingForExperts } from "@/lib/domains";
import { expertWait } from "@/lib/server/drawer";
import type { RaterInfo } from "@/lib/chain/types";

// vm/qeval_json typed values: integers are 8 little-endian bytes, strings sit in V.value.
const I = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return n === 0 ? {} : { N: b.toString("base64") };
};
const S = (value: string) => (value === "" ? {} : { V: { value } });
const T = (...fields: unknown[]) => ({ V: { Fields: fields } });
const B = (v: boolean) => I(v ? 1 : 0);

describe("older and newer realm shapes", () => {
  it("reads stats with and without the near field", () => {
    expect(stats(T(I(5), I(3), I(1), I(0), I(0), I(0), I(7), I(2)))).toMatchObject({ coherent: 3, near: 0, won: 7, lost: 2 });
    expect(stats(T(I(5), I(3), I(1), I(0), I(0), I(0), I(1), I(7), I(2)))).toMatchObject({ coherent: 3, near: 1, won: 7, lost: 2 });
  });
  it("reads category stats both ways", () => {
    expect(categoryStats(T(S("medical"), I(5), I(3), I(1), I(0), I(0), I(0), I(7), I(2)))).toMatchObject({ category: "medical", near: 0, won: 7 });
    expect(categoryStats(T(S("medical"), I(5), I(3), I(1), I(0), I(0), I(0), I(2), I(7), I(2)))).toMatchObject({ near: 2, won: 7 });
  });
  it("still rejects a value that fits neither shape", () => {
    expect(() => stats(T(I(1)))).toThrow(DecodeError);
    expect(() => either(struct({ a: int }), struct({ a: int, b: str }))(T(I(1), S("x"), S("y")))).toThrow(DecodeError);
  });
  it("reads a task with and without panel, experts-only and experts-needed", () => {
    const caseFields = T(I(1), I(2), I(1), B(false), B(false), I(0), I(0), I(0), I(0), I(0), I(0), I(0));
    const base = [I(1), S("ab"), S("medical"), S("q"), S("p"), S("a"), S("b"), S("r"), caseFields, S("text"), S(""), S(""), S(""), S(""), S(""), S(""), S(""), S("")];
    const old = taskInfoFor(true)(T(...base));
    expect(old).toMatchObject({ panel: 0, expertsOnly: false, expertsNeeded: 0 });
    const next = taskInfoFor(true)(T(...base, I(5), B(true), I(2)));
    expect(next).toMatchObject({ panel: 5, expertsOnly: true, expertsNeeded: 2, category: "medical" });
  });
});

describe("near votes", () => {
  it("count as agreeing in accuracy", () => {
    const s = { coherent: 2, incoherent: 1, missed: 0, near: 1 };
    expect(accuracy(s)).toBe(75);
    expect(accuracy({ coherent: 0, incoherent: 0, missed: 0, near: 0 })).toBe(-1);
    expect(accuracy({ coherent: 3, incoherent: 1, missed: 0, near: 0 })).toBe(75); // the realm's own rate without near votes
  });
  it("is labelled as no reward and no penalty", () => {
    expect(resultLabel("near")).toBe("Within 1 point: no reward, no penalty");
    expect(resultLabel("coherent")).toBe("coherent");
  });
});

describe("expert badge rule", () => {
  it("needs five counted votes and 80 percent, with near votes agreeing and missed seats not counted", () => {
    expect(badgeProgress({ coherent: 4, incoherent: 1, near: 0 })).toMatchObject({ counted: 5, percent: 80, earned: true });
    expect(badgeProgress({ coherent: 3, incoherent: 1, near: 1 })).toMatchObject({ counted: 5, percent: 80, earned: true });
    expect(badgeProgress({ coherent: 3, incoherent: 2, near: 0 }).earned).toBe(false);
    expect(badgeProgress({ coherent: 4, incoherent: 0, near: 0 })).toMatchObject({ counted: 4, earned: false });
    expect(badgeProgress({ coherent: 0, incoherent: 0, near: 0 }).percent).toBe(-1);
  });
  it("writes the hint for a domain not held yet", () => {
    const r = {
      categories: [{ category: "medical", seats: 2, coherent: 1, incoherent: 1, missed: 0, neutral: 0, abstained: 0, near: 0, won: 0, lost: 0 }],
      juror: { stats: { seats: 2, coherent: 1, incoherent: 1, missed: 0, neutral: 0, abstained: 0, near: 0, won: 0, lost: 0 } },
    } as unknown as RaterInfo;
    expect(badgeHint(r, "medical")).toBe("Earn the Medical badge: 2 of 5 counted votes, 50% agreement (needs 80%)");
    expect(badgeHint(r, "legal")).toContain("0 of 5 counted votes, no agreement yet");
  });
  it("orders and names badges", () => {
    const badges = [{ domain: "general", source: "earned" }, { domain: "medical", source: "granted" }, { domain: "mystery", source: "earned" }];
    expect(sortBadges(badges).map((b) => b.domain)).toEqual(["medical", "general"]);
    expect(badgeLabel(badges[1])).toBe("Medical expert (granted)");
  });
});

describe("experts-only cases", () => {
  const t = { expertsOnly: true, expertsNeeded: 2, category: "medical" };
  it("shows the wait only while open and short of experts", () => {
    expect(waitingForExperts(t, "open")).toBe("Waiting for 2 medical experts");
    expect(waitingForExperts({ ...t, expertsNeeded: 1 }, "open")).toBe("Waiting for 1 medical expert");
    expect(waitingForExperts(t, "commit")).toBeNull();
    expect(waitingForExperts({ ...t, expertsNeeded: 0 }, "open")).toBeNull();
    expect(waitingForExperts({ ...t, expertsOnly: false }, "open")).toBeNull();
  });
  it("reads a domain's settings, or none for an older realm", () => {
    const list = [{ name: "medical", panel: 5, minReward: 2_000_000, expertOnly: true }];
    expect(settingOf(list, "medical")).toMatchObject({ panel: 5, minReward: 2_000_000, expertOnly: true });
    expect(settingOf(list, "coding")).toMatchObject({ panel: 0, minReward: 1_000_000, expertOnly: false });
    expect(settingOf(undefined, "medical").panel).toBe(0);
  });
});

describe("the drawer's expert wait", () => {
  it("recognises the realm's revert as an expected wait", () => {
    expect(expertWait('failed to execute message: panic: waiting for 2 more medical experts')).toBe("waiting for 2 more medical experts");
    expect(expertWait("waiting for 1 more customer-support expert")).toBe("waiting for 1 more customer-support expert");
  });
  it("does not hide real errors", () => {
    expect(expertWait("secret does not match the draw anchor")).toBeNull();
    expect(expertWait("insufficient fee")).toBeNull();
  });
});

describe("the drawer's wait for raters who chose a domain", () => {
  it("is also an expected wait", () => {
    expect(expertWait("panic: waiting for 2 more coding raters")).toBe("waiting for 2 more coding raters");
  });
});
