// The drawer job: draws juries promptly with the next draw secret, and moves
// cases on when a phase is over (anyone may do that; this job pays for it).
import { getDrawAnchor, getDrawer, getOpenCaseIds, getTask } from "../chain/reads";
import { openWallet, send } from "../chain/tx";
import { drawChain, nextSecret } from "./draw-chain";
import { errorText, type Log, outOfTime } from "./job";

const DRAW_MAX_DEPOSIT = 5_000_000;
const SETTLE_MAX_DEPOSIT = 10_000_000; // first settlements create category records

// The five calibration cases wait for real raters (owner decision, 2026-12-05):
// this job does not draw them. Empty this list when they should run.
export const HELD_CASES: ReadonlySet<number> = new Set([3, 4, 5, 6, 7]);

export async function runDrawer(mnemonic: string, deadline: number, log: Log): Promise<void> {
  const wallet = await openWallet(mnemonic);
  const me = await wallet.getAddress();
  const isDrawer = (await getDrawer()) === me;
  if (!isDrawer) log("drawer", `${me} is not the realm's drawer yet: only advancing cases`);
  const chain = isDrawer ? drawChain(mnemonic.trim()) : [];

  for (const id of await getOpenCaseIds()) {
    if (outOfTime(deadline)) return;
    const task = await getTask(id);
    if (!task) continue;
    const c = task.case;
    try {
      if (c.needsAdvance) {
        const sent = await send(wallet, { func: "Advance", args: [String(id)], maxDeposit: SETTLE_MAX_DEPOSIT });
        log("drawer", `case ${id}: advanced (${sent.hash})`);
      } else if (isDrawer && c.phase === "open" && c.canDraw && !HELD_CASES.has(id)) {
        const secret = nextSecret(chain, await getDrawAnchor());
        if (!secret) {
          log("drawer", "the realm's draw anchor is not from this chain, or the chain is used up");
          continue;
        }
        const sent = await send(wallet, { func: "Draw", args: [String(id), secret], maxDeposit: DRAW_MAX_DEPOSIT });
        log("drawer", `case ${id}: jury drawn (${sent.hash})`);
      }
    } catch (err) {
      log("drawer", `case ${id}: ${errorText(err)}`);
    }
  }
}
