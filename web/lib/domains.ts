// Domain tracks. A task's category is stored on chain as free text; new tasks pick one of
// these seven. A category that is not in the list (every case posted before domains existed)
// still shows as typed and counts under "general" wherever results are grouped by domain.
import { MIN_REWARD_UGNOT } from "./config";
import type { CategoryStats, RaterInfo, Stats } from "./chain/types";
import { settledSeats } from "./format";

export const DOMAINS = [
  { id: "medical", label: "Medical" },
  { id: "legal", label: "Legal" },
  { id: "finance", label: "Finance" },
  { id: "coding", label: "Coding" },
  { id: "education", label: "Education" },
  { id: "customer-support", label: "Customer support" },
  { id: "general", label: "General" },
] as const;

export type DomainId = (typeof DOMAINS)[number]["id"];
export type DomainFilter = DomainId | "all";

export const DEFAULT_DOMAIN: DomainId = "general";

const IDS: readonly string[] = DOMAINS.map((d) => d.id);

export const isDomain = (category: string): category is DomainId => IDS.includes(category);

/** The domain a stored category belongs to; anything unknown is general. */
export const domainOf = (category: string): DomainId => (isDomain(category) ? category : "general");

export const domainLabel = (id: DomainFilter) => (id === "all" ? "All" : (DOMAINS.find((d) => d.id === id)?.label ?? id));

/** Medical, legal and finance tasks carry a notice and a banner. Only the exact domain values do. */
export const SENSITIVE: readonly DomainId[] = ["medical", "legal", "finance"];
export const isSensitive = (category: string) => (SENSITIVE as readonly string[]).includes(category);

export const SENSITIVE_NOTICE = "Only made-up or textbook examples. No real patients, clients, names or case files.";
export const SENSITIVE_BANNER =
  "Evaluation exercise — not medical, legal or financial advice. Raters judge which AI answer is more accurate and safe.";

const ZERO: Stats = { near: 0, seats: 0, coherent: 0, incoherent: 0, missed: 0, neutral: 0, abstained: 0, won: 0, lost: 0 };

/** A rater's settled results in one domain, summed over the categories that belong to it. */
export function domainStats(rater: Pick<RaterInfo, "categories" | "juror">, domain: DomainFilter): Stats {
  if (domain === "all") return rater.juror.stats;
  return rater.categories
    .filter((c) => domainOf(c.category) === domain)
    .reduce<Stats>(
      (sum, c: CategoryStats) => ({
        seats: sum.seats + c.seats,
        coherent: sum.coherent + c.coherent,
        incoherent: sum.incoherent + c.incoherent,
        missed: sum.missed + c.missed,
        neutral: sum.neutral + c.neutral,
        abstained: sum.abstained + c.abstained,
        near: sum.near + c.near,
        won: sum.won + c.won,
        lost: sum.lost + c.lost,
      }),
      ZERO,
    );
}

/**
 * Accuracy: votes that matched the ruling or came within one point of it (near), over every counted
 * vote including missed ones. Without near votes this is the realm's own agreement rate. -1 when nothing counted.
 */
export function accuracy(s: Pick<Stats, "coherent" | "incoherent" | "missed" | "near">): number {
  const n = s.coherent + s.incoherent + s.missed + s.near;
  return n === 0 ? -1 : Math.floor(((s.coherent + s.near) * 100) / n);
}

/** The realm's expert-badge rule (jury/r/rubric2/domains.gno): this many counted votes at this agreement. */
export const BADGE_MIN_VOTES = 5;
export const BADGE_MIN_PERCENT = 80;

/** Counted votes for the badge: missed seats do not count. */
export function badgeProgress(s: Pick<Stats, "coherent" | "incoherent" | "near">) {
  const counted = s.coherent + s.incoherent + s.near;
  const agreed = s.coherent + s.near;
  return {
    counted,
    percent: counted === 0 ? -1 : Math.floor((agreed * 100) / counted),
    earned: counted >= BADGE_MIN_VOTES && agreed * 100 >= BADGE_MIN_PERCENT * counted,
  };
}

/** "Earn the Medical badge: 2 of 5 counted votes, 50% agreement" for a domain the rater does not hold yet. */
export function badgeHint(rater: Pick<RaterInfo, "categories" | "juror">, domain: DomainId): string {
  const p = badgeProgress(domainStats(rater, domain));
  const agreement = p.percent < 0 ? "no agreement yet" : `${p.percent}% agreement`;
  return `Earn the ${domainLabel(domain)} badge: ${Math.min(p.counted, BADGE_MIN_VOTES)} of ${BADGE_MIN_VOTES} counted votes, ${agreement} (needs ${BADGE_MIN_PERCENT}%)`;
}

