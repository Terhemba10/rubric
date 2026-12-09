// The website's side of Telegram alerts (see lib/server/alerts/account.ts).
import { answer, ask } from "@/lib/server/alerts/account";
import { requestOrigin } from "@/lib/server/alerts/origin";
import { openStore } from "@/lib/server/alerts/store";
import { telegram } from "@/lib/server/alerts/telegram";
import { errorText } from "@/lib/server/job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

// Only how many wallets have alerts on: no address, no chat.
export async function GET() {
  const opened = openStore();
  if (!opened) return reply(503, { error: "Alerts are not set up on this server." });
  try {
    return reply(200, { subscribers: await (await opened).count() });
  } catch (err) {
    console.log(`[alerts] count: ${errorText(err)}`);
    return reply(502, { error: "Alerts are not reachable right now." });
  }
}

export async function POST(request: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const opened = openStore();
  if (!token || !opened) return reply(503, { error: "Alerts are not set up on this server." });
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
  // Challenges and signatures are tied to this site; a request from another origin gets nothing.
  const origin = requestOrigin(request);
  if ((asked.data.action === "challenge" || asked.data.action === "connect") && !origin) {
    return reply(403, { error: "Open Rubric on its own website to set up alerts." });
  }
  try {
    const result = await answer(asked.data, token, await opened, Date.now(), { origin: origin ?? undefined, bot: telegram(token) });
    return reply(result.status, result.body);
  } catch (err) {
    console.log(`[alerts] ${asked.data.action}: ${errorText(err)}`);
    return reply(502, { error: "Alerts are not reachable right now. Try again in a minute." });
  }
}
