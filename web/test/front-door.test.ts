import { describe, expect, it } from "vitest";
import { domainInfo, taskInfoFor } from "@/lib/chain/types";
import {
  AREAS_KEY,
  explainSeat,
  hourlyRate,
  hourlyText,
  isMinutes,
  jobHourly,
  loadAreas,
  MINUTES,
  minRewardFor,
  needsBadge,
  requestStage,
  saveAreas,
  walletProgress,
} from "@/lib/front-door";
import { EMPTY_FORM, postArgs, validatePost, type PostForm } from "@/lib/post/validate";

const I = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return n === 0 ? {} : { N: b.toString("base64") };
};
const S = (value: string) => (value === "" ? {} : { V: { value } });
const T = (...fields: unknown[]) => ({ V: { Fields: fields } });

describe("hourly figures (same arithmetic as the realm)", () => {
  it("allows the six estimates", () => {
    expect([...MINUTES]).toEqual([3, 5, 10, 20, 30, 60]);
    expect(isMinutes(10)).toBe(true);
    expect(isMinutes(15)).toBe(false);
  });
  it("works out pay per juror-hour: reward / panel / minutes * 60", () => {
    expect(hourlyRate(3_000_000, 3, 10)).toBe(6_000_000);
    expect(hourlyRate(2_000_000, 5, 60)).toBe(400_000);
    expect(hourlyRate(1_000_000, 0, 10)).toBe(0);
    expect(hourlyRate(1_000_000, 3, 0)).toBe(0);
    expect(hourlyText(6_000_000)).toBe("≈ 6.00 GNOT/hour");
  });
  it("raises the minimum reward to the domain's minimum rate, rounded up", () => {
    const general = { name: "general", panel: 3, minReward: 1_000_000, minRate: 2_000_000, expertOnly: false };
    expect(minRewardFor(general, 10)).toBe(1_000_000); // 2 x 3 x 10/60 = 1.0
    expect(minRewardFor(general, 60)).toBe(6_000_000);
    expect(minRewardFor(general, 3)).toBe(1_000_000);
    const medical = { name: "medical", panel: 5, minReward: 2_000_000, minRate: 5_000_000, expertOnly: true };
    expect(minRewardFor(medical, 20)).toBe(8_333_334);
  });
  it("uses the plain minimum for a realm without hourly rates", () => {
    expect(minRewardFor({ name: "general", panel: 3, minReward: 1_000_000, expertOnly: false }, 60)).toBe(1_000_000);
  });
  it("shows a job's rate only when the requester gave minutes", () => {
    expect(jobHourly({ minutes: 10, panel: 3, case: { reward: 3_000_000 } })).toBe(6_000_000);
    expect(jobHourly({ minutes: 0, panel: 3, case: { reward: 3_000_000 } })).toBeNull();
  });
});

describe("posting with minutes", () => {
  const valid: PostForm = { ...EMPTY_FORM, question: "q", prompt: "p", answerA: "a", answerB: "b", rubric: "r" };
  it("sends the minutes and a project id of 0 only to a realm that takes them", () => {
    expect(postArgs(valid)).toHaveLength(12);
    expect(postArgs(valid, true).slice(12)).toEqual(["10", "0"]);
    expect(postArgs({ ...valid, minutes: 30 }, true).slice(12)).toEqual(["30", "0"]);
  });
  it("rejects minutes the realm does not allow", () => {
    expect(validatePost({ ...valid, minutes: 15 }).minutes).toBeDefined();
    expect(validatePost(valid).minutes).toBeUndefined();
  });
});

describe("reading the hourly realm", () => {
  it("reads domain settings with and without the minimum rate", () => {
    expect(domainInfo(T(S("medical"), I(5), I(2_000_000), I(5_000_000), I(1)))).toMatchObject({ name: "medical", minRate: 5_000_000, expertOnly: true });
    const old = domainInfo(T(S("medical"), I(5), I(2_000_000), I(1)));
    expect(old).toMatchObject({ name: "medical", minReward: 2_000_000, expertOnly: true });
    expect(old.minRate).toBeUndefined();
  });
  it("reads a task with the estimated minutes", () => {
    const c = T(I(1), I(2), I(1), I(0), I(0), I(0), I(0), I(0), I(0), I(0), I(0), I(0));
    const base = [I(1), S("ab"), S("general"), S("q"), S("p"), S("a"), S("b"), S("r"), c, S("text"), S(""), S(""), S(""), S(""), S(""), S(""), S(""), S("")];
    expect(taskInfoFor(true)(T(...base, I(3), I(0), I(0), I(20)))).toMatchObject({ panel: 3, minutes: 20 });
    expect(taskInfoFor(true)(T(...base, I(3), I(0), I(0)))).toMatchObject({ panel: 3, minutes: 0 });
  });
});

