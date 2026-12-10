/** Refuses a call prepared for one wallet account when Adena has since switched to another. */
export function assertCaller(live: string, expected?: string): void {
  if (expected && live !== expected) {
    throw new Error("Adena is on a different account than the one this vote was prepared for. Switch back to it and try again.");
  }
}
