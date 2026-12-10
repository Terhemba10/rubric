// The AI judge: an ordinary rater with its own key and stake. It votes only on
// cases the realm drew it for, and stores nothing between runs: the salt is
// derived from its seed phrase, and the sealed vote is found again by asking
// the chain which reveal would succeed.
import { isChainUnavailable } from "../chain/rpc";
import { createHmac } from "node:crypto";
import type { GnoWallet } from "@gnolang/gno-js-client";
import { IS_V2, VOTE_ABSTAIN } from "../config";
import { getBalance, getConfig, getRater, getRound, getTask, requireFreshChain } from "../chain/reads";
import { openWallet, send, sha256hex, simulate } from "../chain/tx";
import type { RaterInfo, TaskInfo } from "../chain/types";
import { isRank } from "../rank";
import { errorText, type Log, outOfTime } from "./job";
import { ImageRefused, loadImages } from "./images";
import { type Provider, providerFor } from "./providers";
import { costText, RateLimited } from "./verdict";

const REGISTER_MAX_DEPOSIT = 2_000_000;
const VOTE_MAX_DEPOSIT = 500_000;

export function saltFor(mnemonic: string, caseId: number, round: number): string {
  return createHmac("sha256", mnemonic).update(`rubric salt v1:${caseId}:${round}`).digest("hex");
}

export const commitHash = (vote: number, salt: string, rater: string) => sha256hex(`${vote}:${salt}:${rater}`);

export function candidateVotes(options: number, mayAbstain: boolean): number[] {
  const votes = Array.from({ length: options }, (_, i) => i + 1);
  return mayAbstain ? [...votes, VOTE_ABSTAIN] : votes;
}

async function register(wallet: GnoWallet, mnemonic: string, family: string, log: Log): Promise<void> {
  const { minStake } = await getConfig();
  const address = await wallet.getAddress();
  const balance = await getBalance(address);
  if (balance < minStake + REGISTER_MAX_DEPOSIT + 1_000_000) {
    log("judge", `${address} needs funds to register (balance ${balance} ugnot)`);
    return;
  }
  const entropy = sha256hex(createHmac("sha256", mnemonic).update("rubric entropy v1").digest("hex"));
  const sent = await send(wallet, {
    func: "Register",
    args: [`${family} judge`, entropy],
    send: minStake,
    maxDeposit: REGISTER_MAX_DEPOSIT,
  });
  log("judge", `${address} registered with ${minStake} ugnot stake (${sent.hash})`);
}

/** Which vote the commitment holds: the one whose reveal the chain accepts. */
async function sealedVote(wallet: GnoWallet, task: TaskInfo, salt: string, mayAbstain: boolean): Promise<number> {
  const errors: string[] = [];
  for (const vote of candidateVotes(task.case.options, mayAbstain)) {
    try {
      await simulate(wallet, { func: "Reveal", args: [String(task.id), String(vote), salt], maxDeposit: VOTE_MAX_DEPOSIT });
      return vote;
    } catch (err) {
      errors.push(errorText(err));
    }
  }
  throw new Error(`no vote opens the commitment: ${errors[0]}`);
}

async function reveal(wallet: GnoWallet, mnemonic: string, me: RaterInfo, task: TaskInfo, log: Log): Promise<void> {
  const salt = saltFor(mnemonic, task.id, task.case.rounds - 1);
  const vote = await sealedVote(wallet, task, salt, me.ai);
  const sent = await send(wallet, { func: "Reveal", args: [String(task.id), String(vote), salt], maxDeposit: VOTE_MAX_DEPOSIT });
  log("judge", `case ${task.id}: revealed vote ${vote} (${sent.hash})`);
}

async function sealVote(wallet: GnoWallet, me: RaterInfo, task: TaskInfo, vote: number, salt: string): Promise<string> {
  const sent = await send(wallet, {
    func: "Commit",
    args: [String(task.id), commitHash(vote, salt, me.address)],
    maxDeposit: VOTE_MAX_DEPOSIT,
  });
  return sent.hash;
}

async function commit(
  wallet: GnoWallet,
  mnemonic: string,
  me: RaterInfo,
  task: TaskInfo,
  provider: Provider,
  log: Log,
): Promise<void> {
  const salt = saltFor(mnemonic, task.id, task.case.rounds - 1);
  if (isRank(task.kind)) {
    // The judge does not rank answers yet: it abstains (no reward, no penalty) instead of guessing.
    const hash = await sealVote(wallet, me, task, VOTE_ABSTAIN, salt);
    log("judge", `case ${task.id}: abstaining, the AI judge does not rank answers yet (${hash})`);
    return;
  }
  let images;
  try {
    images = await loadImages(task);
  } catch (err) {
    if (!(err instanceof ImageRefused)) throw err;
    // The image is not the one on chain (or cannot be used): do not judge it, and say so.
    const hash = await sealVote(wallet, me, task, VOTE_ABSTAIN, salt);
    log("judge", `case ${task.id}: abstaining, ${err.message} (${hash})`);
    return;
  }
  const verdict = await provider.ask(task, images);
  log("judge", `case ${task.id}: ${verdict.model} answered, ${costText(verdict.model, verdict.usage)}`);
  const hash = await sealVote(wallet, me, task, verdict.vote, salt);
  // The verdict stays out of the logs until it is revealed.
  log("judge", `case ${task.id}: vote sealed by ${verdict.model} (${hash})`);
}

