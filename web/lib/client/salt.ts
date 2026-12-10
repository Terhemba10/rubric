// A sealed vote can only be opened with the same vote and salt. Both are kept
// in this browser before the commit is signed, and can be saved to a file.
import { currentRealm } from "../chain/realm";
import { VOTE_ABSTAIN } from "../config";

/**
 * status: "pending" = prepared and saved before Adena opened; "final" = the commit transaction succeeded with this
 * vote and salt. Older saved entries have no status and are treated as candidates.
 */
export type SealedVote = { realm: string; caseId: number; round: number; address: string; vote: number; salt: string; status?: "pending" | "final" };

const key = (caseId: number, round: number, address: string) => `rubric:vote:${currentRealm()}:${caseId}:${round}:${address}`;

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
    ((s.vote >= 1 && s.vote <= 24) || s.vote === VOTE_ABSTAIN) &&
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
    // One entry per (vote, salt). Nothing is ever dropped: a seat's history stays so no sealed vote is lost.
    const others = loadVotes(vote.caseId, vote.round, vote.address).filter((v) => !(v.salt === vote.salt && v.vote === vote.vote));
    localStorage.setItem(key(vote.caseId, vote.round, vote.address), JSON.stringify([vote, ...others].slice(0, 50)));
    return true;
  } catch {
    return false;
  }
}

/** "rubrictest-v4" from "gno.land/r/nym-rubric001/rubrictest/v4". */
export const realmShortName = (path: string) => path.split("/").slice(-2).join("-");

export const saltFileName = (v: Pick<SealedVote, "realm" | "caseId" | "round" | "address">) =>
  `rubric-salt-${realmShortName(v.realm)}-case-${v.caseId}-round-${v.round}-${v.address.slice(0, 8)}-${v.address.slice(-4)}.json`;

/**
 * The vote to seal. The salt is made once per realm, case, round and wallet and then reused for every attempt, so a
 * second press, a reload or a cancelled Adena window never replaces a salt a transaction may already have used.
 * The attempt is saved as "pending" straight away.
 */
export function prepareSeal(caseId: number, round: number, address: string, vote: number): { entry: SealedVote; kept: boolean } {
  const existing = loadVotes(caseId, round, address);
  const salt = existing[0]?.salt ?? newSalt();
  const entry: SealedVote = existing.find((v) => v.salt === salt && v.vote === vote) ?? { realm: currentRealm(), caseId, round, address, vote, salt, status: "pending" };
  return { entry, kept: saveVote(entry) };
}

/** The commit transaction succeeded: this (vote, salt) is the sealed one. */
export function markFinal(entry: SealedVote): SealedVote {
  const final: SealedVote = { ...entry, status: "final" };
  saveVote(final);
  return final;
}

/** What to try at reveal: the finalized one first, then every other saved attempt, each once. */
export function revealCandidates(votes: readonly SealedVote[]): SealedVote[] {
  const seen = new Set<string>();
  return [...votes.filter((v) => v.status === "final"), ...votes.filter((v) => v.status !== "final")].filter((v) => {
    const k = `${v.vote}:${v.salt}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

export function downloadVote(vote: SealedVote): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(vote, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = saltFileName(vote);
  a.click();
  URL.revokeObjectURL(url);
}

/** Reads a downloaded backup, checking it belongs to this seat. */
export function parseBackup(text: string, caseId: number, round: number, address: string): SealedVote {
  const v: unknown = JSON.parse(text);
  if (!isSealed(v)) throw new Error("That file is not a Rubric salt backup.");
  if (v.realm !== currentRealm() || v.caseId !== caseId || v.round !== round || v.address !== address) {
    throw new Error("That backup is for a different case, round or account.");
  }
  return v;
}
