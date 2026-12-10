// Who counts as a real tester. Scripted "Test rater N" wallets are labelled; the AI judge is known by its AI flag.
import type { RaterInfo } from "./chain/types";

/** The builder's own wallets: never counted as outside testers. */
export const BUILDER_WALLETS: readonly string[] = [
  "g17zes8r7jy8rmpggmz6u9sunxyutl2gxaj2w202",
  "g1flg0zlad7ecaj5vz4d0c77wjs4asvxk9f2864d",
];

/** Scripted raters are named "Test rater 1", "Test rater 2", and so on. */
export const isTestRater = (name: string) => /^Test rater \d+$/i.test(name.trim());

export type RaterKind = "ai" | "test" | "human";
export const raterKind = (r: Pick<RaterInfo, "name" | "ai">): RaterKind => (r.ai ? "ai" : isTestRater(r.name) ? "test" : "human");
export const KIND_LABEL: Record<RaterKind, string> = { ai: "AI", test: "Test rater (script)", human: "Human" };

/** Real outside testers: registered, human, not a scripted test rater, not a builder wallet, owner or drawer. */
export function countTesters(raters: readonly Pick<RaterInfo, "address" | "name" | "ai">[], excluded: readonly string[]): number {
  const skip = new Set([...BUILDER_WALLETS, ...excluded]);
  return raters.filter((r) => raterKind(r) === "human" && !skip.has(r.address)).length;
}
