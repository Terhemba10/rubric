import { createClient } from "@libsql/client";
import { describe, expect, it } from "vitest";
import { APPLY_DOMAINS, LIMITS, questionsFor } from "@/lib/applications";
import { SEED_BANK, seedQuestions, seedReference } from "@/lib/server/applications/seed";
import { AppStore } from "@/lib/server/applications/store";

const FOUR = ["medical", "legal", "finance", "coding"];

describe("apply question bank", () => {
  it("has 4 questions for each of medical, legal, finance and coding (16 in all)", () => {
    for (const d of FOUR) {
      expect(APPLY_DOMAINS).toContain(d);
      expect(seedQuestions(d)).toHaveLength(4);
      expect(seedReference(d)).toHaveLength(4);
      expect(questionsFor.safeParse(seedQuestions(d)).success).toBe(true);
    }
    expect(FOUR.flatMap(seedQuestions)).toHaveLength(16);
  });
  it("every item has a key and a short explanation, within the limits", () => {
    for (const items of Object.values(SEED_BANK)) {
      for (const i of items) {
        expect(i.correct.length).toBeGreaterThan(0);
        expect(i.why.length).toBeGreaterThan(10);
        expect(i.question.length).toBeLessThanOrEqual(LIMITS.questionText);
      }
    }
  });
  it("medical stays first aid: no medicines or doses", () => {
    const text = seedQuestions("medical").concat(seedReference("medical").map((r) => r.why)).join(" ").toLowerCase();
    for (const bad of [" mg", "dose", "dosage", "tablet", "pill", "ibuprofen", "paracetamol", "aspirin", "antibiotic", "prescri"]) expect(text).not.toContain(bad);
  });
  it("the store serves the built-in bank until the owner writes a set", async () => {
    const store = await AppStore.open(createClient({ url: ":memory:" }));
    expect(await store.questions("coding")).toEqual(seedQuestions("coding"));
    expect(await store.questions("education")).toEqual([]);
    await store.setQuestions("coding", ["Custom question one?", "Custom question two?", "Custom question three?"]);
    expect(await store.questions("coding")).toHaveLength(3);
  });
});
