// "You've been drawn": for a wallet, the cases where it owes a vote or a reveal, with the deadline as local time and block.
import type { CaseView } from "./cases";
import { SECONDS_PER_BLOCK } from "./format";

export type Drawn = {
  caseId: number;
  step: "vote" | "reveal";
  /** the block the current step ends at */
  endBlock: number;
  endAt: number;
  /** when voting: the block and time reveal must be done by (an estimate) */
  revealBlock: number | null;
  revealAt: number | null;
};

/** Estimated wall-clock time of a block, from the current height. */
export const timeOfBlock = (block: number, height: number, now: number): number => now + Math.max(0, block - height) * SECONDS_PER_BLOCK * 1000;

/** Cases where this address is on the jury and still has something to do. Soonest deadline first. */
export function drawnCases(views: readonly CaseView[], address: string, height: number, now: number): Drawn[] {
  const out: Drawn[] = [];
  for (const { task, round } of views) {
    const seat = round?.seats.find((s) => s.juror === address);
    if (!round || !seat) continue;
    const phase = task.case.phase;
    if (phase === "commit" && !seat.committed) {
      out.push({ caseId: task.id, step: "vote", endBlock: round.commitEnd, endAt: timeOfBlock(round.commitEnd, height, now), revealBlock: round.revealEnd, revealAt: timeOfBlock(round.revealEnd, height, now) });
    } else if (phase === "reveal" && seat.committed && !seat.revealed) {
      out.push({ caseId: task.id, step: "reveal", endBlock: round.revealEnd, endAt: timeOfBlock(round.revealEnd, height, now), revealBlock: null, revealAt: null });
    }
  }
  return out.sort((a, b) => a.endBlock - b.endBlock);
}

/** "14:32" today, "Fri 14:32" otherwise, in the viewer's time zone. */
export function localTime(ms: number, now: number): string {
  const d = new Date(ms);
  const same = d.toDateString() === new Date(now).toDateString();
  const hm = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return same ? hm : `${d.toLocaleDateString([], { weekday: "short" })} ${hm}`;
}

export function drawnText(n: Drawn, now: number): string {
  if (n.step === "reveal") return `Reveal your vote by ${localTime(n.endAt, now)} (block ${n.endBlock}).`;
  return `Vote by ${localTime(n.endAt, now)} (block ${n.endBlock}), then reveal by ${localTime(n.revealAt!, now)} (block ${n.revealBlock}).`;
}
