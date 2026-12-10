import { IS_V2 } from "../config";
import { bool, either, int, list, str, struct, type Infer, type Schema } from "./decode";

export const PHASES = ["open", "commit", "reveal", "appeal", "final", "cancelled"] as const;
export const RESULTS = ["pending", "coherent", "incoherent", "missed", "neutral", "abstained", "near"] as const;
export type Phase = (typeof PHASES)[number];
export type Result = (typeof RESULTS)[number];

const phase = (v: unknown): Phase => PHASES[int(v)];
const result = (v: unknown): Result => RESULTS[int(v)];

export const caseInfo = struct({
  id: int,
  options: int,
  phase,
  needsAdvance: bool,
  canDraw: bool,
  ruling: int,
  rounds: int,
  reward: int,
  fees: int,
  createdAt: int,
  drawFrom: int,
  drawDeadline: int,
});

const taskFields = {
  id: int,
  kind: str,
  category: str,
  question: str,
  prompt: str,
  answerA: str,
  answerB: str,
  rubric: str,
  case: caseInfo,
};

/** What the v1 realm returns for a task. */
const taskInfoV1 = struct(taskFields);

/** The v2 realm adds the format, the images, who posted and approved it, and the AI judge's note. */
const taskV2Fields = {
  ...taskFields,
  format: str,
  imageAURL: str,
  imageASha: str,
  imageBURL: str,
  imageBSha: str,
  requester: str,
  approver: str,
  reasoning: str,
  reasonBy: str,
};
const taskInfoV2Old = struct(taskV2Fields);
const taskInfoV2Domains = struct({ ...taskV2Fields, panel: int, expertsOnly: bool, expertsNeeded: int });
const taskInfoV2Hourly = struct({ ...taskV2Fields, panel: int, expertsOnly: bool, expertsNeeded: int, minutes: int });
/**
 * The domain-track realm adds the panel size and the experts-only switch, the hourly-rate realm the estimated minutes.
 * An older copy reads as unknown (0, false, 0, 0).
 */
const NO_PROJECT = { answerC: "", answerD: "", projectID: 0, projectTitle: "", guidelines: "" };
/** The ranking, projects and guidelines realm: answers C and D sit after answer B, the project fields before the minutes. */
const taskInfoV2Latest = struct({
  id: int,
  kind: str,
  category: str,
  question: str,
  prompt: str,
  answerA: str,
  answerB: str,
  answerC: str,
  answerD: str,
  rubric: str,
  case: caseInfo,
  format: str,
  imageAURL: str,
  imageASha: str,
  imageBURL: str,
  imageBSha: str,
  requester: str,
  approver: str,
  reasoning: str,
  reasonBy: str,
  panel: int,
  expertsOnly: bool,
  expertsNeeded: int,
  projectID: int,
  projectTitle: str,
  guidelines: str,
  minutes: int,
});
const taskInfoV2: Schema<TaskInfo> = either<TaskInfo>(
  (v) => rankKind(taskInfoV2Latest(v)),
  (v) => ({ ...NO_PROJECT, ...taskInfoV2Hourly(v) }),
  (v) => ({ ...NO_PROJECT, ...taskInfoV2Domains(v), minutes: 0 }),
  (v) => ({ ...NO_PROJECT, ...taskInfoV2Old(v), panel: 0, expertsOnly: false, expertsNeeded: 0, minutes: 0 }),
);

/** A ranking is "rank3" or "rank4" here, so one string says how many answers there are. */
function rankKind<T extends { kind: string; answerD: string }>(t: T): T {
  return t.kind === "rank" ? { ...t, kind: t.answerD ? "rank4" : "rank3" } : t;
}

export type TaskInfo = Infer<typeof taskInfoV1> & {
  /** "text", "chat" or "image"; v1 tasks are all text */
  format: string;
  imageAURL: string;
  imageASha: string;
  imageBURL: string;
  imageBSha: string;
  /** "" when the owner posted it */
  requester: string;
  approver: string;
  reasoning: string;
  reasonBy: string;
  /** jurors in the first panel; 0 when the realm does not say */
  panel: number;
  /** only holders of the domain's expert badge are drawn */
  expertsOnly: boolean;
  /** experts still missing before the jury can be drawn */
  expertsNeeded: number;
  /** the requester's estimate of minutes per juror; 0 when not given */
  minutes: number;
  /** answers C and D, for a ranking only */
  answerC: string;
  answerD: string;
  /** 0 = not in a project */
  projectID: number;
  projectTitle: string;
  /** the project's guidelines, shown above the rubric */
  guidelines: string;
};

const NO_EXTRAS = {
  format: "text",
  imageAURL: "",
  imageASha: "",
  imageBURL: "",
  imageBSha: "",
  requester: "",
  approver: "",
  reasoning: "",
  reasonBy: "",
  panel: 0,
  expertsOnly: false,
  expertsNeeded: 0,
  minutes: 0,
  ...NO_PROJECT,
};

export const taskInfoFor = (v2: boolean): ((v: unknown) => TaskInfo) =>
  v2 ? taskInfoV2 : (v) => ({ ...NO_EXTRAS, ...taskInfoV1(v) });
export const taskInfo = taskInfoFor(IS_V2);

