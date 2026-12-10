// The practice realm's bots. They run only inside the practice realm's scope (realm-scope.ts) and only with seed
// phrases that derive the bot's published address. Nothing here sends anything on the main realm.
import type { GnoWallet } from "@gnolang/gno-js-client";
import { getBalance, getDomainSettings, getRater, getRequest, getRequests, getRound, getTask, requireFreshChain } from "../../chain/reads";
import { currentRealm } from "../../chain/realm";
import { openWallet, send } from "../../chain/tx";
import { DEMO_BOTS, DEMO_ENV, type BotName, isRealmPath, pickPractice, PRACTICE_MINUTES, shouldAutoApprove, testVote } from "../../demo";
import { EMPTY_FORM, postArgs, totalUgnot } from "../../post/validate";
import { minRewardFor } from "../../front-door";
import { runDrawer } from "../drawer";
import { errorText, type Log, outOfTime, seedShapeProblem } from "../job";
import { commitHash, runJudge, saltFor } from "../judge";
import type { Provider } from "../providers";
import { inRealm } from "../realm-scope";
import { isChainUnavailable } from "../../chain/rpc";

type Env = Record<string, string | undefined>;
const VOTE_MAX_DEPOSIT = 500_000;
const POST_MAX_DEPOSIT = 1_500_000;
const APPROVE_MAX_DEPOSIT = 2_000_000;

export function demoRealm(env: Env): string | null {
  const path = env[DEMO_ENV.realm]?.trim();
  return isRealmPath(path) ? path : null;
}

/** A bot's wallet, only if its seed phrase derives the address that is published for it. */
export async function botWallet(env: Env, name: BotName): Promise<GnoWallet> {
  const seed = env[DEMO_ENV[name]];
  if (!seed) throw new Error(`${DEMO_ENV[name]} is not set`);
  const problem = seedShapeProblem(seed);
  if (problem) throw new Error(`${DEMO_ENV[name]} ${problem}`);
  const wallet = await openWallet(seed);
  const derived = await wallet.getAddress();
  if (derived !== DEMO_BOTS[name]) throw new Error(`${DEMO_ENV[name]} derives ${derived}, but the ${name} bot is ${DEMO_BOTS[name]}`);
  return wallet;
}

/** Approves every pending practice request that is inside the auto-approval scope (see shouldAutoApprove). */
export async function approvePending(env: Env, log: Log): Promise<void> {
  const realm = currentRealm();
  const pending = (await getRequests("pending", 0, 50)).filter((r) => shouldAutoApprove(realm, demoRealm(env) ?? undefined, r));
  if (pending.length === 0) return;
  const wallet = await botWallet(env, "approver");
  for (const r of pending) {
    try {
      const sent = await send(wallet, { func: "Approve", args: [String(r.id)], maxDeposit: APPROVE_MAX_DEPOSIT });
      log("demo", `request ${r.id}: practice task approved (${sent.hash})`);
    } catch (err) {
      if (isChainUnavailable(err)) throw err;
      log("demo", `request ${r.id}: approve: ${errorText(err)}`);
    }
  }
}

