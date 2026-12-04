// The AI judge: an ordinary rater with its own key and stake. It votes only on
// cases the realm drew it for, and stores nothing between runs: the salt is
// derived from its seed phrase, and the sealed vote is found again by asking
// the chain which reveal would succeed.
import { createHmac } from "node:crypto";
import type { GnoWallet } from "@gnolang/gno-js-client";
import { VOTE_ABSTAIN } from "../config";
import { getBalance, getConfig, getRater, getRound, getTask } from "../chain/reads";
import { openWallet, send, sha256hex, simulate } from "../chain/tx";
import type { RaterInfo, TaskInfo } from "../chain/types";
import { errorText, type Log, outOfTime } from "./job";
import { type Ask, costText } from "./verdict";

const NAME = "Claude judge";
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

async function register(wallet: GnoWallet, mnemonic: string, log: Log): Promise<void> {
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
    args: [NAME, entropy],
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

async function judgeCase(
  wallet: GnoWallet,
  mnemonic: string,
  me: RaterInfo,
  id: number,
  ask: Ask | null,
  log: Log,
): Promise<void> {
  const task = await getTask(id);
  if (!task || task.case.rounds === 0) return;
  const roundIndex = task.case.rounds - 1;
  const round = await getRound(id, roundIndex);
  const seat = round?.seats.find((s) => s.juror === me.address);
  if (!seat) return; // not on the current jury
  const salt = saltFor(mnemonic, id, roundIndex);

  if (task.case.phase === "commit" && !seat.committed) {
    if (!ask) {
      log("judge", `case ${id}: drawn, but ANTHROPIC_API_KEY is not set`);
      return;
    }
    const verdict = await ask(task);
    log("judge", `case ${id}: ${verdict.model} answered, ${costText(verdict.model, verdict.usage)}`);
    const sent = await send(wallet, {
      func: "Commit",
      args: [String(id), commitHash(verdict.vote, salt, me.address)],
      maxDeposit: VOTE_MAX_DEPOSIT,
    });
    // The verdict stays out of the logs until it is revealed.
    log("judge", `case ${id}: vote sealed by ${verdict.model} (${sent.hash})`);
    return;
  }

  if (task.case.phase === "reveal" && seat.committed && !seat.revealed) {
    const vote = await sealedVote(wallet, task, salt, me.ai);
    const sent = await send(wallet, { func: "Reveal", args: [String(id), String(vote), salt], maxDeposit: VOTE_MAX_DEPOSIT });
    log("judge", `case ${id}: revealed vote ${vote} (${sent.hash})`);
  }
}

export async function runJudge(mnemonic: string, ask: Ask | null, deadline: number, log: Log): Promise<void> {
  const seed = mnemonic.trim();
  const wallet = await openWallet(seed);
  const me = await getRater(await wallet.getAddress());
  if (!me) return register(wallet, seed, log);
  for (const id of me.juror.activeCases) {
    if (outOfTime(deadline)) return;
    try {
      await judgeCase(wallet, seed, me, id, ask, log);
    } catch (err) {
      log("judge", `case ${id}: ${errorText(err)}`);
    }
  }
}
