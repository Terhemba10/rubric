// Expert applications: the shape, the limits and the checks, shared by the form and the server.
// Applications are private: a wallet-signed form, kept in the owner's database only, never sent to any AI,
// deleted once a decision is made.
import { z } from "zod";
import { DOMAINS } from "./domains";

export const APPLY_DOMAINS = DOMAINS.filter((d) => d.id !== "general").map((d) => d.id) as [string, ...string[]];
export const LIMITS = { summary: 500, answer: 500, link: 200, questionText: 300, minQuestions: 3, maxQuestions: 5, maxYears: 60 } as const;

const domain = z.enum(APPLY_DOMAINS);

export const form = z.object({
  domain,
  years: z.number().int().min(0).max(LIMITS.maxYears),
  link: z.string().max(LIMITS.link).refine((v) => v === "" || /^https?:\/\/[^\s]+$/.test(v), "The link must start with http:// or https://"),
  summary: z.string().trim().min(20, "Write at least a sentence about your experience.").max(LIMITS.summary),
  answers: z.array(z.string().trim().min(1, "Answer every question.").max(LIMITS.answer)).min(LIMITS.minQuestions).max(LIMITS.maxQuestions),
});
export type Form = z.infer<typeof form>;

export const questionsFor = z.array(z.string().trim().min(5).max(LIMITS.questionText)).min(LIMITS.minQuestions).max(LIMITS.maxQuestions);

export const APPLY_TITLE = "Rubric: apply for an expert badge. This form is private.";
export const REVIEW_TITLE = "Rubric: sign in to review expert applications.";
