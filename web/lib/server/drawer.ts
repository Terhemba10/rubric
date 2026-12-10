// The drawer job: draws juries promptly with the next draw secret, and moves
// cases on when a phase is over (anyone may do that; this job pays for it).
import { isChainUnavailable } from "../chain/rpc";
import { requireFreshChain } from "../chain/reads";
import { getDrawAnchor, getDrawAnchorOf, getDrawer, getAllOpenCaseIds, getTask } from "../chain/reads";
import type { TaskInfo } from "../chain/types";
import { IS_V2 } from "../config";
import { openWallet, send } from "../chain/tx";
import { drawChain, nextSecret } from "./draw-chain";
import { errorText, type Log, outOfTime } from "./job";

const DRAW_MAX_DEPOSIT = 5_000_000;
const SETTLE_MAX_DEPOSIT = 10_000_000; // first settlements create category records

// The five calibration cases wait for real raters (owner decision, 2026-12-05):
// this job does not draw them. Empty this list when they should run.
// They belong to the v1 realm; the v2 realm starts without held cases.
export const HELD_CASES: ReadonlySet<number> = IS_V2 ? new Set() : new Set([3, 4, 5, 6, 7]);

/**
 * A Draw the realm reverts with "waiting for N more <domain> experts" is an expected wait, not an error: the
 * realm does not advance the draw chain on a revert, so nothing is spent and the next tick tries again.
 */
export function expertWait(message: string): string | null {
  return /waiting for \d+ more [a-z-]+ (?:experts?|raters?)/.exec(message)?.[0] ?? null;
}

export type DrawerAction = "advance" | "draw" | "wait-experts" | null;

/** What the drawer does for a case, from one read of it; null when there is nothing to do. */
export function drawerAction(task: Pick<TaskInfo, "id" | "expertsOnly" | "expertsNeeded" | "case">, isDrawer: boolean, held: ReadonlySet<number> = HELD_CASES): DrawerAction {
  const c = task.case;
  if (c.needsAdvance) return "advance";
  if (!isDrawer || c.phase !== "open" || !c.canDraw || held.has(task.id)) return null;
  return task.expertsOnly && task.expertsNeeded > 0 ? "wait-experts" : "draw";
}

export async function runDrawer(mnemonic: string, deadline: number, log: Log): Promise<void> {
  await requireFreshChain(); // an unreadable or stale chain: skip the whole run
  const wallet = await openWallet(mnemonic);
  const me = await wallet.getAddress();
  const chain = drawChain(mnemonic.trim());
  // v2 keeps an anchor per drawer; v1 names one drawer with one global anchor.
  const myAnchor = IS_V2 ? await getDrawAnchorOf(me) : null;
  const named = IS_V2 ? "" : await getDrawer();
  const isDrawer = IS_V2 ? myAnchor !== "" : named === me;
  if (!isDrawer) {
    // Address and fingerprint are the public half of the seed: the anchor to register with SetDrawer.
    log("drawer", `this seed is ${me} with chain anchor ${chain[0]}; ${IS_V2 ? "it is not a registered drawer" : `the realm names ${named || "no drawer"}`}: only advancing cases`);
  }

  for (const id of await getAllOpenCaseIds()) {
    if (outOfTime(deadline)) return;
    try {
      // Never act on a stale read: confirm the chain is fresh, then read the case again, so the
      // decision below comes from a read made after that check and not before it.
      await requireFreshChain();
      const task = await getTask(id);
      if (!task) continue;
      const action = drawerAction(task, isDrawer);
      if (action === "advance") {
        const sent = await send(wallet, { func: "Advance", args: [String(id)], maxDeposit: SETTLE_MAX_DEPOSIT });
        log("drawer", `case ${id}: advanced (${sent.hash})`);
      } else if (action === "wait-experts") {
        log("drawer", `info: case ${id}: waiting for ${task.expertsNeeded} more ${task.category} experts, will retry`);
      } else if (action === "draw") {
        const secret = nextSecret(chain, IS_V2 ? await getDrawAnchorOf(me) : await getDrawAnchor());
        if (!secret) {
          log("drawer", "the realm's draw anchor is not from this chain, or the chain is used up");
          continue;
        }
        const sent = await send(wallet, { func: "Draw", args: [String(id), secret], maxDeposit: DRAW_MAX_DEPOSIT });
        log("drawer", `case ${id}: jury drawn (${sent.hash})`);
      }
    } catch (err) {
      if (isChainUnavailable(err)) {
        log("drawer", `chain not readable or stale (${err.reason}); stopping this run, nothing was sent for case ${id}`);
        return;
      }
      const text = errorText(err);
      const wait = expertWait(text);
      log("drawer", wait ? `info: case ${id}: ${wait}, will retry (the draw secret is not used up)` : `case ${id}: ${text}`);
    }
  }
}
