import { UGNOT_PER_GNOT } from "./config";
import { isRank, rankSize, rankText } from "./rank";
import type { Phase, RaterInfo, Stats } from "./chain/types";

// Onyx averaged 3.65 s a block over 200 blocks (docs/gas.md). Times are estimates.
export const SECONDS_PER_BLOCK = 3.65;

export function gnot(ugnot: number): string {
  return `${(ugnot / UGNOT_PER_GNOT).toFixed(2)} GNOT`;
}

export function signedGnot(ugnot: number): string {
  const sign = ugnot > 0 ? "+" : ugnot < 0 ? "−" : "";
  return `${sign}${gnot(Math.abs(ugnot))}`;
}

export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-3)}`;
export const caseLabel = (id: number) => `#${String(id).padStart(4, "0")}`;
export const displayName = (r: Pick<RaterInfo, "name" | "address">) => r.name || shortAddress(r.address);

export function duration(blocks: number): string {
  const s = Math.max(0, Math.round(blocks * SECONDS_PER_BLOCK));
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(s / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
}

/** A length of time for running text: "10 minutes", "1 hour 2 minutes". */
export function roughly(blocks: number): string {
  const minutes = Math.max(1, Math.round((blocks * SECONDS_PER_BLOCK) / 60));
  const part = (n: number, unit: string) => (n ? `${n} ${unit}${n === 1 ? "" : "s"}` : "");
  return [part(Math.floor(minutes / 60), "hour"), part(minutes % 60, "minute")].filter(Boolean).join(" ");
}

export const settledSeats = (s: Stats) => s.coherent + s.incoherent + s.missed + s.neutral + s.abstained + s.near;

export const kindLabel = (kind: string) =>
  kind === "ab" ? "A/B comparison" : isRank(kind) ? `Rank ${rankSize(kind)} answers` : "Score 1–5";

export function voteLabel(kind: string, vote: number): string {
  if (vote === 255) return "Abstained";
  if (vote === 0) return "—";
  if (isRank(kind)) return rankText(rankSize(kind), vote);
  return kind === "ab" ? (vote === 1 ? "A" : "B") : String(vote);
}

export const PHASE_LABEL: Record<Phase, string> = {
  open: "Waiting for jury",
  commit: "Commit",
  reveal: "Reveal",
  appeal: "Appeal",
  final: "Settled",
  cancelled: "Cancelled",
};
