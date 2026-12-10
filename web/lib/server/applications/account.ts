// What the website may ask about expert applications. Applying and reviewing both need a wallet signature.
import { seedQuestions, seedReference } from "./seed";
import { z } from "zod";
import { isAddress } from "../../chain/reads";
import { createHash } from "node:crypto";
import { APPLY_DOMAINS, APPLY_TITLE, form, type Form, questionsFor, REVIEW_TITLE } from "../../applications";
import { newChallenge, newSession, openChallenge, sessionValid, signature, signedBy } from "../alerts/proof";
import type { AppStore } from "./store";

/** Binds a signature to exactly this form. */
export const formDigest = (f: Form) =>
  createHash("sha256").update(JSON.stringify([f.domain, f.years, f.link, f.summary, f.answers])).digest("hex");

const address = z.string().refine(isAddress, "not a gno address");
const session = z.string().max(200);
const domain = form.shape.domain;

export const ask = z.discriminatedUnion("action", [
  z.object({ action: z.literal("questions"), domain }),
  z.object({ action: z.literal("challenge"), address, form }),
  z.object({ action: z.literal("submit"), address, form, ticket: z.string().max(200), proof: signature }),
  z.object({ action: z.literal("review-challenge"), address }),
  z.object({ action: z.literal("review-connect"), address, ticket: z.string().max(200), proof: signature }),
  z.object({ action: z.literal("list"), address, session }),
  z.object({ action: z.literal("decide"), address, session, applicant: address, domain, result: z.enum(["approved", "rejected"]) }),
  z.object({ action: z.literal("set-questions"), address, session, domain, questions: z.array(z.string().max(300)).max(5) }),
]);
export type Ask = z.infer<typeof ask>;
export type Answer = { status: number; body: Record<string, unknown> };
const ok = (body: Record<string, unknown>): Answer => ({ status: 200, body });
const no = (status: number, error: string): Answer => ({ status, body: { error } });

type Deps = { token: string; store: AppStore; now: number; origin: string; staff: () => Promise<string[]> };

export async function answer(a: Ask, d: Deps): Promise<Answer> {
  const { token, store, now, origin } = d;
  if (a.action === "questions") return ok({ questions: await store.questions(a.domain) });

  if (a.action === "challenge" || a.action === "submit") {
    const questions = await store.questions(a.form.domain);
    if (questions.length === 0) return no(409, "There are no questions for this domain yet.");
    if (a.form.answers.length !== questions.length) return no(400, `Answer all ${questions.length} questions.`);
    const scope = { title: APPLY_TITLE, content: formDigest(a.form) };
    if (a.action === "challenge") return ok(newChallenge(token, a.address, now, origin, scope));
    const challenge = openChallenge(token, a.address, a.ticket, now, origin, scope);
    if (!challenge) return no(401, "That request has expired or the form changed. Try again.");
    if (!(await signedBy(a.address, challenge.message, a.proof))) return no(401, "The signature does not match this wallet.");
    if (!(await store.spend(challenge.nonce, challenge.expires, now))) return no(401, "That signature was already used. Try again.");
    if (!(await store.submit(a.address, a.form, now))) return no(503, "The queue is full right now. Try again later.");
    return ok({ received: true });
  }

  if (a.action === "review-challenge") {
    if (!(await d.staff()).includes(a.address)) return no(403, "Only the owner or a moderator can review applications.");
    return ok(newChallenge(token, a.address, now, origin, { title: REVIEW_TITLE }));
  }
  if (a.action === "review-connect") {
    const challenge = openChallenge(token, a.address, a.ticket, now, origin, { title: REVIEW_TITLE });
    if (!challenge) return no(401, "That request has expired. Try again.");
    if (!(await signedBy(a.address, challenge.message, a.proof))) return no(401, "The signature does not match this wallet.");
    if (!(await store.spend(challenge.nonce, challenge.expires, now))) return no(401, "That signature was already used. Try again.");
    if (!(await d.staff()).includes(a.address)) return no(403, "Only the owner or a moderator can review applications.");
    return ok({ session: newSession(token, a.address, now) });
  }

  // Everything below is for staff with a session.
  if (!sessionValid(token, a.address, a.session, now)) return no(401, "Sign in again to review.");
  if (!(await d.staff()).includes(a.address)) return no(403, "Only the owner or a moderator can review applications.");
  if (a.action === "list") {
    // The key goes to staff only, and only for a domain still using the built-in questions (a rewritten set has no key).
    const reference: Record<string, { correct: string; why: string }[]> = {};
    for (const d of APPLY_DOMAINS) if (JSON.stringify(await store.questions(d)) === JSON.stringify(seedQuestions(d)) && seedQuestions(d).length > 0) reference[d] = seedReference(d);
    return ok({ applications: await store.pending(), reference });
  }
  if (a.action === "set-questions") {
    const parsed = questionsFor.safeParse(a.questions);
    if (!parsed.success) return no(400, "Write 3 to 5 questions, each at least 5 characters.");
    await store.setQuestions(a.domain, parsed.data);
    return ok({ questions: parsed.data });
  }
  // decide: the badge itself is granted on chain by the signer in Adena; here the application is deleted.
  if (!(await store.decide(a.applicant, a.domain, a.result, now))) return no(404, "There is no such application.");
  return ok({ decided: a.result });
}
