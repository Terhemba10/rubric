import { describe, expect, it } from "vitest";
import type { RaterInfo } from "@/lib/chain/types";
import { accuracy, domainCounts, domainOf, domainStats, DOMAINS, isDomain, isSensitive, rankInDomain } from "@/lib/domains";
import { EMPTY_FORM, validatePost } from "@/lib/post/validate";

const cat = (category: string, coherent: number, incoherent: number, missed = 0) => ({
  category, seats: coherent + incoherent + missed, coherent, incoherent, missed, neutral: 0, abstained: 0, near: 0, won: coherent, lost: incoherent,
});

function rater(address: string, categories: ReturnType<typeof cat>[], ai = false): RaterInfo {
  const sum = (k: "coherent" | "incoherent" | "missed" | "won" | "lost" | "seats") => categories.reduce((n, c) => n + c[k], 0);
  return {
    address, name: "", ai, model: "",
    agreement: 0, areas: [], level: "",
    categories,
    juror: {
      address, stake: 0, locked: 0, free: 0, drawWeight: 0, pending: 0, pendingAt: 0, withdrawing: 0, withdrawAt: 0, activeCases: [],
      stats: { seats: sum("seats"), coherent: sum("coherent"), incoherent: sum("incoherent"), missed: sum("missed"), neutral: 0, abstained: 0, near: 0, won: sum("won"), lost: sum("lost") },
    },
  } as RaterInfo;
}

describe("domain list", () => {
  it("has the seven domains with general last", () => {
    expect(DOMAINS.map((d) => d.id)).toEqual(["medical", "legal", "finance", "coding", "education", "customer-support", "general"]);
  });
  it("stored values pass post validation, and the form defaults to general", () => {
    expect(EMPTY_FORM.category).toBe("general");
    for (const d of DOMAINS) expect(validatePost({ ...EMPTY_FORM, category: d.id }).category).toBeUndefined();
  });
  it("maps unknown categories to general and keeps the typed text elsewhere", () => {
    expect(isDomain("legal")).toBe(true);
    expect(domainOf("summaries")).toBe("general");
    expect(domainOf("e2e-test")).toBe("general");
    expect(domainOf("")).toBe("general");
  });
  it("marks only medical, legal and finance as sensitive", () => {
    expect(["medical", "legal", "finance"].every(isSensitive)).toBe(true);
    expect(["coding", "education", "customer-support", "general", "medical-notes"].some(isSensitive)).toBe(false);
  });
});

describe("accuracy by domain", () => {
  const a = rater("g1a", [cat("medical", 3, 1), cat("summaries", 1, 1), cat("general", 2, 0, 1)]);
  it("sums categories into their domain, unlisted ones into general", () => {
    expect(domainStats(a, "medical")).toMatchObject({ coherent: 3, incoherent: 1 });
    expect(domainStats(a, "general")).toMatchObject({ coherent: 3, incoherent: 1, missed: 1 });
    expect(domainStats(a, "legal")).toMatchObject({ coherent: 0, seats: 0 });
    expect(domainStats(a, "all")).toBe(a.juror.stats);
  });
  it("computes accuracy as the realm does, -1 with nothing counted", () => {
    expect(accuracy(domainStats(a, "medical"))).toBe(75);
    expect(accuracy(domainStats(a, "general"))).toBe(60);
    expect(accuracy(domainStats(a, "legal"))).toBe(-1);
  });
});

describe("domain filter", () => {
  const ai = rater("g1ai", [cat("medical", 9, 1), cat("coding", 1, 3)], true);
  const h1 = rater("g1h1", [cat("medical", 4, 4)]);
  const h2 = rater("g1h2", [cat("coding", 5, 0)]);
  const all = [h1, ai, h2];
  it("keeps chain order for all", () => {
    expect(rankInDomain(all, "all").map((r) => r.address)).toEqual(["g1h1", "g1ai", "g1h2"]);
  });
  it("drops raters with no cases in the domain and ranks by accuracy there", () => {
    expect(rankInDomain(all, "medical").map((r) => r.address)).toEqual(["g1ai", "g1h1"]);
    expect(rankInDomain(all, "coding").map((r) => r.address)).toEqual(["g1h2", "g1ai"]);
    expect(rankInDomain(all, "legal")).toEqual([]);
  });
  it("counts raters per domain", () => {
    expect(domainCounts(all)).toMatchObject({ all: 3, medical: 2, coding: 2, legal: 0, general: 0 });
  });
});

import { oldHostRedirect } from "@/lib/old-host";

describe("old host redirect", () => {
  const old = "rubric-web-rho.vercel.app";
  it("does nothing unless the flag is 1", () => {
    expect(oldHostRedirect(undefined, old, "GET", "/leaderboard", "")).toBeNull();
    expect(oldHostRedirect("0", old, "GET", "/leaderboard", "")).toBeNull();
  });
  it("sends page visits on the old host to the new one, keeping path and query", () => {
    expect(oldHostRedirect("1", old, "GET", "/leaderboard", "?x=1")).toBe("https://rubric-jury.vercel.app/leaderboard?x=1");
    expect(oldHostRedirect("1", old, "GET", "/", "")).toBe("https://rubric-jury.vercel.app/");
  });
  it("leaves the webhook, the cron job, other hosts and non-GET alone", () => {
    expect(oldHostRedirect("1", old, "POST", "/api/telegram", "")).toBeNull();
    expect(oldHostRedirect("1", old, "GET", "/api/tick", "?background=1")).toBeNull();
    expect(oldHostRedirect("1", "rubric-jury.vercel.app", "GET", "/", "")).toBeNull();
    expect(oldHostRedirect("1", old, "POST", "/api/alerts", "")).toBeNull();
  });
});
