// One pass of the cloud jobs. Called on a schedule with
// "Authorization: Bearer $CRON_SECRET"; without that header nothing runs, so
// strangers cannot spend the drawer's gas or the judge's model quota.
import { timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { GnoWallet } from "@gnolang/gno-js-client";
import { IS_V2 } from "@/lib/config";
import { getBalance, getCaseCount, getHeight, getOwner, getRater, getRound, getTask, requireFreshChain } from "@/lib/chain/reads";
import { isChainUnavailable } from "@/lib/chain/rpc";
import { alertLowDrawer } from "@/lib/server/alerts/drawer-funds";
import { runAlerts } from "@/lib/server/alerts/send";
import { openStore } from "@/lib/server/alerts/store";
import { telegram } from "@/lib/server/alerts/telegram";
import { runDrawer } from "@/lib/server/drawer";
import { errorText, type Log, seedShapeProblem, share } from "@/lib/server/job";
import { ImageRefused, loadImages } from "@/lib/server/images";
import { runJudge } from "@/lib/server/judge";
import { runDemo } from "@/lib/server/demo/bots";
import { runShadow } from "@/lib/server/shadow";
import { providers } from "@/lib/server/providers";
import { costText } from "@/lib/server/verdict";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "unauthorized" }, { status: 401 });

  // ?background=1 answers at once and does the work afterwards, for schedulers
  // that give up on a slow reply. The results are then only in the Vercel logs.
  if (new URL(request.url).searchParams.get("background") === "1") {
    after(() => pass(request));
    return Response.json({ started: new Date().toISOString() }, { status: 202 });
  }
  return pass(request);
}

async function alerts(log: Log) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const store = openStore();
  if (!token || !store) return log("alerts", "TELEGRAM_BOT_TOKEN, TURSO_DATABASE_URL or TURSO_AUTH_TOKEN is not set");
  const bot = telegram(token);
  await bot.setWebhook().catch((e) => log("alerts", `setWebhook: ${errorText(e)}`)); // not worth skipping the alerts for
  await runAlerts(await store, bot, { getRater, getTask, getRound, getHeight, getCaseCount }, log);
}

/** Logs the drawer wallet's balance, and tells the realm owner on Telegram when it is low. */
async function drawerFunds(mnemonic: string, log: Log, who: "drawer" | "judge" = "drawer") {
  const address = await (await GnoWallet.fromMnemonic(mnemonic.trim())).getAddress();
  const balance = await getBalance(address);
  log(who, `wallet ${address} holds ${balance} ugnot`);
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const store = openStore();
  if (!token || !store) return alertLowDrawer(null, null, { address, balance, owner: "", now: Date.now(), who }, log);
  await alertLowDrawer(await store, telegram(token), { address, balance, owner: await getOwner(), now: Date.now(), who }, log);
}

async function pass(request: Request): Promise<Response> {
  const lines: string[] = [];
  const log: Log = (job, message) => {
    console.log(`[${job}] ${message}`);
    lines.push(`[${job}] ${message}`);
  };
  const deadline = Date.now() + 25_000; // start no new work after this
  const { DRAWER_MNEMONIC, JUDGE_MNEMONIC } = process.env;
  const params = new URL(request.url).searchParams;
  // &model=gemini-... lets a probe try another Gemini model than the one configured.
  const tried = params.get("probe") === null ? null : params.get("model");
  const other = tried && /^gemini-[a-z0-9.-]{1,40}$/.test(tried) ? { GEMINI_MODEL: tried } : {};
  const models = providers({ ...process.env, ...other });

  // ?probe=<case> asks the first model with a key about one case to check the API key and the
  // cost. The verdict is neither logged nor sent anywhere.
  const probe = params.get("probe");
  if (probe !== null) {
    try {
      if (models.length === 0) throw new Error("neither GEMINI_API_KEY nor ANTHROPIC_API_KEY is set");
      const task = /^[0-9]{1,9}$/.test(probe) ? await getTask(Number(probe)) : null;
      if (!task) throw new Error("no such case");
      const started = Date.now();
      const verdict = await models[0].ask(task, await loadImages(task).catch((e) => (e instanceof ImageRefused ? [] : Promise.reject(e))));
      log("probe", `case ${task.id}: ${verdict.model} answered, ${costText(verdict.model, verdict.usage)}, ${Math.round((Date.now() - started) / 1000)} s`);
    } catch (err) {
      log("probe", errorText(err));
    }
    return Response.json({ ran: new Date().toISOString(), log: lines });
  }

  // The chain must be readable and current. Otherwise every job would work from old or missing state: skip the run.
  try {
    await requireFreshChain();
  } catch (err) {
    log("tick", `skipped: the chain cannot be read reliably right now (${isChainUnavailable(err) ? err.reason : errorText(err)})`);
    return Response.json({ ran: new Date().toISOString(), skipped: true, log: lines });
  }

  // One after the other: a draw made now can be judged in the same pass.
  const seeded = async (job: string, name: string, seed: string | undefined, run: (seed: string) => Promise<void>) => {
    if (!seed) return log(job, `${name} is not set`);
    const problem = seedShapeProblem(seed);
    if (problem) return log(job, `${name} ${problem}`);
    await run(seed).catch((e) => log(job, errorText(e)));
  };
  await seeded("drawer", "DRAWER_MNEMONIC", DRAWER_MNEMONIC, (seed) => runDrawer(seed, share(deadline, 0.4), log));
  if (DRAWER_MNEMONIC && !seedShapeProblem(DRAWER_MNEMONIC)) await drawerFunds(DRAWER_MNEMONIC, log).catch((e) => log("drawer", `balance check: ${errorText(e)}`));
  await seeded("judge", "JUDGE_MNEMONIC", JUDGE_MNEMONIC, (seed) => runJudge(seed, models, deadline, log));
  if (JUDGE_MNEMONIC && !seedShapeProblem(JUDGE_MNEMONIC)) await drawerFunds(JUDGE_MNEMONIC, log, "judge").catch((e) => log("judge", `balance check: ${errorText(e)}`));
  if (IS_V2 && JUDGE_MNEMONIC && !seedShapeProblem(JUDGE_MNEMONIC)) await runShadow(JUDGE_MNEMONIC, models, deadline, log).catch((e) => log("shadow", errorText(e)));
  // The practice realm (shortened timers), when one is configured.
  await runDemo(process.env, models, deadline, log).catch((e) => log("demo", errorText(e)));
  // Last, so a jury drawn or a case settled in this pass is announced at once.
  await alerts(log).catch((e) => log("alerts", errorText(e)));

  return Response.json({ ran: new Date().toISOString(), log: lines });
}
