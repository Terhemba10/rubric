import { describe, expect, it } from "vitest";
import { drawnCases, drawnText, timeOfBlock } from "@/lib/drawn";
import type { CaseView } from "@/lib/cases";

const ME = "g1dmmzzhffye0rglfz57npuj5yhf52upawjsl4pm";
const view = (phase: string, seat: { committed: boolean; revealed: boolean } | null, id = 5): CaseView =>
  ({
    task: { id, case: { phase } },
    round: { commitEnd: 1100, revealEnd: 1200, seats: seat ? [{ juror: ME, ...seat }, { juror: "g1x", committed: false, revealed: false }] : [{ juror: "g1x", committed: false, revealed: false }] },
  }) as unknown as CaseView;
const NOW = new Date("2026-12-11T10:00:00").getTime();

describe("you've been drawn", () => {
  it("tells a drawn juror to vote, with the commit and reveal deadlines", () => {
    const [n] = drawnCases([view("commit", { committed: false, revealed: false })], ME, 1000, NOW);
    expect(n).toMatchObject({ caseId: 5, step: "vote", endBlock: 1100, revealBlock: 1200 });
    expect(n.endAt).toBe(timeOfBlock(1100, 1000, NOW));
    const text = drawnText(n, NOW);
    expect(text).toContain("Vote by");
    expect(text).toContain("block 1100");
    expect(text).toContain("reveal by");
    expect(text).toContain("block 1200");
  });
  it("tells a sealed juror to reveal", () => {
    const [n] = drawnCases([view("reveal", { committed: true, revealed: false })], ME, 1150, NOW);
    expect(n.step).toBe("reveal");
    expect(drawnText(n, NOW)).toContain("Reveal your vote by");
  });
  it("says nothing when there is nothing to do or the wallet is not seated", () => {
    expect(drawnCases([view("commit", { committed: true, revealed: false })], ME, 1000, NOW)).toEqual([]);
    expect(drawnCases([view("reveal", { committed: true, revealed: true })], ME, 1150, NOW)).toEqual([]);
    expect(drawnCases([view("commit", null)], ME, 1000, NOW)).toEqual([]);
    expect(drawnCases([view("final", { committed: false, revealed: false })], ME, 1000, NOW)).toEqual([]);
  });
  it("lists the soonest deadline first", () => {
    const a = view("reveal", { committed: true, revealed: false }, 8);
    const b = view("commit", { committed: false, revealed: false }, 9);
    expect(drawnCases([b, a], ME, 1000, NOW).map((n) => n.caseId)).toEqual([9, 8]);
  });
});
