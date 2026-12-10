// The checks of validate() in jury/r/rubric2/requests.gno and rubric.gno, run in the
// browser first so a mistake costs nothing. Every limit counts BYTES, as the realm does.
import { DEPOSIT_UGNOT, MIN_REWARD_UGNOT, UGNOT_PER_GNOT } from "../config";
import { isDomain } from "../domains";
import { isMinutes } from "../front-door";

export const LIMITS = {
  category: 24,
  question: 120,
  prompt: 600,
  chatPrompt: 2000,
  answer: 900,
  caption: 200,
  rubric: 400,
  url: 200,
} as const;

export type TaskType =
  | "text-ab"
  | "text-score"
  | "chat-ab"
  | "chat-score"
  | "image-score"
  | "image-ab-captions"
  | "image-ab-images"
  | "text-rank3"
  | "text-rank4";

export const TASK_TYPES: { id: TaskType; label: string; hint: string }[] = [
  { id: "text-ab", label: "Text · A/B", hint: "Raters pick the better of two text answers." },
  { id: "text-score", label: "Text · score 1–5", hint: "Raters score one text answer." },
  { id: "chat-ab", label: "Chat · A/B", hint: "A conversation; raters pick the better final reply." },
  { id: "chat-score", label: "Chat · score 1–5", hint: "A conversation; raters score the final reply." },
  { id: "image-score", label: "Image · score 1–5", hint: "One image; raters score it (the answer says what to judge)." },
  { id: "image-ab-captions", label: "Image · A/B captions", hint: "One image and two captions; raters pick the better caption." },
  { id: "image-ab-images", label: "Image · A/B images", hint: "Two images for one prompt; raters pick the better image." },
  { id: "text-rank3", label: "Text · rank 3 answers", hint: "Three text answers; raters put them in order, best first." },
  { id: "text-rank4", label: "Text · rank 4", hint: "Four text answers; raters put them in order, best first." },
];

/** Ranking four answers is not offered: with 3 jurors and 4 answers ties are likely (docs/review-final.md R9). */
export const RANK4_PAUSED = "Rank 3 answers: ranking four answers is paused, because with a small jury ties are likely.";
export const OFFERED_TYPES = TASK_TYPES.filter((t) => t.id !== "text-rank4");

/** Types only a realm with ranking tasks accepts. */
export const RANK_TYPES: TaskType[] = ["text-rank3", "text-rank4"];
export const isRankType = (t: TaskType) => RANK_TYPES.includes(t);

export type TaskShape = { kind: "ab" | "score" | "rank"; format: "text" | "chat" | "image"; images: 0 | 1 | 2 };

export function shapeOf(type: TaskType): TaskShape {
  switch (type) {
    case "text-ab":
      return { kind: "ab", format: "text", images: 0 };
    case "text-score":
      return { kind: "score", format: "text", images: 0 };
    case "chat-ab":
      return { kind: "ab", format: "chat", images: 0 };
    case "chat-score":
      return { kind: "score", format: "chat", images: 0 };
    case "image-score":
      return { kind: "score", format: "image", images: 1 };
    case "image-ab-captions":
      return { kind: "ab", format: "image", images: 1 };
    case "image-ab-images":
      return { kind: "ab", format: "image", images: 2 };
    case "text-rank3":
    case "text-rank4":
      return { kind: "rank", format: "text", images: 0 };
  }
}

export type PostForm = {
  type: TaskType;
  category: string;
  question: string;
  prompt: string;
  answerA: string;
  answerB: string;
  /** ranking tasks only */
  answerC: string;
  answerD: string;
  rubric: string;
  imageAURL: string;
  imageASha: string;
  imageBURL: string;
  imageBSha: string;
  /** GNOT as typed */
  reward: string;
  /** the requester's estimate of minutes per juror */
  minutes: number;
  /** 0 = not in a project */
  projectID: number;
};

export const EMPTY_FORM: PostForm = {
  type: "text-ab",
  category: "general",
  question: "",
  prompt: "",
  answerA: "",
  answerB: "",
  answerC: "",
  answerD: "",
  rubric: "",
  imageAURL: "",
  imageASha: "",
  imageBURL: "",
  imageBSha: "",
  reward: "1",
  minutes: 10,
  projectID: 0,
};

const encoder = new TextEncoder();
export const byteLength = (s: string) => encoder.encode(s).length;

const SHA = /^[0-9a-f]{64}$/;

/** The realm's media.check for a URL: https, 12 to 200 bytes, no space, quote, bracket, backslash or non-ASCII. */
export function imageURLProblem(url: string): string | null {
  if (url.length < 12 || url.length > LIMITS.url || !url.startsWith("https://")) {
    return `The image address must start with https:// and be at most ${LIMITS.url} characters.`;
  }
  for (let i = 0; i < url.length; i++) {
    const c = url.charCodeAt(i);
    if (c <= 0x20 || c >= 0x7f || '"<>\\`()'.includes(url[i])) {
      return "The image address has a character the realm does not allow (space, quote, bracket, backslash or non-ASCII). Use a plain address.";
    }
  }
  return null;
}

export const isSha256 = (s: string) => SHA.test(s);

