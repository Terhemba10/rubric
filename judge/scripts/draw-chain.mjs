// The drawer's hash chain. The chain's start is derived from the drawer's
// seed phrase, so one secret (DRAWER_MNEMONIC in Vercel) gives both the
// signing key and every draw secret.
//
//   secret[length] = sha256("rubric draw chain v1\n" + mnemonic)
//   secret[i]      = sha256(secret[i+1])
//   anchor         = secret[0]
//
// Each value is 64 hex characters and is hashed as that text, which is what
// the realm checks (jury.SecretHash). The realm stores the anchor; each early
// draw reveals the next secret, which becomes the new anchor.
import { createHash } from "node:crypto";

export const CHAIN_LENGTH = 2000;

export const sha256hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");

export function drawChain(mnemonic, length = CHAIN_LENGTH) {
  const chain = new Array(length + 1);
  chain[length] = sha256hex("rubric draw chain v1\n" + mnemonic);
  for (let i = length - 1; i >= 0; i--) chain[i] = sha256hex(chain[i + 1]);
  return chain;
}

// The secret that the realm's current anchor accepts, or null if the anchor
// is not from this chain or the chain is used up.
export function nextSecret(chain, anchor) {
  const i = chain.indexOf(anchor);
  return i < 0 || i + 1 >= chain.length ? null : chain[i + 1];
}
