// What the website may ask the practice bots to do. A practice case needs a wallet signature, a staked visitor, and
// room under the rate limits. Everything that touches the chain runs inside the practice realm's scope.
import { z } from "zod";
import { getConfig, getRater, isAddress } from "../../chain/reads";
import { newChallenge, openChallenge, signature, signedBy } from "../alerts/proof";
import { PER_DAY, PER_WALLET_MS, waitText } from "../../demo";
import { inRealm } from "../realm-scope";
import type { DemoStore } from "./store";

const address = z.string().refine(isAddress, "not a gno address");
export const ask = z.discriminatedUnion("action", [
  z.object({ action: z.literal("challenge"), address }),
  z.object({ action: z.literal("request"), address, ticket: z.string().max(200), proof: signature }),
  z.object({ action: z.literal("mine"), address }),
  z.object({ action: z.literal("nudge") }),
]);
export type Ask = z.infer<typeof ask>;
export type Answer = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown>): Answer => ({ status: 200, body });
const no = (status: number, error: string, extra: Record<string, unknown> = {}): Answer => ({ status, body: { error, ...extra } });

export const TITLE = "Rubric practice: ask for a practice case on the practice realm. No real money is involved.";

export type Deps = {
  token: string;
  store: DemoStore;
  now: number;
  origin: string;
  realm: string;
  /** posts and approves one practice task; returns its request and case */
  post: (seed: number) => Promise<{ requestId: number; caseId: number | null }>;
  /** one pass of the bots (used by "nudge") */
  pass: () => Promise<void>;
};

export async function answer(a: Ask, d: Deps): Promise<Answer> {
  if (a.action === "nudge") {
    await d.pass();
    return ok({ ran: true });
  }
  if (a.action === "mine") {
    const last = await d.store.lastCase(a.address);
    return ok({ last });
  }
  if (a.action === "challenge") return ok(newChallenge(d.token, a.address, d.now, d.origin, { title: TITLE }));

  const challenge = openChallenge(d.token, a.address, a.ticket, d.now, d.origin, { title: TITLE });
  if (!challenge) return no(401, "That request has expired. Try again.");
  if (!(await signedBy(a.address, challenge.message, a.proof))) return no(401, "The signature does not match this wallet.");
  if (!(await d.store.spend(challenge.nonce, challenge.expires, d.now))) return no(401, "That signature was already used. Try again.");

  const rater = await inRealm(d.realm, async () => {
    const [config, r] = await Promise.all([getConfig(), getRater(a.address)]);
    return r && r.juror.stake >= config.minStake ? r : null;
  });
  if (!rater) return no(409, "Stake on the practice realm first (the minimum stake), then ask again.");

  const slot = await d.store.reserve(a.address, d.now);
  if (!("id" in slot)) {
    return no(429, slot.why === "wallet" ? `One practice case per wallet every ${PER_WALLET_MS / 60_000} minutes. Try again in ${waitText(slot.retryAfterMs)}.` : `The practice realm is at its limit of ${PER_DAY} cases a day. Try again in ${waitText(slot.retryAfterMs)}.`, { retryAfterMs: slot.retryAfterMs });
  }
  try {
    const posted = await inRealm(d.realm, () => d.post(slot.id));
    if (posted.caseId !== null) await d.store.attach(slot.id, posted.caseId);
    return ok({ requestId: posted.requestId, caseId: posted.caseId });
  } catch (err) {
    await d.store.release(slot.id); // the slot is given back when nothing was posted
    throw err;
  }
}
