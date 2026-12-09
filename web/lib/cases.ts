import { getOpenCaseIds, getRound, getTask } from "./chain/reads";

/** Every open case id: the realm returns at most 100 a call. */
async function getAllOpenCaseIds(): Promise<number[]> {
  const all: number[] = [];
  for (let page = await getOpenCaseIds(0, 100); ; page = await getOpenCaseIds(all.length, 100)) {
    all.push(...page);
    if (page.length < 100) return all;
  }
}
import type { RoundInfo, TaskInfo } from "./chain/types";

export type CaseView = { task: TaskInfo; round: RoundInfo | null };

export async function loadCase(id: number): Promise<CaseView | null> {
  const task = await getTask(id);
  if (!task) return null;
  const round = task.case.rounds > 0 ? await getRound(id, task.case.rounds - 1) : null;
  return { task, round };
}

export async function loadOpenCases(): Promise<CaseView[]> {
  const ids = await getAllOpenCaseIds();
  const all = await Promise.all(ids.map(loadCase));
  return all.filter((c): c is CaseView => c !== null).reverse();
}

/** The block at which the current phase ends, or null if it has no deadline. */
export function phaseEnd({ task, round }: CaseView): number | null {
  switch (task.case.phase) {
    case "commit":
      return round?.commitEnd ?? null;
    case "reveal":
      return round?.revealEnd ?? null;
    case "appeal":
      return round?.appealEnd ?? null;
    case "open":
      return task.case.rounds > 0 ? task.case.drawDeadline : null;
    default:
      return null;
  }
}

/** What this address can do on the case now. */
export function myAction({ task, round }: CaseView, address: string): "Vote" | "Reveal" | null {
  const seat = round?.seats.find((s) => s.juror === address);
  if (!seat) return null;
  if (task.case.phase === "commit" && !seat.committed) return "Vote";
  if (task.case.phase === "reveal" && seat.committed && !seat.revealed) return "Reveal";
  return null;
}

/** A case no jury has been drawn for yet: it waits until enough raters are ready. */
export const isUpcoming = ({ task }: CaseView) => task.case.phase === "open" && task.case.rounds === 0;
