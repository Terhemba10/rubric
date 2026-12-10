// How long jurors take from being drawn to sealing their vote. Display only: never used for pay or for ranking.
import { SECONDS_PER_BLOCK } from "./format";

export type SealSample = { group: string; blocks: number; estimateMinutes: number };
export type SealRow = { group: string; votes: number; medianMinutes: number; slow: number; slowAfter: number };

export const MIN_VOTES = 5;
/** A vote sealed after this many times the requester's estimate is left out of the median. */
export const SLOW_FACTOR = 4;

export const blocksToMinutes = (blocks: number) => (blocks * SECONDS_PER_BLOCK) / 60;

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Median per group. Votes slower than 4x the estimate are not counted (shown as "N+ min"); a group with fewer than
 * 5 counted votes is left out.
 */
export function sealRows(samples: readonly SealSample[]): SealRow[] {
  const groups = new Map<string, SealSample[]>();
  for (const s of samples) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);
  const rows: SealRow[] = [];
  for (const [group, list] of groups) {
    const counted: number[] = [];
    let slow = 0;
    let slowAfter = 0;
    for (const s of list) {
      const minutes = blocksToMinutes(s.blocks);
      if (s.estimateMinutes > 0 && minutes > SLOW_FACTOR * s.estimateMinutes) {
        slow++;
        slowAfter = Math.max(slowAfter, SLOW_FACTOR * s.estimateMinutes);
      } else counted.push(minutes);
    }
    if (counted.length >= MIN_VOTES) rows.push({ group, votes: counted.length, medianMinutes: median(counted), slow, slowAfter });
  }
  return rows.sort((a, b) => a.group.localeCompare(b.group));
}

export const minutesText = (m: number) => (m < 1 ? "under 1 min" : `${Math.round(m)} min`);
