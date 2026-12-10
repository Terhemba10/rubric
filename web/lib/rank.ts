// Ranking tasks: a juror orders 3 or 4 answers. A vote is the number of the ordering, 1..k!, with the orderings of
// answers 0..k-1 in lexicographic order (k = 3: 1=A,B,C 2=A,C,B 3=B,A,C 4=B,C,A 5=C,A,B 6=C,B,A).

const LETTERS = ["A", "B", "C", "D"];

export const rankSize = (kind: string): number => (kind === "rank4" ? 4 : kind === "rank3" ? 3 : 0);
export const isRank = (kind: string) => kind === "rank3" || kind === "rank4";
export const orderings = (k: number): number => (k === 4 ? 24 : k === 3 ? 6 : 0);

/** All orderings of 0..k-1 in lexicographic order. */
export function permutations(k: number): number[][] {
  if (k <= 0) return [[]];
  const out: number[][] = [];
  const walk = (prefix: number[], rest: number[]) => {
    if (rest.length === 0) return void out.push(prefix);
    for (const r of rest) walk([...prefix, r], rest.filter((x) => x !== r));
  };
  walk([], Array.from({ length: k }, (_, i) => i));
  return out;
}

/** The ordering a vote number stands for, as answer indexes (best first); null when out of range. */
export function orderOf(k: number, vote: number): number[] | null {
  const all = permutations(k);
  return vote >= 1 && vote <= all.length ? all[vote - 1] : null;
}

/** The vote number of an ordering; 0 when it is not a full ordering of k answers. */
export function voteOfOrder(order: number[]): number {
  const all = permutations(order.length);
  return all.findIndex((p) => p.every((x, i) => x === order[i])) + 1;
}

/** "A › C › B" for a vote number. */
export function rankText(k: number, vote: number): string {
  const order = orderOf(k, vote);
  return order ? order.map((i) => LETTERS[i]).join(" › ") : "—";
}