/**
 * Counted cases (v2) where this judge voted and the realm has no reasoning yet. It asks the
 * model why the vote already counted fits the rubric; the vote itself is never touched.
 */
async function explain(wallet: GnoWallet, me: RaterInfo, provider: Provider, deadline: number, log: Log): Promise<void> {
  for (const id of me.juror.activeCases) {
    if (outOfTime(deadline)) return;
    try {
      const task = await getTask(id);
      if (!task || isRank(task.kind) || task.reasoning !== "" || (task.case.phase !== "appeal" && task.case.phase !== "final")) continue;
      // The vote that counted is the one this judge revealed in the last round.
      const round = await getRound(id, task.case.rounds - 1);
      const seat = round?.seats.find((s) => s.juror === me.address);
      if (!round?.tallied || !seat?.revealed || seat.vote === VOTE_ABSTAIN || seat.vote === 0) continue;
      const images = await loadImages(task).catch((err) => {
        if (err instanceof ImageRefused) return null;
        throw err;
      });
      if (!images) continue; // it could not see the image, so it does not explain a vote on it
      const text = await provider.explain(task, seat.vote, images);
      if (!text) continue;
      const sent = await send(wallet, { func: "SetReasoning", args: [String(id), text], maxDeposit: VOTE_MAX_DEPOSIT });
      log("judge", `case ${id}: reasoning stored (${sent.hash})`);
    } catch (err) {
      log("judge", `case ${id}: reasoning: ${errorText(err)}`);
    }
  }
}

/** The cases where this judge still owes a step, reveals first. */
async function waitingSeats(me: RaterInfo, log: Log): Promise<{ step: "reveal" | "commit"; task: TaskInfo }[]> {
  const waiting: { step: "reveal" | "commit"; task: TaskInfo }[] = [];
  for (const id of me.juror.activeCases) {
    try {
      const task = await getTask(id);
      if (!task || task.case.rounds === 0) continue;
      const round = await getRound(id, task.case.rounds - 1);
      const seat = round?.seats.find((s) => s.juror === me.address);
      if (!seat) continue; // not on the current jury
      if (task.case.phase === "reveal" && seat.committed && !seat.revealed) waiting.push({ step: "reveal", task });
      if (task.case.phase === "commit" && !seat.committed) waiting.push({ step: "commit", task });
    } catch (err) {
      log("judge", `case ${id}: ${errorText(err)}`);
    }
  }
  // A reveal needs no model call, so a slow or limited model never delays one.
  return waiting.sort((a, b) => Number(b.step === "reveal") - Number(a.step === "reveal"));
}

export async function runJudge(mnemonic: string, available: Provider[], deadline: number, log: Log): Promise<void> {
  await requireFreshChain(); // never act on a stale or unreadable chain
  const seed = mnemonic.trim();
  const wallet = await openWallet(seed);
  const me = await getRater(await wallet.getAddress());
  if (!me) return register(wallet, seed, available[0]?.family ?? "AI", log);
  const provider = me.ai ? providerFor(me.model, available) : null;
  if (!me.ai) log("judge", `${me.address} is waiting for the owner to label it as an AI judge`);
  let limited = false;
  for (const { step, task } of await waitingSeats(me, log)) {
    if (outOfTime(deadline)) return;
    try {
      await requireFreshChain();
      if (step === "reveal") await reveal(wallet, seed, me, task, log);
      else if (!provider) log("judge", `case ${task.id}: drawn, but no model key is set for the label "${me.model}"`);
      else if (!limited) await commit(wallet, seed, me, task, provider, log);
    } catch (err) {
      if (isChainUnavailable(err)) return log("judge", `chain not readable or stale (${err.reason}); stopping, nothing was sent for case ${task.id}`);
      limited ||= err instanceof RateLimited;
      log("judge", `case ${task.id}: ${errorText(err)}${err instanceof RateLimited ? "; will try again on a later run" : ""}`);
    }
  }
  if (IS_V2 && provider && !limited && !outOfTime(deadline)) await explain(wallet, me, provider, deadline, log);
}