/** "1.25" -> 1250000. Null for anything that is not a plain amount with at most 6 decimals. */
export function parseGnot(text: string): number | null {
  const m = /^(\d{1,9})(?:\.(\d{1,6}))?$/.exec(text.trim());
  if (!m) return null;
  return Number(m[1]) * UGNOT_PER_GNOT + Number((m[2] ?? "").padEnd(6, "0"));
}

/** What the wallet must send: the reward plus the refundable deposit. */
export const totalUgnot = (rewardUgnot: number) => rewardUgnot + DEPOSIT_UGNOT;

/** Problems keyed by field; an empty object means the realm should accept it. */
export function validatePost(form: PostForm, minReward: number = MIN_REWARD_UGNOT): Partial<Record<keyof PostForm, string>> {
  const errors: Partial<Record<keyof PostForm, string>> = {};
  const { kind, format, images } = shapeOf(form.type);

  // The realm accepts only the fixed domains as a category.
  if (!isDomain(form.category)) errors.category = "Choose one of the domains.";
  const q = byteLength(form.question);
  if (q === 0 || q > LIMITS.question) errors.question = `The question must be 1–${LIMITS.question} bytes (now ${q}).`;
  const r = byteLength(form.rubric);
  if (r === 0 || r > LIMITS.rubric) errors.rubric = `The rubric must be 1–${LIMITS.rubric} bytes (now ${r}).`;

  const promptMax = format === "chat" ? LIMITS.chatPrompt : LIMITS.prompt;
  const p = byteLength(form.prompt);
  if (p === 0 || p > promptMax) errors.prompt = `The prompt must be 1–${promptMax} bytes (now ${p}).`;
  if (format === "chat" && !form.prompt.startsWith("user:")) {
    errors.prompt = 'A chat starts with a "user:" turn, one turn per line.';
  }
  if (format === "chat" && /^(?!user:|assistant:)./m.test(form.prompt)) {
    errors.prompt = 'Every line of a chat must start with "user:" or "assistant:".';
  }

  if (images === 2) {
    // Two images: the answers are optional captions.
    for (const key of ["answerA", "answerB"] as const) {
      if (byteLength(form[key]) > LIMITS.caption) errors[key] = `A caption is at most ${LIMITS.caption} bytes.`;
    }
  } else {
    const a = byteLength(form.answerA);
    if (a === 0 || a > LIMITS.answer) errors.answerA = `Answer A must be 1–${LIMITS.answer} bytes (now ${a}).`;
    if (kind === "ab" || kind === "rank") {
      const b = byteLength(form.answerB);
      if (b === 0 || b > LIMITS.answer) errors.answerB = `Answer B must be 1–${LIMITS.answer} bytes (now ${b}).`;
    }
    if (kind === "rank") {
      const c = byteLength(form.answerC);
      if (c === 0 || c > LIMITS.answer) errors.answerC = `Answer C must be 1–${LIMITS.answer} bytes (now ${c}).`;
      if (form.type === "text-rank4") {
        errors.type = RANK4_PAUSED;
        const d = byteLength(form.answerD);
        if (d === 0 || d > LIMITS.answer) errors.answerD = `Answer D must be 1–${LIMITS.answer} bytes (now ${d}).`;
      }
    }
  }

  if (images >= 1) {
    const problem = imageURLProblem(form.imageAURL);
    if (problem) errors.imageAURL = problem;
    else if (!isSha256(form.imageASha)) errors.imageASha = "The image's sha256 is missing. Load the image to compute it.";
  }
  if (images === 2) {
    const problem = imageURLProblem(form.imageBURL);
    if (problem) errors.imageBURL = problem;
    else if (!isSha256(form.imageBSha)) errors.imageBSha = "The second image's sha256 is missing. Load the image to compute it.";
  }

  if (!isMinutes(form.minutes)) errors.minutes = "Pick how many minutes one juror needs.";
  const reward = parseGnot(form.reward);
  if (reward === null) errors.reward = "Enter the reward in GNOT, for example 1 or 2.5.";
  else if (reward < minReward) errors.reward = `The reward for this domain is at least ${minReward / UGNOT_PER_GNOT} GNOT.`;
  return errors;
}

/** The arguments of Post, in the realm's order. A field a type does not use is sent empty. */
/** hourly: the realm takes the estimated minutes and a project id (0 = none) after the images. */
export function postArgs(form: PostForm, hourly = false): string[] {
  const { kind, images } = shapeOf(form.type);
  const { format } = shapeOf(form.type);
  if (kind === "rank") {
    // PostRank(category, question, prompt, a, b, c, d, rubric, minutes, projectID); d is empty for three answers.
    return [form.category, form.question, form.prompt, form.answerA, form.answerB, form.answerC, form.type === "text-rank4" ? form.answerD : "", form.rubric, String(form.minutes), String(form.projectID)];
  }
  return [
    kind,
    format,
    form.category,
    form.question,
    form.prompt,
    form.answerA,
    kind === "ab" ? form.answerB : "",
    form.rubric,
    images >= 1 ? form.imageAURL : "",
    images >= 1 ? form.imageASha : "",
    images === 2 ? form.imageBURL : "",
    images === 2 ? form.imageBSha : "",
    ...(hourly ? [String(form.minutes), String(form.projectID)] : []),
  ];
}

/** The realm function that takes a form: rankings have their own. */
export const postFunc = (form: PostForm) => (shapeOf(form.type).kind === "rank" ? "PostRank" : "Post");
