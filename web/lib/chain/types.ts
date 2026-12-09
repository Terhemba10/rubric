import { IS_V2 } from "../config";
import { bool, int, list, str, struct, type Infer } from "./decode";

export const PHASES = ["open", "commit", "reveal", "appeal", "final", "cancelled"] as const;
export const RESULTS = ["pending", "coherent", "incoherent", "missed", "neutral", "abstained"] as const;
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
const taskInfoV2 = struct({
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
});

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

export const stats = struct({
  seats: int,
  coherent: int,
  incoherent: int,
  missed: int,
  neutral: int,
  abstained: int,
  won: int,
  lost: int,
});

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

export const categoryStats = struct({
  category: str,
  seats: int,
  coherent: int,
  incoherent: int,
  missed: int,
  neutral: int,
  abstained: int,
  won: int,
  lost: int,
});

export const raterInfo = struct({
  address: str,
  name: str,
  ai: bool,
  model: str,
  juror: jurorInfo,
  agreement: int,
  categories: list(categoryStats),
});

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
