import { beforeEach, describe, expect, it } from "vitest";
import { describeAdena, describeThrown, isWalletStateText, LOCKED_TEXT, NETWORK_TEXT, NO_ACCOUNT_TEXT, NOT_CONNECTED_TEXT, WRONG_NETWORK_TEXT } from "@/lib/wallet-errors";
import { loadVotes, prepareSeal } from "@/lib/client/salt";

describe("what Adena's failures say", () => {
  it("a locked wallet, by Adena's own type and code", () => {
    expect(describeAdena({ type: "WALLET_LOCKED", code: 2000, message: "Adena is Locked." })).toBe(LOCKED_TEXT);
    expect(describeAdena({ code: 2000, message: "x" })).toBe(LOCKED_TEXT);
    expect(LOCKED_TEXT).toBe("Your Adena wallet is locked. Open Adena, unlock it, then try again.");
  });
  it("wrong or missing network, no connection, no account", () => {
    expect(describeAdena({ type: "UNADDED_NETWORK", code: 4001, message: "The network has not been added on Adena." })).toBe(WRONG_NETWORK_TEXT);
    expect(WRONG_NETWORK_TEXT).toBe("Switch Adena to Onyx (built-in) and try again.");
    expect(describeAdena({ type: "NOT_CONNECTED", code: 1000, message: "A connection has not been established." })).toBe(NOT_CONNECTED_TEXT);
    expect(describeAdena({ type: "NO_ACCOUNT", code: 3002, message: "No account found on Adena." })).toBe(NO_ACCOUNT_TEXT);
  });
  it("a send that fails because no node answers says so", () => {
    expect(describeAdena({ type: "TRANSACTION_FAILED", code: 4001, message: "Adena could not execute the transaction.", data: { error: "Failed to fetch" } })).toBe(NETWORK_TEXT);
    expect(describeThrown(new Error("request timed out"))).toBe(NETWORK_TEXT);
  });
  it("other failures keep Adena's own words, with the log", () => {
    expect(describeAdena({ type: "TRANSACTION_FAILED", message: "Adena could not execute the transaction.", data: { log: "out of gas" } })).toBe("Adena could not execute the transaction. out of gas");
    expect(describeThrown(new Error("User rejected"))).toBe("User rejected");
  });
  it("only wallet-state messages get a Retry button", () => {
    for (const t of [LOCKED_TEXT, WRONG_NETWORK_TEXT, NOT_CONNECTED_TEXT, NO_ACCOUNT_TEXT]) expect(isWalletStateText(t)).toBe(true);
    expect(isWalletStateText("Adena could not execute the transaction.")).toBe(false);
  });
});

describe("a failed seal keeps its salt for the retry", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
      configurable: true,
    });
  });
  it("the second attempt after a locked wallet reuses the first salt", () => {
    const a = prepareSeal(7, 0, "g1abc", 1);
    // Adena was locked: the commit never went out. The same press again:
    const b = prepareSeal(7, 0, "g1abc", 1);
    expect(b.entry.salt).toBe(a.entry.salt);
    expect(loadVotes(7, 0, "g1abc")).toHaveLength(1);
    // Changing the pick before retrying keeps the salt too: one salt per seat.
    expect(prepareSeal(7, 0, "g1abc", 2).entry.salt).toBe(a.entry.salt);
  });
});
