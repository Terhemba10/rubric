// What the website may ask about one wallet's alerts. Every answer needs proof
// of ownership: a fresh signature to connect, or the token that proof earned.
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { isAddress } from "../../chain/reads";
import { BOT_USERNAME } from "../../config";
import { CHALLENGE_MS, digest, newChallenge, newSession, openChallenge, sessionValid, signature, signedBy } from "./proof";
import type { Store } from "./store";
import type { Telegram } from "./telegram";

const address = z.string().refine(isAddress, "not a gno address");
export const ask = z.discriminatedUnion("action", [
  z.object({ action: z.literal("challenge"), address }),
  z.object({ action: z.literal("connect"), address, ticket: z.string().max(200), proof: signature }),
  z.object({ action: z.literal("status"), address, session: z.string().max(200) }),
  z.object({ action: z.literal("disconnect"), address, session: z.string().max(200) }),
  z.object({ action: z.literal("test"), address, session: z.string().max(200) }),
]);
export type Ask = z.infer<typeof ask>;

export type Answer = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown>): Answer => ({ status: 200, body });
const no = (error: string): Answer => ({ status: 401, body: { error } });

export const TEST_WINDOW_MS = 60_000;
export const TEST_TEXT = "Rubric test alert: your Telegram alerts work.";

/** `origin` is the site the request came from, already checked by the route; it is signed into the challenge. */
export async function answer(
  a: Ask,
  token: string,
  store: Store,
  now: number,
  extra: { origin?: string; bot?: Pick<Telegram, "send" | "setWebhook"> } = {},
): Promise<Answer> {
  const origin = extra.origin ?? "";
  if (a.action === "challenge") return ok(newChallenge(token, a.address, now, origin));
  if (a.action === "connect") {
    const challenge = openChallenge(token, a.address, a.ticket, now, origin);
    if (!challenge) return no("That request has expired. Try again.");
    if (!(await signedBy(a.address, challenge.message, a.proof))) return no("The signature does not match this wallet.");
    if (!(await store.spend(challenge.nonce, challenge.expires, now))) return no("That signature was already used. Try again.");
    // Only now, with a wallet that proved itself, is it worth telling Telegram where this site is.
    await extra.bot?.setWebhook().catch(() => undefined);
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
  if (a.action === "test") {
    const chat = await store.chatOf(a.address);
    if (!chat) return { status: 409, body: { error: "Connect Telegram first." } };
    if (!extra.bot) return { status: 503, body: { error: "Alerts are not set up on this server." } };
    const wait = await store.tryTest(a.address, now, TEST_WINDOW_MS);
    if (wait > 0) return { status: 429, body: { error: `Wait ${wait} seconds before sending another test alert.` } };
    try {
      // Only to this wallet's own linked chat.
      await extra.bot.send(chat, { text: TEST_TEXT, buttons: [] });
    } catch (err) {
      await store.untest(a.address);
      throw err;
    }
    return ok({ linked: true, sent: true });
  }
  if (a.action === "disconnect") await store.remove(a.address);
  return ok({ linked: await store.isLinked(a.address) });
}
