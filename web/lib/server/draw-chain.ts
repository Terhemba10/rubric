// The drawer's hash chain; the same construction as judge/scripts/draw-chain.mjs,
// which prints the anchor for the owner to set (a test keeps the two equal).
//
//   secret[length] = sha256("rubric draw chain v1\n" + mnemonic)
//   secret[i]      = sha256(secret[i+1]), hashed as hex text
//   anchor         = secret[0]
import { sha256hex } from "../chain/tx";

export const CHAIN_LENGTH = 2000;

export function drawChain(mnemonic: string, length = CHAIN_LENGTH): string[] {
  const chain = new Array<string>(length + 1);
  chain[length] = sha256hex("rubric draw chain v1\n" + mnemonic);
  for (let i = length - 1; i >= 0; i--) chain[i] = sha256hex(chain[i + 1]);
  return chain;
}

/** The secret the realm's current anchor accepts, or null if there is none. */
export function nextSecret(chain: string[], anchor: string): string | null {
  const i = chain.indexOf(anchor);
  return i < 0 || i + 1 >= chain.length ? null : chain[i + 1];
}
