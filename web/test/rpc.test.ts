import { describe, expect, it } from "vitest";
import { ChainUnavailable, parseUrls, RpcPool, type NodeStatus } from "@/lib/chain/rpc";

const T0 = 1_000_000_000_000;
type Script = Record<string, (NodeStatus | Error)[]>;

/** A pool over fake endpoints. `script` gives each endpoint's successive status answers (the last repeats). */
function make(script: Script, calls: (url: string) => Promise<string> = async (u) => `answer from ${u}`) {
  let clock = T0;
  const counts: Record<string, number> = {};
  const pool = new RpcPool<{ url: string }>({
    urls: Object.keys(script),
    chainId: "onyx-1",
    now: () => clock,
    pause: async (ms) => void (clock += ms),
    status: async (url) => {
      const list = script[url];
      const i = Math.min(counts[url] ?? 0, list.length - 1);
      counts[url] = (counts[url] ?? 0) + 1;
      const v = list[i];
      if (v instanceof Error) throw v;
      return { ...v, blockTime: clock - 2_000 };
    },
    provider: (url) => ({ url }),
  });
  const read = () => pool.run((p) => calls(p.url));
  return { pool, read, advance: (ms: number) => void (clock += ms) };
}
const ok = (height: number): NodeStatus => ({ network: "onyx-1", catchingUp: false, height, blockTime: 0 });

describe("rpc pool", () => {
  it("reads from a healthy node", async () => {
    const { read, pool } = make({ a: [ok(100)] });
    expect(await read()).toBe("answer from a");
    expect(pool.down).toBe(false);
  });

  it("moves to the next endpoint after a 502 on status", async () => {
    const { read } = make({ a: [new Error("HTTP 502")], b: [ok(100)] });
    expect(await read()).toBe("answer from b");
  });

  it("skips a node that is catching up and one on the wrong chain", async () => {
    const { read } = make({ a: [{ ...ok(100), catchingUp: true }], b: [{ ...ok(100), network: "other-1" }], c: [ok(100)] });
    expect(await read()).toBe("answer from c");
  });

  it("does not trust a node whose latest block is old", async () => {
    const clock = T0;
    const pool = new RpcPool<{ url: string }>({
      urls: ["a", "b"],
      chainId: "onyx-1",
      now: () => clock,
      pause: async () => undefined,
      status: async (u) => ({ network: "onyx-1", catchingUp: false, height: 100, blockTime: u === "a" ? clock - 5 * 60_000 : clock - 1_000 }),
      provider: (url) => ({ url }),
    });
    expect(await pool.run(async (p) => p.url)).toBe("b");
  });

  it("retries a stale (lagging) answer and takes the next one", async () => {
    // The first status says 100; the load balancer then alternates to a node at 40, then back.
    const { pool, read } = make({ a: [ok(100), ok(40), ok(40), ok(101)] });
    await pool.pick(); // seen: 100
    expect(await read()).toBe("answer from a");
  });

  it("never goes backwards: a lower height than seen a minute ago is refused", async () => {
    const { pool, advance } = make({ a: [ok(1000), ok(500)] });
    await pool.pick();
    advance(60_000);
    expect((await pool.pick()).behind).toBe(true);
  });

  it("forgets old heights after the window", async () => {
    const { pool, advance } = make({ a: [ok(1000), ok(500)] });
    await pool.pick();
    advance(10 * 60_000);
    expect((await pool.pick()).behind).toBe(false);
  });

  it("fails with ChainUnavailable during an outage and reports down, then recovers", async () => {
    const down = new Error("HTTP 502");
    const { pool, read } = make({ a: [down, down, down, down, ok(200)] });
    await expect(read()).rejects.toBeInstanceOf(ChainUnavailable);
    expect(pool.down).toBe(true);
    expect(await read()).toBe("answer from a");
    expect(pool.down).toBe(false);
  });

  it("retries a timed-out read and a lagging node's InvalidPkgPathError", async () => {
    let n = 0;
    const { read } = make({ a: [ok(100)] }, async () => {
      n++;
      if (n === 1) throw new Error("unable to send request: context deadline exceeded");
      if (n === 2) throw new Error("vm.InvalidPkgPathError: package not found");
      return "fresh";
    });
    expect(await read()).toBe("fresh");
    expect(n).toBe(3);
  });

  it("passes a real realm error straight through without retrying", async () => {
    let n = 0;
    const { read } = make({ a: [ok(100)] }, async () => {
      n++;
      throw new Error("Task(9): no such task");
    });
    await expect(read()).rejects.toThrow("no such task");
    expect(n).toBe(1);
  });

  it("never repeats a transaction send", async () => {
    let n = 0;
    const { pool } = make({ a: [ok(100)] });
    await expect(pool.run(async () => { n++; throw new Error("request timed out"); }, false)).rejects.toBeInstanceOf(ChainUnavailable);
    expect(n).toBe(1);
  });

  it("requireFresh refuses a stale node, so a job skips instead of acting", async () => {
    const { pool } = make({ a: [ok(1000), ok(1000), ok(400), ok(400)] });
    await pool.requireFresh();
    await expect(pool.requireFresh()).rejects.toBeInstanceOf(ChainUnavailable);
  });

  it("uses the second endpoint when the first times out, and refuses a wrong chain id on either", async () => {
    const { read } = make({ a: [new Error("request timed out")], b: [ok(100)] });
    expect(await read()).toBe("answer from b");
    const wrong = make({ a: [{ ...ok(100), network: "gnoland-1" }], b: [{ ...ok(100), network: "test12" }] });
    await expect(wrong.read()).rejects.toBeInstanceOf(ChainUnavailable);
  });

  it("the default list has both Onyx endpoints, and the env can replace it", async () => {
    const cfg = await import("@/lib/config");
    expect(parseUrls(cfg.DEFAULT_RPC_URLS, cfg.RPC_URL)).toEqual(["https://onyx.rpc.onbloc.xyz", "https://rpc.onyx.testnets.gno.land:443"]);
    expect(parseUrls("https://x.example", cfg.RPC_URL)).toEqual(["https://x.example"]);
  });

  it("a lagging first endpoint does not hold reads up: the second, current one is used", async () => {
    const { read } = make({ a: [ok(100), ok(50)], b: [ok(100)] });
    expect(await read()).toBe("answer from a");
    expect(await read()).toBe("answer from b");
  });

  it("accepts a configured list and ignores bad entries", () => {
    expect(parseUrls("https://a.example/, ftp://x, https://b.example", "https://d")).toEqual(["https://a.example", "https://b.example"]);
    expect(parseUrls(undefined, "https://d")).toEqual(["https://d"]);
  });
});