describe("areas", () => {
  const memory = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it("defaults to general and keeps a saved choice in domain order", () => {
    const store = memory();
    expect(loadAreas(store, "g1abc")).toEqual(["general"]);
    saveAreas(store, "g1abc", ["general", "coding", "medical"]);
    expect(store.getItem(AREAS_KEY("g1abc"))).toBe('["medical","coding","general"]');
    expect(loadAreas(store, "g1abc")).toEqual(["medical", "coding", "general"]);
    expect(loadAreas(store, "g1other")).toEqual(["general"]);
  });
  it("ignores damaged or unknown saved values", () => {
    const store = memory();
    store.setItem(AREAS_KEY("g1abc"), "not json");
    expect(loadAreas(store, "g1abc")).toEqual(["general"]);
    store.setItem(AREAS_KEY("g1abc"), '["nonsense"]');
    expect(loadAreas(store, "g1abc")).toEqual(["general"]);
  });
  it("needs a badge only where the realm says experts only", () => {
    const settings = [{ name: "medical", panel: 5, minReward: 1, expertOnly: true }, { name: "general", panel: 3, minReward: 1, expertOnly: false }];
    expect(needsBadge(settings, "medical")).toBe(true);
    expect(needsBadge(settings, "general")).toBe(false);
    expect(needsBadge(undefined, "medical")).toBe(false);
  });
});

describe("wallet progress", () => {
  const rater = (j: Partial<{ stake: number; drawWeight: number; locked: number; seats: number; won: number; active: number }>) =>
    ({ juror: { stake: j.stake ?? 0, drawWeight: j.drawWeight ?? 0, locked: j.locked ?? 0, activeCases: Array(j.active ?? 0).fill(1), stats: { seats: j.seats ?? 0, won: j.won ?? 0 } } }) as never;
  it("counts the steps done", () => {
    expect(walletProgress(null, null)).toBe(0);
    expect(walletProgress("g1a", null)).toBe(1);
    expect(walletProgress("g1a", rater({ stake: 1 }))).toBe(2);
    expect(walletProgress("g1a", rater({ stake: 1, drawWeight: 1 }))).toBe(3);
    expect(walletProgress("g1a", rater({ stake: 1, drawWeight: 1, active: 1 }))).toBe(4);
    expect(walletProgress("g1a", rater({ stake: 1, drawWeight: 1, seats: 2 }))).toBe(4);
    expect(walletProgress("g1a", rater({ stake: 1, drawWeight: 1, seats: 2, won: 5 }))).toBe(5);
  });
});

describe("request stages and result explanations", () => {
  const task = (rounds: number, phase: string) => ({ case: { rounds, phase } });
  it("moves a request from pending to verdict", () => {
    expect(requestStage("pending", null)).toBe(0);
    expect(requestStage("approved", task(0, "open"))).toBe(1);
    expect(requestStage("approved", task(1, "commit"))).toBe(2);
    expect(requestStage("approved", task(1, "final"))).toBe(3);
    expect(requestStage("reclaimed", task(0, "cancelled"))).toBe(1);
    expect(requestStage("rejected", null)).toBe(0);
  });
  it("explains each way a seat can end", () => {
    expect(explainSeat("ab", "coherent", 1, 1)).toContain("same as the final ruling (A)");
    expect(explainSeat("ab", "incoherent", 2, 1)).toBe("You voted B but the final ruling was A, so part of your stake was taken.");
    expect(explainSeat("ab", "missed", 0, 1)).toContain("did not seal or reveal");
    expect(explainSeat("ab", "neutral", 1, 0)).toContain("no majority");
    expect(explainSeat("ab", "abstained", 255, 1)).toContain("abstained");
    expect(explainSeat("score", "near", 4, 5)).toBe("Your score (4) was within 1 point of the ruling (5): no reward, no penalty.");
    expect(explainSeat("ab", "pending", 0, 0)).toContain("not settled");
  });
});
