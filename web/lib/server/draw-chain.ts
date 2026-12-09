// The drawer's hash chain; the same construction as judge/scripts/draw-chain.mjs
// (v1 domain), which prints the anchor for the owner to set (a test keeps the two equal).
//
//   secret[length] = sha256(domain + mnemonic)
//   secret[i]      = sha256(secret[i+1]), hashed as hex text
//   anchor         = secret[0]
//
// The domain is "rubric draw chain v1\n" for the v1 realm and "rubric draw chain v2\n" for
// v2, so one seed phrase makes a different chain on each realm.
import { IS_V2 } from "../config";
import { sha256hex } from "../chain/tx";

export const DRAW_DOMAIN_V1 = "rubric draw chain v1\n";
export const DRAW_DOMAIN_V2 = "rubric draw chain v2\n";
/** The domain the configured realm's drawers use. */
export const DRAW_DOMAIN = IS_V2 ? DRAW_DOMAIN_V2 : DRAW_DOMAIN_V1;

export const CHAIN_LENGTH = 2000;

export function drawChain(mnemonic: string, length = CHAIN_LENGTH, domain = DRAW_DOMAIN): string[] {
  const chain = new Array<string>(length + 1);
  chain[length] = sha256hex(domain + mnemonic);
  for (let i = length - 1; i >= 0; i--) chain[i] = sha256hex(chain[i + 1]);
  return chain;
}

/** The secret the realm's current anchor accepts, or null if there is none. */
export function nextSecret(chain: string[], anchor: string): string | null {
  const i = chain.indexOf(anchor);
  return i < 0 || i + 1 >= chain.length ? null : chain[i + 1];
}
