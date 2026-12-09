// Which models the cloud judge can ask: whichever have a key set. A missing key
// is not an error; that provider is simply off.
import { claudeJudge, CLAUDE_DEFAULT_MODEL } from "./claude";
import { geminiJudge, GEMINI_DEFAULT_MODEL } from "./gemini";
import type { Ask, Explain } from "./verdict";

export type Provider = { family: "Gemini" | "Claude"; ask: Ask; explain: Explain };

type Env = Record<string, string | undefined>;

/** In order of preference: Gemini first, Claude when its key is added. */
export function providers(env: Env): Provider[] {
  const found: Provider[] = [];
  if (env.GEMINI_API_KEY) {
    const gemini = geminiJudge(env.GEMINI_API_KEY.trim(), env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL);
    found.push({ family: "Gemini", ask: gemini, explain: gemini.explain });
  }
  if (env.ANTHROPIC_API_KEY) {
    const claude = claudeJudge(env.ANTHROPIC_API_KEY.trim(), env.CLAUDE_MODEL || CLAUDE_DEFAULT_MODEL);
    found.push({ family: "Claude", ask: claude, explain: claude.explain });
  }
  return found;
}

/**
 * The provider that may vote as a judge with this on-chain model label. The
 * label is the judge's public identity, so another family's model never votes
 * under it.
 */
export const providerFor = (label: string, available: Provider[]) =>
  available.find((p) => label.startsWith(p.family)) ?? null;
