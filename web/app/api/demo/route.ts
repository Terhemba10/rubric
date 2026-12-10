// The practice realm's side of the website (see lib/server/demo/account.ts). Production only: it needs Turso, a signing
// secret and the bot seed phrases, all in Vercel env. Practice results live in a different realm from the Leaderboard.
import { getConfig } from "@/lib/chain/reads";
import { isChainUnavailable } from "@/lib/chain/rpc";
import { DEMO_ENV, PER_DAY, PER_WALLET_MS } from "@/lib/demo";
import { requestOrigin } from "@/lib/server/alerts/origin";
import { answer, ask } from "@/lib/server/demo/account";
import { demoRealm, postPractice, runDemo } from "@/lib/server/demo/bots";
import { openDemoStore } from "@/lib/server/demo/store";
import { errorText } from "@/lib/server/job";
import { providers } from "@/lib/server/providers";
import { inRealm } from "@/lib/server/realm-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const reply = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
let lastNudge = 0;
const NUDGE_EVERY_MS = 20_000;

// What the page needs: which realm, whether it is live, and the limits.
export async function GET() {
  const realm = demoRealm(process.env);
  if (!realm) return reply(200, { configured: false });
  const body = { configured: true, realm, pkg: process.env[DEMO_ENV.pkg] ?? null, perWalletMs: PER_WALLET_MS, perDay: PER_DAY };
  try {
    const config = await inRealm(realm, () => getConfig());
    return reply(200, { ...body, live: true, minStake: config.minStake, commitBlocks: config.commitBlocks, revealBlocks: config.revealBlocks, appealBlocks: config.appealBlocks });
  } catch (err) {
    return reply(200, { ...body, live: false, unreadable: isChainUnavailable(err) });
  }
}

export async function POST(request: Request) {
  const env = process.env;
  const realm = demoRealm(env);
  const token = env[DEMO_ENV.secret]?.trim();
  const opened = openDemoStore();
  if (!realm || !token || !opened) return reply(503, { error: "The practice realm is not set up on this server." });
  const text = await request.text();
  if (text.length > 4000) return reply(413, { error: "Request too large." });
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // refused below
  }
  const asked = ask.safeParse(json);
  if (!asked.success) return reply(400, { error: "Not a request this page understands." });
  const origin = requestOrigin(request);
  if (!origin) return reply(403, { error: "Open Rubric on its own website to use the practice realm." });
  const log = (job: string, message: string) => console.log(`[${job}] ${message}`);
  try {
    const result = await answer(asked.data, {
      token,
      store: await opened,
      now: Date.now(),
      origin,
      realm,
      post: (seed) => postPractice(env, seed, log),
      pass: async () => {
        // One pass at most every 20 seconds, whoever asks.
        if (Date.now() - lastNudge < NUDGE_EVERY_MS) return;
        lastNudge = Date.now();
        await runDemo(env, providers(env), Date.now() + 40_000, log);
      },
    });
    return reply(result.status, result.body);
  } catch (err) {
    if (isChainUnavailable(err)) return reply(503, { error: err.message });
    console.log(`[demo] ${asked.data.action}: ${errorText(err)}`);
    return reply(502, { error: "The practice realm is not reachable right now. Try again in a minute." });
  }
}
