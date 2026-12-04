export type Log = (job: string, message: string) => void;

// Leave room for one more LLM call and transaction before the function limit.
export const outOfTime = (deadline: number) => Date.now() > deadline;

export function errorText(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  return text.length > 300 ? text.slice(0, 300) + "…" : text;
}
