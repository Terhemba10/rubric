// Proof that a request comes from the owner of a wallet: a one-time message
// signed with Adena's SignArbitrary (ADR-036 with the chain ID). It is free,
// cannot be broadcast as a transaction and moves nothing. After one good proof
// the browser gets a token, so looking at or removing alerts needs no new
// signature. All keys are derived from the bot token; nothing else to set up.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { encodeSecp256k1Pubkey, pubkeyToAddress } from "@cosmjs/amino";
import { Secp256k1, Secp256k1Signature, sha256 } from "@cosmjs/crypto";
import { fromBase64, toBase64, toUtf8 } from "@cosmjs/encoding";
import { encodeCharacterSet, sortedJsonStringify, stringToUTF8 } from "@gnolang/tm2-js-client";
import { z } from "zod";
import { CHAIN_ID } from "../../config";

export const CHALLENGE_MS = 10 * 60_000;
export const SESSION_MS = 30 * 24 * 60 * 60_000;

export const derive = (token: string, purpose: string) => createHmac("sha256", token).update(`rubric:${purpose}`).digest("hex");
export const digest = (text: string) => createHash("sha256").update(text).digest("hex");

export function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** What a challenge is for. `content` (a digest of what is being sent) is signed along with it. */
export type Scope = { title?: string; content?: string };
const scopeKey = (s: Scope) => (s.title || s.content ? `:${s.title ?? ""}:${s.content ?? ""}` : "");
const ALERTS_TITLE = "Rubric: set up Telegram alerts for this wallet.";

const challengeText = (address: string, nonce: string, expires: number, origin: string, scope: Scope = {}) =>
  [
    scope.title ?? ALERTS_TITLE,
    "Signing is free. It is not a transaction and moves nothing.",
    `Site: ${origin}`,
    `Wallet: ${address}`,
    `Code: ${nonce}`,
    ...(scope.content ? [`Content: ${scope.content}`] : []),
    `Valid until: ${new Date(expires).toISOString()}`,
  ].join("\n");

/** What the wallet is asked to sign, and the ticket that lets the server recognise it later. */
export function newChallenge(token: string, address: string, now: number, origin = "", scope: Scope = {}) {
  const nonce = randomBytes(12).toString("hex");
  const expires = now + CHALLENGE_MS;
  const ticket = `${nonce}.${expires}`;
  return { message: challengeText(address, nonce, expires, origin, scope), ticket: `${ticket}.${derive(token, `challenge:${address}:${origin}:${ticket}${scopeKey(scope)}`)}` };
}

/** The message behind a ticket this server issued for this address and site and that is still valid. */
export function openChallenge(token: string, address: string, ticket: string, now: number, origin = "", scope: Scope = {}) {
  const [nonce, expires, mac] = ticket.split(".");
  if (!mac || !same(mac, derive(token, `challenge:${address}:${origin}:${nonce}.${expires}${scopeKey(scope)}`))) return null;
  if (Number(expires) < now) return null;
  return { nonce, expires: Number(expires), message: challengeText(address, nonce, Number(expires), origin, scope) };
}

export const signature = z.object({
  pubKey: z.object({ typeUrl: z.literal("/tm.PubKeySecp256k1"), value: z.string().max(200) }),
  signature: z.string().max(200),
});
export type Signature = z.infer<typeof signature>;

/** The exact bytes Adena signs for SignArbitrary (the same form as @adena-wallet/sdk). */
export function signBytes(address: string, message: string): Uint8Array {
  const doc = {
    chain_id: CHAIN_ID,
    account_number: "0",
    sequence: "0",
    fee: { amount: [], gas: "0" },
    msgs: [{ type: "sign/MsgSignData", value: { signer: address, data: toBase64(toUtf8(message)) } }],
    memo: "",
  };
  return stringToUTF8(encodeCharacterSet(sortedJsonStringify(doc)));
}

/** True only if the key behind the address signed the message. */
export async function signedBy(address: string, message: string, proof: Signature): Promise<boolean> {
  try {
    const key = Secp256k1.compressPubkey(fromBase64(proof.pubKey.value));
    if (pubkeyToAddress(encodeSecp256k1Pubkey(key), "g") !== address) return false;
    const bytes = fromBase64(proof.signature);
    if (bytes.length !== 64) return false;
    return await Secp256k1.verifySignature(Secp256k1Signature.fromFixedLength(bytes), sha256(signBytes(address, message)), key);
  } catch {
    return false;
  }
}

export function newSession(token: string, address: string, now: number): string {
  const expires = now + SESSION_MS;
  return `${expires}.${derive(token, `session:${address}:${expires}`)}`;
}

export function sessionValid(token: string, address: string, session: string, now: number): boolean {
  const [expires, mac] = session.split(".");
  return !!mac && same(mac, derive(token, `session:${address}:${expires}`)) && Number(expires) >= now;
}
