export type Log = (job: string, message: string) => void;

// Leave room for one more LLM call and transaction before the function limit.
export const outOfTime = (deadline: number) => Date.now() > deadline;

/**
 * A share of the time left before `deadline`, for a job that must not use it all: the drawer takes a share so a run of
 * settlements cannot leave the judge, which has to reveal in time, with none.
 */
export const share = (deadline: number, fraction: number, now = Date.now()) => now + Math.max(0, deadline - now) * fraction;

/**
 * Why a value cannot be a seed phrase, or null if it has the right shape. Says
 * only how many words there are, never any of them.
 */
export function seedShapeProblem(value: string): string | null {
  const words = value.split(/\s+/).filter(Boolean).length;
  return words === 24 ? null : `holds ${words} ${words === 1 ? "word" : "words"}, not a 24-word seed phrase`;
}

/** The realm's own reason, when a failed call carries the chain's log. */
function chainReason(err: unknown): string | null {
  const log = (err as { log?: unknown } | null)?.log;
  if (typeof log !== "string" || !log) return null;
  return /jury: [^"\\\n]+/.exec(log)?.[0] ?? /Data: [^\n]+/.exec(log)?.[0] ?? log.slice(0, 200);
}

export function errorText(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  const reason = chainReason(err);
  const text = reason ? `${reason.trim()} (${message})` : message;
  return text.length > 300 ? text.slice(0, 300) + "…" : text;
}
