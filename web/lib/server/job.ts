export type Log = (job: string, message: string) => void;

// Leave room for one more LLM call and transaction before the function limit.
export const outOfTime = (deadline: number) => Date.now() > deadline;

/**
 * Why a value cannot be a seed phrase, or null if it has the right shape. Says
 * only how many words there are, never any of them.
 */
export function seedShapeProblem(value: string): string | null {
  const words = value.split(/\s+/).filter(Boolean).length;
  return words === 24 ? null : `holds ${words} ${words === 1 ? "word" : "words"}, not a 24-word seed phrase`;
}

export function errorText(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  return text.length > 300 ? text.slice(0, 300) + "…" : text;
}