describe("the status call", () => {
  it("sends heightGte as a quoted string, as the Onyx node now requires", async () => {
    const { statusRequest, fetchStatus } = await import("../lib/chain/rpc");
    const body = JSON.parse(statusRequest());
    expect(body.method).toBe("status");
    expect(body.params).toEqual({ heightGte: "0" });
    // A node that rejects anything without heightGte, like Onyx did on 10 Dec 2026.
    const real = globalThis.fetch;
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      const sent = JSON.parse(String(init?.body));
      const ok = sent.params && typeof sent.params.heightGte === "string";
      const result = { node_info: { network: "onyx-1" }, sync_info: { catching_up: false, latest_block_height: "5", latest_block_time: "2026-12-10T21:40:23Z" } };
      return new Response(JSON.stringify(ok ? { result } : { error: { message: "Invalid params" } }), { status: 200 });
    }) as typeof fetch;
    try {
      expect((await fetchStatus("https://rpc.test")).height).toBe(5);
    } finally {
      globalThis.fetch = real;
    }
  });
});

describe("sharing the health check between reads", () => {
  it("checks once before a burst of reads when reuse is on, and always before a send", async () => {
    let statusCalls = 0;
    const pool = new RpcPool<string>({
      urls: ["https://a"], chainId: "onyx-1", reuseMs: 1500, now: () => 1_000_000,
      status: async () => (statusCalls++, { network: "onyx-1", catchingUp: false, height: 10, blockTime: 1_000_000 }),
      provider: async (url) => url,
    });
    await Promise.all([pool.run(async () => 1), pool.run(async () => 2), pool.run(async () => 3)]);
    // three reads started together: one shared check before, and a fresh check after each
    expect(statusCalls).toBe(4);
    const before = statusCalls;
    await pool.run(async () => 4);
    expect(statusCalls - before).toBe(1); // reused pre-check, fresh post-check
    const sends = statusCalls;
    await pool.run(async () => 5, false);
    expect(statusCalls - sends).toBeGreaterThanOrEqual(1);
  });
});
