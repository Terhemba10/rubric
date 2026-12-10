// Domain tracks. A task's category is stored on chain as free text; new tasks pick one of
// these seven. A category that is not in the list (every case posted before domains existed)
// still shows as typed and counts under "general" wherever results are grouped by domain.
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

const ZERO: Stats = { seats: 0, coherent: 0, incoherent: 0, missed: 0, neutral: 0, abstained: 0, won: 0, lost: 0 };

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
        won: sum.won + c.won,
        lost: sum.lost + c.lost,
      }),
      ZERO,
    );
}

/** Accuracy as the realm counts it: coherent over coherent, incoherent and missed. -1 when nothing counted. */
export function accuracy(s: Pick<Stats, "coherent" | "incoherent" | "missed">): number {
  const n = s.coherent + s.incoherent + s.missed;
  return n === 0 ? -1 : Math.floor((s.coherent * 100) / n);
}

/** Cases settled in the domain, for ranking and display. */
export const settledIn = settledSeats;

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
