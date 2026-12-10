// Quiz badges are paused for the expert domains: the answer key can be worked out from the chain (docs/review-final.md R1).
// This file has no imports so the chain reads, the page and the helpers can all use it.
export const QUIZ_PAUSED_DOMAINS: readonly string[] = ["medical", "legal", "finance", "coding"];
export const QUIZ_PAUSED_TEXT = "Quiz badges are paused for expert domains until a salted answer key ships.";
export const quizOpen = (domain: string) => !QUIZ_PAUSED_DOMAINS.includes(domain);
