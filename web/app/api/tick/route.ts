// One pass of the cloud jobs. Called on a schedule with
// "Authorization: Bearer $CRON_SECRET"; without that header nothing runs, so
// strangers cannot spend the drawer's gas or the judge's API credit.
import { timingSafeEqual } from "node:crypto";
import { getTask } from "@/lib/chain/reads";
import { runDrawer } from "@/lib/server/drawer";
import { errorText, type Log, seedShapeProblem } from "@/lib/server/job";
import { runJudge } from "@/lib/server/judge";
import { claudeJudge, costText, DEFAULT_MODEL } from "@/lib/server/verdict";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const lines: string[] = [];
  const log: Log = (job, message) => {
    console.log(`[${job}] ${message}`);
    lines.push(`[${job}] ${message}`);
  };
  const deadline = Date.now() + 25_000; // start no new work after this
  const { DRAWER_MNEMONIC, JUDGE_MNEMONIC, ANTHROPIC_API_KEY, JUDGE_MODEL } = process.env;

  // ?probe=<case> asks the model about one case to check the API key and the
  // cost. The verdict is neither logged nor sent anywhere.
  const probe = new URL(request.url).searchParams.get("probe");
  if (probe !== null) {
    try {
      if (!ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
      const task = /^[0-9]{1,9}$/.test(probe) ? await getTask(Number(probe)) : null;
      if (!task) throw new Error("no such case");
      const verdict = await claudeJudge(ANTHROPIC_API_KEY, JUDGE_MODEL || DEFAULT_MODEL)(task);
      log("probe", `case ${task.id}: ${verdict.model} answered, ${costText(verdict.model, verdict.usage)}`);
    } catch (err) {
      log("probe", errorText(err));
    }
    return Response.json({ ran: new Date().toISOString(), log: lines });
  }

  // One after the other: a draw made now can be judged in the same pass.
  const seeded = async (job: string, name: string, seed: string | undefined, run: (seed: string) => Promise<void>) => {
    if (!seed) return log(job, `${name} is not set`);
    const problem = seedShapeProblem(seed);
    if (problem) return log(job, `${name} ${problem}`);
    await run(seed).catch((e) => log(job, errorText(e)));
  };
  await seeded("drawer", "DRAWER_MNEMONIC", DRAWER_MNEMONIC, (seed) => runDrawer(seed, deadline, log));
  await seeded("judge", "JUDGE_MNEMONIC", JUDGE_MNEMONIC, (seed) => {
    const ask = ANTHROPIC_API_KEY ? claudeJudge(ANTHROPIC_API_KEY, JUDGE_MODEL || DEFAULT_MODEL) : null;
    return runJudge(seed, ask, deadline, log);
  });

  return Response.json({ ran: new Date().toISOString(), log: lines });
}
