import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadVotes, markFinal, prepareSeal, realmShortName, revealCandidates, saltFileName, saveVote } from "@/lib/client/salt";

const ADDR = "g1dmmzzhffye0rglfz57npuj5yhf52upawjsl4pm";

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
});

describe("salt for a seat", () => {
  it("pressing seal twice keeps one salt", () => {
    const a = prepareSeal(7, 0, ADDR, 2).entry;
    const b = prepareSeal(7, 0, ADDR, 2).entry;
    expect(b.salt).toBe(a.salt);
    expect(loadVotes(7, 0, ADDR)).toHaveLength(1);
  });
  it("a reload mid-seal finds the saved salt and reuses it", () => {
    const first = prepareSeal(7, 0, ADDR, 1).entry; // saved before Adena opened; the page then reloads
    const again = prepareSeal(7, 0, ADDR, 1).entry;
    expect(again.salt).toBe(first.salt);
    expect(revealCandidates(loadVotes(7, 0, ADDR))[0].salt).toBe(first.salt);
  });
  it("Adena cancel then a retry (even with another pick) never replaces the salt, and both attempts stay", () => {
    const first = prepareSeal(7, 0, ADDR, 1).entry; // cancelled in Adena
    const retry = prepareSeal(7, 0, ADDR, 2).entry;
    expect(retry.salt).toBe(first.salt);
    expect(loadVotes(7, 0, ADDR).map((v) => v.vote).sort()).toEqual([1, 2]);
  });
  it("the finalized one is tried first at reveal, the others after", () => {
    const one = prepareSeal(7, 0, ADDR, 1).entry;
    const two = prepareSeal(7, 0, ADDR, 2).entry;
    markFinal(one);
    const order = revealCandidates(loadVotes(7, 0, ADDR));
    expect(order[0]).toMatchObject({ vote: 1, salt: one.salt, status: "final" });
    expect(order).toHaveLength(2);
    expect(order[1].vote).toBe(two.vote);
  });
  it("keeps seats apart and old entries without a status as candidates", () => {
    prepareSeal(7, 0, ADDR, 1);
    expect(loadVotes(7, 1, ADDR)).toHaveLength(0);
    saveVote({ realm: "x", caseId: 8, round: 0, address: ADDR, vote: 1, salt: "a".repeat(64) });
    expect(revealCandidates(loadVotes(8, 0, ADDR))).toHaveLength(1);
  });
  it("names the file after realm, case, round and wallet", () => {
    expect(realmShortName("gno.land/r/nym-rubric001/rubrictest/v4")).toBe("rubrictest-v4");
    expect(saltFileName({ realm: "gno.land/r/nym-rubric001/rubrictest/v4", caseId: 7, round: 0, address: ADDR })).toBe(
      "rubric-salt-rubrictest-v4-case-7-round-0-g1dmmzzh-l4pm.json",
    );
  });
});