export const REQUEST_STATUSES = ["pending", "approved", "rejected", "cancelled", "reclaimed"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export type RequestInfo = {
  id: number;
  status: string;
  hidden: boolean;
  reports: number;
  reward: number;
  deposit: number;
  postedAt: number;
  decidedAt: number;
  /** who approved or rejected it */
  decidedBy: string;
  spam: boolean;
  caseID: number;
  /** its Case is empty until approved */
  task: TaskInfo;
};

export const requestInfo = struct({
  id: int,
  status: str,
  hidden: bool,
  reports: int,
  reward: int,
  deposit: int,
  postedAt: int,
  decidedAt: int,
  decidedBy: str,
  spam: bool,
  caseID: int,
  task: taskInfoV2,
}) satisfies (v: unknown) => RequestInfo;

export const drawerInfo = struct({ address: str, anchor: str });
export type DrawerInfo = Infer<typeof drawerInfo>;

export const seatInfo = struct({
  juror: str,
  committed: bool,
  revealed: bool,
  vote: int,
  result,
  delta: int,
});

export const roundInfo = struct({
  index: int,
  drawnAt: int,
  commitEnd: int,
  revealEnd: int,
  appealEnd: int,
  tallied: bool,
  winner: int,
  tally: list(int),
  abstained: int,
  appellant: str,
  fee: int,
  seats: list(seatInfo),
});

const statsFields = { seats: int, coherent: int, incoherent: int, missed: int, neutral: int, abstained: int };
const statsOld = struct({ ...statsFields, won: int, lost: int });
const statsNew = struct({ ...statsFields, near: int, won: int, lost: int });
type StatsShape = Infer<typeof statsOld> & { near: number };
/** The domain-track realm counts "near" seats (a score one point from the ruling) between abstained and won. */
export const stats: Schema<StatsShape> = either<StatsShape>(statsNew, (v) => ({ ...statsOld(v), near: 0 }));

export const jurorInfo = struct({
  address: str,
  stake: int,
  locked: int,
  free: int,
  drawWeight: int,
  pending: int,
  pendingAt: int,
  withdrawing: int,
  withdrawAt: int,
  activeCases: list(int),
  stats,
});

const catFields = { category: str, ...statsFields };
const categoryOld = struct({ ...catFields, won: int, lost: int });
const categoryNew = struct({ ...catFields, near: int, won: int, lost: int });
type CategoryShape = Infer<typeof categoryOld> & { near: number };
export const categoryStats: Schema<CategoryShape> = either<CategoryShape>(categoryNew, (v) => ({ ...categoryOld(v), near: 0 }));

const domainOld = struct({ name: str, panel: int, minReward: int, expertOnly: bool });
const domainHourly = struct({ name: str, panel: int, minReward: int, minRate: int, expertOnly: bool });
export type DomainInfo = Infer<typeof domainOld> & {
  /** minimum pay per juror-hour in ugnot; undefined for a realm without hourly rates (its Post has no minutes argument) */
  minRate?: number;
};
export const domainInfo: Schema<DomainInfo> = either<DomainInfo>(domainHourly, (v) => domainOld(v));
const badgeOld = struct({ domain: str, source: str });
const badgeLatest = struct({ domain: str, source: str, level: str });
export type BadgeInfo = Infer<typeof badgeOld> & {
  /** "provisional" until the record confirms it, then "expert"; "" for a realm without levels */
  level: string;
};
export const badgeInfo: Schema<BadgeInfo> = either<BadgeInfo>(badgeLatest, (v) => ({ ...badgeOld(v), level: "" }));

const raterFields = {
  address: str,
  name: str,
  ai: bool,
  model: str,
  juror: jurorInfo,
  agreement: int,
  categories: list(categoryStats),
};
const raterOld = struct(raterFields);
const raterLatest = struct({ ...raterFields, areas: list(str), level: str });
type RaterShape = Infer<typeof raterOld> & {
  /** domains the rater opted into; empty means every domain */
  areas: string[];
  /** "rater", "expert", "appeal-juror" or "suspended"; "" for a realm without levels */
  level: string;
};
export const raterInfo: Schema<RaterShape> = either<RaterShape>(raterLatest, (v) => ({ ...raterOld(v), areas: [], level: "" }));

export const juryConfig = struct({
  initialJurors: int,
  maxRounds: int,
  commitBlocks: int,
  revealBlocks: int,
  appealBlocks: int,
  drawBlocks: int,
  minStake: int,
  lockAmount: int,
  penaltyBps: int,
  appealFeePerJuror: int,
  maxOptions: int,
  maxJurors: int,
  activationBlocks: int,
  allowAbstain: bool,
});

export type CaseInfo = Infer<typeof caseInfo>;
export type SeatInfo = Infer<typeof seatInfo>;
export type RoundInfo = Infer<typeof roundInfo>;
export type Stats = Infer<typeof stats>;
export type JurorInfo = Infer<typeof jurorInfo>;
export type CategoryStats = Infer<typeof categoryStats>;
export type RaterInfo = Infer<typeof raterInfo>;
export type JuryConfig = Infer<typeof juryConfig>;

export const projectInfo = struct({ id: int, owner: str, title: str, guidelines: str, at: int });
export type ProjectInfo = Infer<typeof projectInfo>;
export const quizQuestion = struct({ id: int, text: str, options: str });
export type QuizQuestion = Infer<typeof quizQuestion>;
export const quizStatus = struct({ fails: int, nextAttempt: int, locked: bool, passed: bool });
export type QuizStatus = Infer<typeof quizStatus>;
export const suspensionInfo = struct({ rater: str, reason: str, cases: str, at: int, status: str, appealed: bool, reviewCase: int });
export type SuspensionInfo = Infer<typeof suspensionInfo>;
export const shadowRow = struct({ domain: str, committed: int, revealed: int, agreed: int });
export type ShadowRow = Infer<typeof shadowRow>;
