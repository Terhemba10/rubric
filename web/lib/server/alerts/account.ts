// What the website may ask about one wallet's alerts. Every answer needs proof
// of ownership: a fresh signature to connect, or the token that proof earned.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { isAddress } from "../../chain/reads";
import { BOT_USERNAME } from "../../config";
import { CHALLENGE_MS, digest, newChallenge, newSession, openChallenge, sessionValid, signature, signedBy } from "./proof";
import type { Store } from "./store";

const address = z.string().refine(isAddress, "not a gno address");
export const ask = z.discriminatedUnion("action", [
  z.object({ action: z.literal("challenge"), address }),
  z.object({ action: z.literal("connect"), address, ticket: z.string().max(200), proof: signature }),
  z.object({ action: z.literal("status"), address, session: z.string().max(200) }),
  z.object({ action: z.literal("disconnect"), address, session: z.string().max(200) }),
]);
export type Ask = z.infer<typeof ask>;

export type Answer = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown>): Answer => ({ status: 200, body });
const no = (error: string): Answer => ({ status: 401, body: { error } });

export async function answer(a: Ask, token: string, store: Store, now: number): Promise<Answer> {
  if (a.action === "challenge") return ok(newChallenge(token, a.address, now));
  if (a.action === "connect") {
    const challenge = openChallenge(token, a.address, a.ticket, now);
    if (!challenge) return no("That request has expired. Try again.");
    if (!(await signedBy(a.address, challenge.message, a.proof))) return no("The signature does not match this wallet.");
    if (!(await store.spend(challenge.nonce, challenge.expires, now))) return no("That signature was already used. Try again.");
    const code = randomBytes(24).toString("base64url");
    await store.putCode(digest(code), a.address, now + CHALLENGE_MS, now);
    return ok({
      session: newSession(token, a.address, now),
      linked: await store.isLinked(a.address),
      link: `https://t.me/${BOT_USERNAME}?start=${code}`,
      expires: now + CHALLENGE_MS,
    });
  }
  if (!sessionValid(token, a.address, a.session, now)) return no("Sign again to manage alerts.");
  if (a.action === "disconnect") await store.remove(a.address);
  return ok({ linked: await store.isLinked(a.address) });
}
