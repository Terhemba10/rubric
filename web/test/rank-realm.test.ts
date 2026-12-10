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
