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

export const taskInfo = struct({
  id: int,
  kind: str,
  category: str,
  question: str,
  prompt: str,
  answerA: str,
  answerB: str,
  rubric: str,
  case: caseInfo,
});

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
export type TaskInfo = Infer<typeof taskInfo>;
export type SeatInfo = Infer<typeof seatInfo>;
export type RoundInfo = Infer<typeof roundInfo>;
export type Stats = Infer<typeof stats>;
export type JurorInfo = Infer<typeof jurorInfo>;
export type CategoryStats = Infer<typeof categoryStats>;
export type RaterInfo = Infer<typeof raterInfo>;
export type JuryConfig = Infer<typeof juryConfig>;
