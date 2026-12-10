// Helpers for the front door, the jobs board and the hourly figures. Pure, so they can be tested.
import type { RaterInfo, TaskInfo } from "./chain/types";
import { UGNOT_PER_GNOT } from "./config";
import { DOMAINS, settingOf, type DomainId, type DomainSetting } from "./domains";
import { voteLabel } from "./format";

/** Estimated minutes per juror a requester can pick (jury/r/rubric2/domains.gno allowedMinutes). */
export const MINUTES = [3, 5, 10, 20, 30, 60] as const;
export const DEFAULT_MINUTES = 10;
export const isMinutes = (n: number) => (MINUTES as readonly number[]).includes(n);

/** Smallest reward for a domain and estimated minutes: the larger of the domain minimum and minRate x panel x hours, rounded up. */
export function minRewardFor(setting: DomainSetting, minutes: number): number {
  if (setting.minRate === undefined || setting.panel <= 0) return setting.minReward;
  return Math.max(setting.minReward, Math.ceil((setting.minRate * setting.panel * minutes) / 60));
}

/** Estimated pay per juror-hour in ugnot: (reward / panel size) / minutes * 60. 0 when it cannot be worked out. */
export function hourlyRate(reward: number, panel: number, minutes: number): number {
  if (panel <= 0 || minutes <= 0) return 0;
  return Math.floor((reward * 60) / (panel * minutes));
}

export const hourlyText = (ugnotPerHour: number) => `≈ ${(ugnotPerHour / UGNOT_PER_GNOT).toFixed(2)} GNOT/hour`;
export const HOURLY_NOTE = "Estimate set by the requester. You earn this only if you vote with the final ruling.";
export const DRAW_NOTE = "Jurors are drawn at random for fairness: you can't pick a specific job; choose your areas and you'll be drawn.";

/** What a case pays per juror-hour, or null when the requester gave no estimate. */
export function jobHourly(task: Pick<TaskInfo, "minutes" | "panel"> & { case: { reward: number } }): number | null {
  const rate = hourlyRate(task.case.reward, task.panel, task.minutes);
  return rate > 0 ? rate : null;
}

// ---- areas: which domains a rater wants to be drawn in. Kept in this browser only until the realm stores them. ----

export const AREAS_KEY = (address: string) => `rubric.areas.v1:${address}`;
export const DEFAULT_AREAS: DomainId[] = ["general"];

type Store = Pick<Storage, "getItem" | "setItem">;

export function loadAreas(store: Store, address: string): DomainId[] {
  try {
    const raw = JSON.parse(store.getItem(AREAS_KEY(address)) ?? "null");
    if (!Array.isArray(raw)) return [...DEFAULT_AREAS];
    const ids = DOMAINS.map((d) => d.id).filter((id) => raw.includes(id));
    return ids.length > 0 ? ids : [...DEFAULT_AREAS];
  } catch {
    return [...DEFAULT_AREAS];
  }
}

export function saveAreas(store: Store, address: string, areas: DomainId[]) {
  store.setItem(AREAS_KEY(address), JSON.stringify(DOMAINS.map((d) => d.id).filter((id) => areas.includes(id))));
}

/** Whether a domain needs the expert badge to be drawn. Read from the realm; unknown settings mean open to all. */
export const needsBadge = (settings: readonly DomainSetting[] | undefined, domain: string) => settingOf(settings, domain).expertOnly;

// ---- progress of one wallet ----

export const PROGRESS_STEPS = ["Wallet connected", "Staked", "Active", "Drawn", "Paid"] as const;

/**
 * How far a wallet has come: connected, staked, active (the stake has passed the activation delay), drawn onto a jury,
 * paid (won a reward). Returns how many steps are done, from 0 to 5.
 */
export function walletProgress(address: string | null, rater: Pick<RaterInfo, "juror"> | null | undefined): number {
  if (!address) return 0;
  if (!rater || rater.juror.stake <= 0) return 1;
  const j = rater.juror;
  if (!(j.drawWeight > 0 || j.locked > 0 || j.stats.seats > 0)) return 2;
  if (!(j.stats.seats > 0 || j.activeCases.length > 0)) return 3;
  if (!(j.stats.won > 0)) return 4;
  return 5;
}

// ---- why did I win or lose ----

export function explainSeat(kind: string, result: string, vote: number, ruling: number): string {
  const mine = voteLabel(kind, vote);
  const final = ruling > 0 ? voteLabel(kind, ruling) : "no majority";
  switch (result) {
    case "coherent":
      return `You voted ${mine}, the same as the final ruling (${final}), so you share the reward.`;
    case "incoherent":
      return `You voted ${mine} but the final ruling was ${final}, so part of your stake was taken.`;
    case "missed":
      return "You did not seal or reveal a vote in time, so part of your stake was taken.";
    case "neutral":
      return "The jury had no majority, so nobody was rewarded or penalised.";
    case "abstained":
      return "You abstained: no reward and no penalty.";
    case "near":
      return `Your score (${mine}) was within 1 point of the ruling (${final}): no reward, no penalty.`;
    default:
      return "This case is not settled yet.";
  }
}

// ---- a request's progress: pending -> approved -> drawn -> verdict ----

export const REQUEST_STAGES = ["Pending review", "Approved", "Jury drawn", "Verdict"] as const;

/** Index of the stage a request is at; a rejected, cancelled or reclaimed request stops at the stage it reached. */
export function requestStage(status: string, task: { case: { rounds: number; phase: string } } | null): number {
  if (status === "pending" || status === "rejected" || status === "cancelled") return 0;
  if (!task) return 1;
  if (task.case.phase === "final") return 3;
  if (task.case.phase === "cancelled" || status === "reclaimed") return 1;
  return task.case.rounds > 0 ? 2 : 1;
}