export type Badge = { domain: string; source: string; level?: string };

/** Badge domains in the fixed domain order, ignoring anything the realm lists that this build does not know. */
export function sortBadges(badges: Badge[]): Badge[] {
  return DOMAINS.flatMap((d) => badges.filter((b) => b.domain === d.id));
}

export const badgeLabel = (b: Badge) =>
  `${domainLabel(b.domain as DomainId)} expert${b.level === "provisional" ? ", provisional" : ""}${b.source ? ` (${b.source})` : ""}`;

export const BADGE_WITHDRAW_PERCENT = 60;
export const BADGE_WINDOW = 10;

/** What a rater's level means, in the words the realm uses. */
export const LEVEL_LABEL: Record<string, string> = {
  rater: "Rater",
  expert: "Expert",
  "appeal-juror": "Appeal juror",
  suspended: "Suspended",
};
export const LEVEL_HELP: Record<string, string> = {
  rater: "Every registered rater starts here.",
  expert: "Holds at least one confirmed expert badge.",
  "appeal-juror": "At least 10 counted votes at 80% agreement: drawn for appeal rounds.",
  suspended: "Not drawn onto juries until reinstated.",
};

/** One line on a provisional badge: what confirms it and what withdraws it. */
export function provisionalHint(): string {
  return `Provisional until you have ${BADGE_MIN_VOTES} counted votes at ${BADGE_MIN_PERCENT}% agreement. Any badge is withdrawn if agreement over your last ${BADGE_WINDOW} counted votes falls below ${BADGE_WITHDRAW_PERCENT}%.`;
}

/** What a case shows while its experts-only jury cannot be drawn yet; null when nothing is missing. */
export function waitingForExperts(t: { expertsOnly: boolean; expertsNeeded: number; category: string }, phase: string): string | null {
  if (!t.expertsOnly || t.expertsNeeded <= 0 || phase !== "open") return null;
  const n = t.expertsNeeded;
  return `Waiting for ${n} ${domainOf(t.category)} ${n === 1 ? "expert" : "experts"}`;
}

/** A requester's cost for a domain: the full total of reward, deposit and storage. */
export function postTotal(reward: number, deposit: number, storage: number): number {
  return reward + deposit + storage;
}

/** Cases settled in the domain, for ranking and display. */
export const settledIn = settledSeats;

const NEAR_NOTE = "Within 1 point: no reward, no penalty";
export const resultLabel = (result: string) => (result === "near" ? NEAR_NOTE : result);

/** Raters with at least one settled case in the domain, best accuracy first, then more cases. All keeps the chain's order. */
export function rankInDomain(raters: RaterInfo[], domain: DomainFilter): RaterInfo[] {
  if (domain === "all") return raters;
  return raters
    .map((r) => ({ r, s: domainStats(r, domain) }))
    .filter(({ s }) => settledIn(s) > 0)
    .sort((a, b) => accuracy(b.s) - accuracy(a.s) || settledIn(b.s) - settledIn(a.s) || b.s.won - b.s.lost - (a.s.won - a.s.lost))
    .map(({ r }) => r);
}

/** How many raters have settled cases in each domain. */
export function domainCounts(raters: RaterInfo[]): Record<DomainFilter, number> {
  const out = { all: raters.length } as Record<DomainFilter, number>;
  for (const d of DOMAINS) out[d.id] = raters.filter((r) => settledIn(domainStats(r, d.id)) > 0).length;
  return out;
}

export type DomainSetting = { name: string; panel: number; minReward: number; minRate?: number; expertOnly: boolean };

/** A domain's settings from the realm; unknown (panel 0) when the realm has none for it. */
export function settingOf(settings: readonly DomainSetting[] | undefined, domain: string): DomainSetting {
  return settings?.find((s) => s.name === domain) ?? { name: domain, panel: 0, minReward: MIN_REWARD_UGNOT, expertOnly: false };
}

export const EXPERT_ONLY_NOTE = "Only raters with this domain's expert badge can judge this task.";

/** The AI shadow record per domain in display order; accuracy is agreed over committed, -1 when nothing was sealed. */
export function shadowRows(stats: readonly { domain: string; committed: number; revealed: number; agreed: number }[]) {
  return DOMAINS.flatMap((d) => stats.filter((s) => s.domain === d.id)).map((s) => ({
    domain: s.domain as DomainId,
    committed: s.committed,
    revealed: s.revealed,
    agreed: s.agreed,
    percent: s.committed === 0 ? -1 : Math.floor((s.agreed * 100) / s.committed),
  }));
}