/** The poster bot posts one made-up general task and the approver approves it. Returns the request id and, once known, the case. */
export async function postPractice(env: Env, seed: number, log: Log): Promise<{ requestId: number; caseId: number | null }> {
  const poster = await botWallet(env, "poster");
  const practice = pickPractice(seed);
  const general = (await getDomainSettings()).find((d) => d.name === "general");
  if (!general) throw new Error("the practice realm has no general domain");
  const hourly = general.minRate !== undefined;
  const reward = minRewardFor(general, PRACTICE_MINUTES);
  const question = practice.question;
  const form = { ...EMPTY_FORM, type: "text-ab" as const, category: "general", question, prompt: practice.prompt, answerA: practice.a, answerB: practice.b, rubric: practice.rubric, reward: String(reward / 1_000_000), minutes: PRACTICE_MINUTES };
  const balance = await getBalance(DEMO_BOTS.poster);
  if (balance < totalUgnot(reward) + POST_MAX_DEPOSIT + 1_000_000) throw new Error("the practice poster needs more test GNOT");
  const before = new Set((await getRequests("pending", 0, 50)).map((r) => r.id));
  const sent = await send(poster, { func: "Post", args: postArgs(form, hourly), send: totalUgnot(reward), maxDeposit: POST_MAX_DEPOSIT });
  log("demo", `practice task posted (${sent.hash})`);
  const mine = (await getRequests("pending", 0, 50)).filter((r) => !before.has(r.id) && r.task.requester === DEMO_BOTS.poster && r.task.question === question);
  const req = mine.sort((a, b) => b.id - a.id)[0];
  if (!req) throw new Error("the practice task was posted but its request was not found");
  await approvePending(env, log);
  const after = await getRequest(req.id);
  return { requestId: req.id, caseId: after && after.caseID > 0 ? after.caseID : null };
}

/** A test rater: commits the planned vote while a case is in its commit phase and reveals it in the reveal phase. */
export async function runTestRater(env: Env, name: "rater1" | "rater2", deadline: number, log: Log): Promise<void> {
  const wallet = await botWallet(env, name);
  const address = DEMO_BOTS[name];
  const seed = env[DEMO_ENV[name]]!.trim();
  const me = await getRater(address);
  if (!me) return log("demo", `${name} is not registered on the practice realm`);
  for (const id of me.juror.activeCases) {
    if (outOfTime(deadline)) return;
    try {
      const task = await getTask(id);
      if (!task || task.case.rounds === 0) continue;
      const round = await getRound(id, task.case.rounds - 1);
      const seat = round?.seats.find((s) => s.juror === address);
      if (!seat) continue;
      const vote = testVote(task, name);
      const salt = saltFor(seed, id, task.case.rounds - 1);
      if (task.case.phase === "commit" && !seat.committed) {
        await requireFreshChain();
        const sent = await send(wallet, { func: "Commit", args: [String(id), commitHash(vote, salt, address)], maxDeposit: VOTE_MAX_DEPOSIT });
        log("demo", `case ${id}: ${name} sealed a vote (${sent.hash})`);
      } else if (task.case.phase === "reveal" && seat.committed && !seat.revealed) {
        await requireFreshChain();
        const sent = await send(wallet, { func: "Reveal", args: [String(id), String(vote), salt], maxDeposit: VOTE_MAX_DEPOSIT });
        log("demo", `case ${id}: ${name} revealed (${sent.hash})`);
      }
    } catch (err) {
      if (isChainUnavailable(err)) throw err;
      log("demo", `case ${id}: ${name}: ${errorText(err)}`);
    }
  }
}

/** One pass of everything the practice realm needs: approve, draw and settle, test raters, the AI judge. */
export async function runDemo(env: Env, models: Provider[], deadline: number, log: Log): Promise<void> {
  const realm = demoRealm(env);
  if (!realm) return;
  await inRealm(realm, async () => {
    await requireFreshChain();
    const step = async (what: string, run: () => Promise<void>) => {
      try {
        await run();
      } catch (err) {
        if (isChainUnavailable(err)) throw err;
        log("demo", `${what}: ${errorText(err)}`);
      }
    };
    await step("approver", () => approvePending(env, log));
    if (env[DEMO_ENV.drawer]) await step("drawer", async () => { await botWallet(env, "drawer"); await runDrawer(env[DEMO_ENV.drawer]!, deadline, (_job, m) => log("demo", `drawer: ${m}`)); });
    for (const name of ["rater1", "rater2"] as const) if (env[DEMO_ENV[name]]) await step(name, () => runTestRater(env, name, deadline, log));
    // The cloud AI judge registers itself on the practice realm the first time (runJudge does that when it is unknown).
    if (env.JUDGE_MNEMONIC) await step("judge", () => runJudge(env.JUDGE_MNEMONIC!, models, deadline, (_job, m) => log("demo", `judge: ${m}`)));
  });
}
