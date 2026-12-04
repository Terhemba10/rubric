// A sealed vote can only be opened with the same vote and salt. Both are kept
// in this browser before the commit is signed, and can be saved to a file.
import { REALM_PATH, VOTE_ABSTAIN } from "../config";

export type SealedVote = { realm: string; caseId: number; round: number; address: string; vote: number; salt: string };

const key = (caseId: number, round: number, address: string) => `rubric:vote:${REALM_PATH}:${caseId}:${round}:${address}`;

export function newSalt(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256hex(text: string): Promise<string> {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}

/** Matches the realm's CommitHash: sha256("vote:salt:address"). */
export const commitHash = (vote: number, salt: string, address: string) => sha256hex(`${vote}:${salt}:${address}`);

function isSealed(v: unknown): v is SealedVote {
  const s = v as SealedVote;
  return (
    typeof s?.realm === "string" &&
    Number.isInteger(s.caseId) &&
    Number.isInteger(s.round) &&
    typeof s.address === "string" &&
    Number.isInteger(s.vote) &&
    ((s.vote >= 1 && s.vote <= 16) || s.vote === VOTE_ABSTAIN) &&
    typeof s.salt === "string" &&
    s.salt.length >= 16 &&
    s.salt.length <= 128
  );
}

/** Every vote this browser has tried to seal for the seat, newest first. */
export function loadVotes(caseId: number, round: number, address: string): SealedVote[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key(caseId, round, address)) ?? "[]");
    return Array.isArray(stored) ? stored.filter(isSealed) : [];
  } catch {
    return [];
  }
}

/** Returns false if the browser would not keep it (private mode, storage off). */
export function saveVote(vote: SealedVote): boolean {
  try {
    const others = loadVotes(vote.caseId, vote.round, vote.address).filter((v) => v.salt !== vote.salt);
    localStorage.setItem(key(vote.caseId, vote.round, vote.address), JSON.stringify([vote, ...others].slice(0, 5)));
    return true;
  } catch {
    return false;
  }
}

export function downloadVote(vote: SealedVote): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(vote, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `rubric-salt-case-${vote.caseId}-round-${vote.round}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Reads a downloaded backup, checking it belongs to this seat. */
export function parseBackup(text: string, caseId: number, round: number, address: string): SealedVote {
  const v: unknown = JSON.parse(text);
  if (!isSealed(v)) throw new Error("That file is not a Rubric salt backup.");
  if (v.realm !== REALM_PATH || v.caseId !== caseId || v.round !== round || v.address !== address) {
    throw new Error("That backup is for a different case, round or account.");
  }
  return v;
}
