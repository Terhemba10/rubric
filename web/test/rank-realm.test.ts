import { describe, expect, it } from "vitest";
import { badgeInfo, raterInfo, taskInfoFor } from "@/lib/chain/types";
import { kindLabel, voteLabel } from "@/lib/format";
import { orderings, orderOf, permutations, rankSize, rankText, voteOfOrder } from "@/lib/rank";
import { EMPTY_FORM, postArgs, postFunc, validatePost, type PostForm } from "@/lib/post/validate";

const I = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return n === 0 ? {} : { N: b.toString("base64") };
};
const S = (value: string) => (value === "" ? {} : { V: { value } });
const T = (...fields: unknown[]) => ({ V: { Fields: fields } });

describe("rank votes", () => {
  it("number the orderings in lexicographic order", () => {
    expect(orderings(3)).toBe(6);
    expect(orderings(4)).toBe(24);
    expect(permutations(3)).toEqual([[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]);
    expect(rankText(3, 1)).toBe("A › B › C");
    expect(rankText(3, 4)).toBe("B › C › A");
    expect(rankText(3, 6)).toBe("C › B › A");
    expect(rankText(4, 24)).toBe("D › C › B › A");
    expect(rankText(3, 7)).toBe("—");
  });
  it("go both ways", () => {
    for (const k of [3, 4]) for (let v = 1; v <= orderings(k); v++) expect(voteOfOrder(orderOf(k, v)!)).toBe(v);
    expect(voteOfOrder([0, 1])).toBe(1);
  });
  it("label a ranking task", () => {
    expect(rankSize("rank3")).toBe(3);
    expect(kindLabel("rank4")).toBe("Rank 4 answers");
    expect(voteLabel("rank3", 5)).toBe("C › A › B");
    expect(voteLabel("rank3", 255)).toBe("Abstained");
  });
});

describe("posting a ranking", () => {
  const rank: PostForm = { ...EMPTY_FORM, type: "text-rank3", question: "q", prompt: "p", answerA: "a", answerB: "b", answerC: "c", rubric: "r" };
  it("calls PostRank with the answers, minutes and project", () => {
    expect(postFunc(rank)).toBe("PostRank");
    expect(postArgs({ ...rank, minutes: 20, projectID: 7 })).toEqual(["general", "q", "p", "a", "b", "c", "", "r", "20", "7"]);
    expect(postArgs({ ...rank, type: "text-rank4", answerD: "d" })[6]).toBe("d");
    expect(postFunc({ ...rank, type: "text-ab" })).toBe("Post");
  });
  it("needs every answer", () => {
    expect(validatePost(rank)).toEqual({});
    expect(validatePost({ ...rank, answerC: "" }).answerC).toBeDefined();
    expect(validatePost({ ...rank, type: "text-rank4" }).answerD).toBeDefined();
  });
  it("sends the project id of an ordinary post", () => {
    const ab: PostForm = { ...EMPTY_FORM, question: "q", prompt: "p", answerA: "a", answerB: "b", rubric: "r", projectID: 4 };
    expect(postArgs(ab, true).slice(12)).toEqual(["10", "4"]);
  });
});

describe("reading the newest realm", () => {
  const c = T(I(1), I(6), I(1), I(0), I(0), I(0), I(0), I(0), I(0), I(0), I(0), I(0));
  it("reads a ranking task, with answers C and D, project and guidelines", () => {
    const fields = [I(3), S("rank"), S("general"), S("q"), S("p"), S("a"), S("b"), S("c"), S(""), S("r"), c, S("text"), S(""), S(""), S(""), S(""), S(""), S(""), S(""), S(""), I(3), I(0), I(0), I(9), S("Proj"), S("Be kind"), I(10)];
    const t = taskInfoFor(true)(T(...fields));
    expect(t).toMatchObject({ kind: "rank3", answerC: "c", answerD: "", projectID: 9, projectTitle: "Proj", guidelines: "Be kind", minutes: 10, panel: 3 });
    fields[8] = S("d");
    expect(taskInfoFor(true)(T(...fields)).kind).toBe("rank4");
  });
  it("reads badge levels and rater levels, or none from an older realm", () => {
    expect(badgeInfo(T(S("medical"), S("quiz"), S("provisional")))).toEqual({ domain: "medical", source: "quiz", level: "provisional" });
    expect(badgeInfo(T(S("medical"), S("granted")))).toEqual({ domain: "medical", source: "granted", level: "" });
    expect(raterInfo).toBeTypeOf("function");
  });
});

import { areasArg, PROJECT_LIMITS, quizAnswersArg, quizOptions, quizWait, validateProject } from "@/lib/front-door";
import { badgeLabel, LEVEL_LABEL, provisionalHint, shadowRows } from "@/lib/domains";

describe("areas, quiz, projects", () => {
  it("sends areas in domain order, or empty for every domain", () => {
    expect(areasArg(["general", "coding"])).toBe("coding,general");
    expect(areasArg([])).toBe("");
    expect(areasArg(["medical", "legal", "finance", "coding", "education", "customer-support", "general"])).toBe("");
  });
  it("builds the quiz answer string only when all ten are answered", () => {
    expect(quizAnswersArg([0, 1, 2, 3, 0, 1, 2, 3, 0, 1])).toBe("0,1,2,3,0,1,2,3,0,1");
    expect(quizAnswersArg([0, null, 2, 3, 0, 1, 2, 3, 0, 1])).toBeNull();
    expect(quizAnswersArg([0, 1])).toBeNull();
    expect(quizOptions("yes|no| maybe ")).toEqual(["yes", "no", "maybe"]);
  });
  it("tells how long until the next quiz attempt", () => {
    expect(quizWait({ nextAttempt: 0, locked: false }, 100)).toEqual({ blocks: 0, locked: false });
    expect(quizWait({ nextAttempt: 1600, locked: false }, 100)).toEqual({ blocks: 1500, locked: false });
    expect(quizWait({ nextAttempt: 155100, locked: true }, 100)).toEqual({ blocks: 155000, locked: true });
    expect(quizWait({ nextAttempt: 50, locked: true }, 100)).toEqual({ blocks: 0, locked: false });
  });
  it("checks a new project the way the realm does (bytes)", () => {
    expect(validateProject("Ok title", "")).toEqual({});
    expect(validateProject("ab", "").title).toBeDefined();
    expect(validateProject("é".repeat(41), "").title).toBeDefined(); // 82 bytes
    expect(validateProject("Fine", "x".repeat(PROJECT_LIMITS.guidelines + 1)).guidelines).toBeDefined();
  });
});

describe("badge levels and the AI shadow record", () => {
  it("marks a provisional badge and says how it is confirmed", () => {
    expect(badgeLabel({ domain: "medical", source: "quiz", level: "provisional" })).toBe("Medical expert, provisional (quiz)");
    expect(badgeLabel({ domain: "medical", source: "earned", level: "expert" })).toBe("Medical expert (earned)");
    expect(provisionalHint()).toContain("5 counted votes at 80%");
    expect(provisionalHint()).toContain("below 60%");
    expect(LEVEL_LABEL["appeal-juror"]).toBe("Appeal juror");
  });
  it("works out the AI's accuracy against the experts per domain", () => {
    const rows = shadowRows([
      { domain: "legal", committed: 4, revealed: 3, agreed: 3 },
      { domain: "medical", committed: 0, revealed: 0, agreed: 0 },
      { domain: "finance", committed: 3, revealed: 3, agreed: 1 },
    ]);
    expect(rows.map((r) => [r.domain, r.percent])).toEqual([["medical", -1], ["legal", 75], ["finance", 33]]);
  });
});

import { recentIds, shadowable, shadowSalt } from "@/lib/server/shadow";
import { saltFor } from "@/lib/server/judge";

describe("shadow job helpers", () => {
  it("derives a salt of its own from the seed", () => {
    expect(shadowSalt("seed words", 5)).toBe(shadowSalt("seed words", 5));
    expect(shadowSalt("seed words", 5)).not.toBe(shadowSalt("seed words", 6));
    expect(shadowSalt("seed words", 5)).not.toBe(saltFor("seed words", 5, 0));
  });
  it("looks back over the newest cases only", () => {
    expect(recentIds(3)).toEqual([3, 2, 1]);
    expect(recentIds(100, 4)).toEqual([100, 99, 98, 97]);
    expect(recentIds(0)).toEqual([]);
  });
  it("applies to experts-only cases the AI can vote on", () => {
    expect(shadowable({ expertsOnly: true, kind: "ab" })).toBe(true);
    expect(shadowable({ expertsOnly: true, kind: "rank3" })).toBe(false);
    expect(shadowable({ expertsOnly: false, kind: "ab" })).toBe(false);
  });
});

import { median, minutesText, sealRows } from "@/lib/seal-time";

describe("time from being drawn to sealing", () => {
  const sample = (blocks: number, estimateMinutes = 10, group = "Coding · A/B") => ({ group, blocks, estimateMinutes });
  it("takes the median", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
  it("hides a group with fewer than 5 votes", () => {
    expect(sealRows([sample(10), sample(10), sample(10), sample(10)])).toEqual([]);
  });
  it("leaves out votes over 4x the estimate and reports them", () => {
    // 3.65 s per block: 100 blocks is about 6 min; 1000 blocks is about 61 min, over 40 min
    const rows = sealRows([sample(100), sample(100), sample(100), sample(100), sample(100), sample(1000)]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ votes: 5, slow: 1, slowAfter: 40 });
    expect(Math.round(rows[0].medianMinutes)).toBe(6);
    expect(minutesText(rows[0].medianMinutes)).toBe("6 min");
  });
  it("counts only the votes that stay within the limit toward the minimum", () => {
    expect(sealRows([sample(100), sample(100), sample(100), sample(100), sample(1000), sample(1000)])).toEqual([]);
  });
});

import { getQuizFor } from "@/lib/chain/reads";
import { QUIZ_PAUSED_DOMAINS, QUIZ_PAUSED_TEXT, quizOpen, submitQuizArgs } from "@/lib/front-door";

describe("quiz paused for expert domains", () => {
  const ADDR = "g1dmmzzhffye0rglfz57npuj5yhf52upawjsl4pm";
  it("pauses exactly medical, legal, finance and coding", () => {
    expect([...QUIZ_PAUSED_DOMAINS].sort()).toEqual(["coding", "finance", "legal", "medical"]);
    for (const d of QUIZ_PAUSED_DOMAINS) expect(quizOpen(d)).toBe(false);
    expect(quizOpen("education")).toBe(true);
    expect(quizOpen("customer-support")).toBe(true);
  });
  it("cannot build a submission for a paused domain", () => {
    const all = Array(10).fill(1);
    for (const d of QUIZ_PAUSED_DOMAINS) expect(() => submitQuizArgs(d, all)).toThrow(QUIZ_PAUSED_TEXT);
    expect(submitQuizArgs("education", all)).toEqual(["education", "1,1,1,1,1,1,1,1,1,1"]);
    expect(() => submitQuizArgs("education", [1, null, 1, 1, 1, 1, 1, 1, 1, 1])).toThrow("Answer every question");
  });
  it("cannot fetch questions for a paused domain, without touching the chain", async () => {
    for (const d of QUIZ_PAUSED_DOMAINS) await expect(getQuizFor(ADDR, d)).rejects.toThrow(QUIZ_PAUSED_TEXT);
  });
});

import { OFFERED_TYPES, RANK4_NOTE } from "@/lib/post/validate";

describe("rank 4 stays offered, with a warning", () => {
  it("lists rank 3 and rank 4, and says rank 3 is recommended", () => {
    const ids = OFFERED_TYPES.map((t) => t.id);
    expect(ids).toContain("text-rank3");
    expect(ids).toContain("text-rank4");
    expect(RANK4_NOTE).toBe("Rank 3 recommended: with 3 jurors, 4 answers often tie.");
    expect(OFFERED_TYPES.find((t) => t.id === "text-rank4")?.hint).toContain(RANK4_NOTE);
  });
  it("a complete rank 4 post is valid", () => {
    const form: PostForm = { ...EMPTY_FORM, type: "text-rank4", question: "q", prompt: "p", answerA: "a", answerB: "b", answerC: "c", answerD: "d", rubric: "r" };
    expect(validatePost(form).type).toBeUndefined();
    expect(validatePost(form).answerD).toBeUndefined();
  });
});

import { QUIZ_PAUSED_TEXT as PAUSED } from "@/lib/quiz-pause";
import { OUTAGE_TEXT, OUTAGE_AFTER_MS } from "@/components/ui";

describe("wording", () => {
  it("quiz pause and outage texts are exact", () => {
    expect(PAUSED).toBe("Quiz badges for expert areas are paused until a salted answer key ships. Use Apply as an expert.");
    expect(OUTAGE_TEXT).toBe("The Gno.land test network is not answering right now. Nothing is lost; this page will load by itself when it is back.");
    expect(OUTAGE_AFTER_MS).toBe(15_000);
  });
});
