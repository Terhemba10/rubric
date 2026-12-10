// The website's side of expert applications (see lib/server/applications/account.ts). Production only: it needs Turso and its own signing secret, APPLICATIONS_SIGNING_SECRET.
import { getModerators, getOwner } from "@/lib/chain/reads";
import { requestOrigin } from "@/lib/server/alerts/origin";
import { answer, ask } from "@/lib/server/applications/account";
import { openAppStore } from "@/lib/server/applications/store";
import { errorText } from "@/lib/server/job";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reply = (status: number, body: object) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  const token = process.env.APPLICATIONS_SIGNING_SECRET?.trim();
  const opened = openAppStore();
  if (!token || !opened) return reply(503, { error: "Applications are not set up on this server." });
  const text = await request.text();
  if (text.length > 12_000) return reply(413, { error: "Request too large." });
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    // refused below
  }
  const asked = ask.safeParse(json);
  if (!asked.success) return reply(400, { error: asked.error.issues[0]?.message ?? "Not a request this page understands." });
  const origin = requestOrigin(request);
  if (!origin) return reply(403, { error: "Open Rubric on its own website to apply." });
  try {
    const staff = async () => [await getOwner(), ...(await getModerators())];
    const result = await answer(asked.data, { token, store: await opened, now: Date.now(), origin, staff });
    return reply(result.status, result.body);
  } catch (err) {
    console.log(`[applications] ${asked.data.action}: ${errorText(err)}`);
    return reply(502, { error: "Applications are not reachable right now. Try again in a minute." });
  }
}
