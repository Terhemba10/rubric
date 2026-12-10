// The AI shadow vote. On experts-only cases the judge seals a vote while the experts vote and opens it after the
// case is settled, so the leaderboard can show how often the AI matches the experts. It decides nothing and is not
// paid. Like the judge's own votes it stores nothing between runs: the salt comes from the seed phrase and the sealed
// vote is found again by asking the chain which reveal would succeed.
import { isChainUnavailable } from "../chain/rpc";
import { createHmac } from "node:crypto";
import type { GnoWallet } from "@gnolang/gno-js-client";
import { getCaseCount, getAllOpenCaseIds, getRater, getShadowJudge, getShadowOf, getTask, requireFreshChain } from "../chain/reads";
import { openWallet, send, simulate } from "../chain/tx";
import type { TaskInfo } from "../chain/types";
import { isRank } from "../rank";
import { commitHash } from "./judge";
import { errorText, type Log, outOfTime } from "./job";
import { ImageRefused, loadImages } from "./images";
import { type Provider, providerFor } from "./providers";
import { RateLimited } from "./verdict";

const MAX_DEPOSIT = 500_000;
/** Settled cases are looked at only this far back, so one run stays short. */
export const RECENT_CASES = 60;

export function shadowSalt(mnemonic: string, caseId: number): string {
  return createHmac("sha256", mnemonic).update(`rubric shadow salt v1:${caseId}`).digest("hex");
}

/** The ids to look at for a reveal: the newest cases, newest first. */
export function recentIds(count: number, limit = RECENT_CASES): number[] {
  return Array.from({ length: Math.min(count, limit) }, (_, i) => count - i);
}

/**
 * The ids a reveal pass looks at: the newest cases first, then one older slice that moves on every minute, so a
 * shadow vote left unopened on an old case is still found (it would otherwise count as a miss for good).
 */
export function revealIds(count: number, nowMs: number, limit = RECENT_CASES): number[] {
  const ids = recentIds(count, limit);
  const older = count - limit;
  if (older <= 0) return ids;
  const slices = Math.ceil(older / limit);
  const slice = Math.floor(nowMs / 60_000) % slices;
  const top = older - slice * limit;
  for (let id = top; id > Math.max(0, top - limit); id--) ids.push(id);
  return ids;
}

/** Whether a case is one the shadow vote applies to: experts only, and a kind the AI can vote on. */
export const shadowable = (t: Pick<TaskInfo, "expertsOnly" | "kind">) => t.expertsOnly && !isRank(t.kind);

async function sealed(wallet: GnoWallet, task: TaskInfo, salt: string): Promise<number> {
  for (let vote = 1; vote <= task.case.options; vote++) {
    try {
      await simulate(wallet, { func: "ShadowReveal", args: [String(task.id), String(vote), salt], maxDeposit: MAX_DEPOSIT });
      return vote;
    } catch {
      // not this one
    }
  }
  throw new Error("no vote opens the sealed shadow vote");
}

export async function runShadow(mnemonic: string, available: Provider[], deadline: number, log: Log): Promise<void> {
  await requireFreshChain(); // never act on a stale or unreadable chain
  const seed = mnemonic.trim();
  const wallet = await openWallet(seed);
  const me = await wallet.getAddress();
  let allowed: string;
  try {
    allowed = await getShadowJudge();
  } catch {
    return; // a realm without the shadow vote
  }
  if (allowed !== me) {
    if (allowed) log("shadow", `info: the shadow judge is ${allowed}, not this key; nothing to do`);
    return;
  }
  const rater = await getRater(me);
  const provider = rater?.ai ? providerFor(rater.model, available) : null;

  // Reveal first: it needs no model call.
  for (const id of revealIds(await getCaseCount(), Date.now())) {
    if (outOfTime(deadline)) return;
    try {
      const task = await getTask(id);
      if (!task || task.case.phase !== "final" || !shadowable(task)) continue;
      const shadow = await getShadowOf(id);
      if (!shadow.committed || shadow.revealed) continue;
      const salt = shadowSalt(seed, id);
      const vote = await sealed(wallet, task, salt);
      const sent = await send(wallet, { func: "ShadowReveal", args: [String(id), String(vote), salt], maxDeposit: MAX_DEPOSIT });
      log("shadow", `case ${id}: shadow vote opened (${sent.hash})`);
    } catch (err) {
      if (isChainUnavailable(err)) return log("shadow", `chain not readable or stale (${err.reason}); stopping`);
      log("shadow", `case ${id}: reveal: ${errorText(err)}`);
    }
  }

  if (!provider) return log("shadow", "info: no model key for the judge's label, not sealing shadow votes");
  let limited = false;
  for (const id of await getAllOpenCaseIds()) {
    if (outOfTime(deadline) || limited) return;
    try {
      const task = await getTask(id);
      if (!task || task.case.phase !== "commit" || !shadowable(task)) continue;
      if ((await getShadowOf(id)).committed) continue;
      let images;
      try {
        images = await loadImages(task);
      } catch (err) {
        if (err instanceof ImageRefused) continue; // it cannot see the image, so no shadow vote on it
        throw err;
      }
      const verdict = await provider.ask(task, images);
      const sent = await send(wallet, {
        func: "ShadowCommit",
        args: [String(id), commitHash(verdict.vote, shadowSalt(seed, id), me)],
        maxDeposit: MAX_DEPOSIT,
      });
      // The vote stays out of the logs until it is opened.
      log("shadow", `case ${id}: shadow vote sealed (${sent.hash})`);
    } catch (err) {
      if (isChainUnavailable(err)) return log("shadow", `chain not readable or stale (${err.reason}); stopping`);
      limited ||= err instanceof RateLimited;
      log("shadow", `case ${id}: ${errorText(err)}${err instanceof RateLimited ? "; will try again on a later run" : ""}`);
    }
  }
}
