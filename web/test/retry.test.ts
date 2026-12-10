import { describe, expect, it } from "vitest";
import { withRetry } from "../lib/client/useQuery";

describe("withRetry", () => {
  it("returns after one dropped request", async () => {
    let n = 0;
    const v = await withRetry(async () => {
      if (++n === 1) throw new Error("Failed to fetch");
      return "ok";
    }, [1, 1]);
    expect(v).toBe("ok");
    expect(n).toBe(2);
  });
  it("gives up after the last pause", async () => {
    let n = 0;
    await expect(withRetry(async () => { n++; throw new Error("down"); }, [1, 1])).rejects.toThrow("down");
    expect(n).toBe(3);
  });
});
