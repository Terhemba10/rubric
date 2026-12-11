// What to tell a person when Adena says no. The type and code values are Adena's own (WalletMessageInfo in
// @adena-wallet/sdk): WALLET_LOCKED is code 2000 ("Adena is Locked."), NOT_CONNECTED 1000, NO_ACCOUNT 3002,
// UNADDED_NETWORK 4001 and so on. A reply is read by `type` first; the text is only a fallback.
export const LOCKED_TEXT = "Your Adena wallet is locked. Open Adena, unlock it, then try again.";
export const WRONG_NETWORK_TEXT = "Switch Adena to Onyx (built-in) and try again.";
export const NOT_CONNECTED_TEXT = "Adena is not connected to Rubric. Press Connect, approve it in Adena, then try again.";
export const NO_ACCOUNT_TEXT = "Adena has no account yet. Create or import one in Adena, then try again.";

export const NETWORK_TEXT = "The Gno.land test network is not answering right now. Check My record before you try again: the transaction may or may not have gone through.";
const NETWORK_RE = /failed to fetch|fetch failed|timed? ?out|timeout|network error|ECONN|ENOTFOUND|socket|unable to send request|\b(502|503|504)\b|bad gateway|service unavailable|gateway time/i;

export type AdenaFailure = { type?: string; code?: number; message?: string; data?: Record<string, unknown> };

export const isLockedText = (t: string) => t === LOCKED_TEXT;
export const isWalletStateText = (t: string) => t === LOCKED_TEXT || t === WRONG_NETWORK_TEXT || t === NOT_CONNECTED_TEXT || t === NO_ACCOUNT_TEXT;

/** The plain message for a failed Adena reply. Anything not recognised keeps Adena's own words. */
export function describeAdena(reply: AdenaFailure): string {
  if (reply.type === "WALLET_LOCKED" || reply.code === 2000 || /\blocked\b/i.test(reply.message ?? "")) return LOCKED_TEXT;
  if (reply.type === "NOT_CONNECTED") return NOT_CONNECTED_TEXT;
  if (reply.type === "NO_ACCOUNT") return NO_ACCOUNT_TEXT;
  if (reply.type === "UNADDED_NETWORK" || reply.type === "NOT_INITIALIZED_NETWORK" || reply.type === "NETWORK_ALREADY_EXISTS") return WRONG_NETWORK_TEXT;
  const detail = reply.data?.log ?? reply.data?.error;
  const base = reply.message ?? "Adena refused.";
  if (NETWORK_RE.test(`${base} ${typeof detail === "string" ? detail : ""}`)) return NETWORK_TEXT;
  return typeof detail === "string" && detail ? `${base} ${detail.slice(0, 300)}` : base;
}

/** A thrown error (not a reply) from the extension, such as a closed popup because the wallet is locked. */
export function describeThrown(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  if (/wallet.{0,10}locked|adena is locked|locked wallet/i.test(text)) return LOCKED_TEXT;
  return NETWORK_RE.test(text) && !/^(The Gno\.land|Your Adena)/.test(text) ? NETWORK_TEXT : text;
}
