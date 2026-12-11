// A guarded way to reach the chain. The public Onyx RPC sits behind a load balancer that sometimes answers 502, times
// out, or answers from a node that is re-syncing and far behind (old state). Every call goes through a health check:
// wrong chain, catching up, an old latest block, or a height below what was already seen a moment ago all mean "do not
// trust this answer", and the call is retried or moved to the next endpoint. If nothing healthy can be reached the call
// fails with ChainUnavailable, so callers skip a run or show a banner instead of acting on stale state.

export type NodeStatus = { network: string; catchingUp: boolean; height: number; blockTime: number };

export class ChainUnavailable extends Error {
  constructor(public reason: string) {
    super(`The Gno.land testnet server is down or re-syncing (${reason}). Your votes are safe on chain. Try again in a few minutes.`);
    this.name = "ChainUnavailable";
  }
}

export const isChainUnavailable = (e: unknown): e is ChainUnavailable => e instanceof ChainUnavailable;

export type PoolOptions<P> = {
  urls: string[];
  chainId: string;
  status: (url: string) => Promise<NodeStatus>;
  provider: (url: string) => P | Promise<P>;
  now?: () => number;
  /** an older latest block than this means the node is not keeping up */
  maxBlockAgeMs?: number;
  /** how far below the highest height seen recently a node may be */
  tolerance?: number;
  /** how long a seen height counts */
  windowMs?: number;
  attempts?: number;
  pause?: (ms: number) => Promise<void>;
  callTimeoutMs?: number;
  /**
   * A healthy status check made this recently is reused for the check before a read (the check after it is always
   * fresh). Reads that run together then share one check instead of making three round trips each. 0 turns it off.
   */
  reuseMs?: number;
};

/** Why a status cannot be trusted, or null. `floor` is the lowest acceptable height. */
export function unhealthy(s: NodeStatus, chainId: string, now: number, maxBlockAgeMs: number, floor: number): string | null {
  if (s.network !== chainId) return `wrong network ${s.network}`;
  if (s.catchingUp) return "node is catching up";
  if (now - s.blockTime > maxBlockAgeMs) return "latest block is old";
  if (s.height < floor) return `node is behind (height ${s.height}, seen ${floor})`;
  return null;
}

const RETRYABLE = /\b(502|503|504)\b|timeout|timed out|deadline|fetch failed|failed to fetch|network|ECONN|ENOTFOUND|unable to send request|InvalidPkgPath|aborted|socket/i;
export const isTransient = (err: unknown) => RETRYABLE.test(err instanceof Error ? `${err.name} ${err.message}` : String(err));

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("request timed out")), ms); })]).finally(() => clearTimeout(timer));
}

export class RpcPool<P> {
  private seen: { height: number; at: number }[] = [];
  private badUntil = new Map<string, number>();
  private listeners = new Set<(down: boolean) => void>();
  private pending: Promise<{ url: string; status: NodeStatus; behind: boolean }> | null = null;
  private recent: { at: number; picked: { url: string; status: NodeStatus; behind: boolean } } | null = null;
  down = false;
  private o: Required<PoolOptions<P>>;

  constructor(options: PoolOptions<P>) {
    this.o = {
      now: () => Date.now(),
      maxBlockAgeMs: 120_000,
      tolerance: 3,
      windowMs: 5 * 60_000,
      attempts: 4,
      pause: (ms) => new Promise((r) => setTimeout(r, ms)),
      callTimeoutMs: 15_000,
      reuseMs: 0,
      ...options,
    };
  }

  /** The highest height seen in the recent window, never lower than before. */
  top(): number {
    const cutoff = this.o.now() - this.o.windowMs;
    this.seen = this.seen.filter((s) => s.at >= cutoff);
    return this.seen.reduce((m, s) => Math.max(m, s.height), 0);
  }

  subscribe(fn: (down: boolean) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private setDown(down: boolean) {
    if (this.down === down) return;
    this.down = down;
    this.listeners.forEach((l) => l(down));
  }

  /** The first endpoint whose status can be trusted. Throws ChainUnavailable if none can. */
  async pick(): Promise<{ url: string; status: NodeStatus; behind: boolean }> {
    const now = this.o.now();
    const urls = [...this.o.urls].sort((a, b) => Number((this.badUntil.get(a) ?? 0) > now) - Number((this.badUntil.get(b) ?? 0) > now));
    let reason = "no endpoint";
    // A lagging endpoint is kept as a last resort while the others are tried: one slow node must not hold everything up.
    let lagging: { url: string; status: NodeStatus; behind: boolean } | null = null;
    for (const url of urls) {
      try {
        const status = await withTimeout(this.o.status(url), 6_000);
        const floor = this.top() - this.o.tolerance;
        const bad = unhealthy(status, this.o.chainId, this.o.now(), this.o.maxBlockAgeMs, 0);
        if (bad) {
          reason = bad;
          this.badUntil.set(url, this.o.now() + 15_000);
          continue;
        }
        if (status.height < floor) {
          // Probably the load balancer handed us a lagging node: the next request may land on a good one.
          reason = `node is behind (height ${status.height}, seen ${this.top()})`;
          if (!lagging || status.height > lagging.status.height) lagging = { url, status, behind: true };
          this.badUntil.set(url, this.o.now() + 5_000);
          continue;
        }
        this.seen.push({ height: status.height, at: this.o.now() });
        return { url, status, behind: false };
      } catch (err) {
        reason = err instanceof Error ? err.message : String(err);
        this.badUntil.set(url, this.o.now() + 15_000);
      }
    }
    if (lagging) return lagging;
    throw new ChainUnavailable(reason);
  }

  /** The check before a read: a recent healthy one may be reused; a send always checks afresh. */
  private async preCheck(reads: boolean) {
    const now = this.o.now();
    if (reads && this.o.reuseMs > 0 && this.recent && now - this.recent.at < this.o.reuseMs) return this.recent.picked;
    if (!reads || this.o.reuseMs <= 0) return this.pick();
    // Reads that start together wait for the same check.
    this.pending ??= this.pick()
      .then((picked) => {
        this.recent = picked.behind ? null : { at: this.o.now(), picked };
        return picked;
      })
      .finally(() => {
        this.pending = null;
      });
    return this.pending;
  }

  /**
   * Runs `fn` on a healthy endpoint. `retry` false is for sending a transaction: it is never repeated, only checked
   * before it goes out.
   */
  async run<T>(fn: (p: P) => Promise<T>, retry = true): Promise<T> {
    let reason = "no answer";
    for (let attempt = 1; attempt <= (retry ? this.o.attempts : 1); attempt++) {
      try {
        const picked = await this.preCheck(retry);
        if (picked.behind) {
          reason = "node is behind";
          if (!retry) throw new ChainUnavailable(reason);
          await this.o.pause(300 * attempt);
          continue;
        }
        const result = await withTimeout(fn(await this.o.provider(picked.url)), this.o.callTimeoutMs);
        // The balancer may switch nodes between requests: check again that the answer did not come from a lagging one.
        // A check made a moment ago (shared by reads that started together) counts: one more round trip per read doubled page loads.
        const now = this.o.now();
        const after = this.o.reuseMs > 0 && this.recent && now - this.recent.at < this.o.reuseMs ? this.recent.picked : await this.pick().catch(() => null);
        if (after?.behind && retry) {
          reason = "node is behind";
          await this.o.pause(300 * attempt);
          continue;
        }
        this.setDown(false);
        return result;
      } catch (err) {
        if (isChainUnavailable(err)) {
          reason = err.reason;
          if (!retry || attempt >= this.o.attempts) break;
          await this.o.pause(400 * attempt);
          continue;
        }
        if (!isTransient(err)) throw err;
        reason = err instanceof Error ? err.message : String(err);
        if (!retry) break;
        await this.o.pause(300 * attempt);
      }
    }
    this.setDown(true);
    throw new ChainUnavailable(reason);
  }

  /**
   * For anything that acts: two checks in a row, each at the highest height seen. Throws ChainUnavailable otherwise,
   * so a job skips its run instead of acting on a stale read.
   */
  async requireFresh(checks = 2): Promise<void> {
    for (let i = 0; i < checks; i++) {
      const p = await this.pick();
      if (p.behind || p.status.height < this.top() - 1) throw new ChainUnavailable(`node is behind (height ${p.status.height}, seen ${this.top()})`);
    }
    this.setDown(false);
  }
}

/** Splits a comma-separated list of endpoints; only https (or http on localhost) is accepted. */
export function parseUrls(list: string | undefined, fallback: string): string[] {
  const urls = (list ?? "")
    .split(",")
    .map((u) => u.trim().replace(/\/+$/, ""))
    .filter((u) => /^https:\/\/[^\s]+$/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(u));
  return urls.length ? [...new Set(urls)] : [fallback];
}

/**
 * The JSON-RPC body of a status call. Since 10 Dec 2026 the Onyx node answers "Invalid params: expected 1 parameters
 * ([heightGte])" to an empty list and the whole site read as down. An object with heightGte "0" is accepted by that
 * node, and an older node that takes no parameters ignores it. The height is a quoted string (Amino int64).
 */
export const statusRequest = () => JSON.stringify({ jsonrpc: "2.0", id: 1, method: "status", params: { heightGte: "0" } });

/** The node's status over JSON-RPC, as the pool needs it. */
export async function fetchStatus(url: string): Promise<NodeStatus> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: statusRequest(),
    signal: AbortSignal.timeout(5_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = (await res.json()) as { result?: { node_info?: { network?: string }; sync_info?: { catching_up?: boolean; latest_block_height?: string; latest_block_time?: string } } };
  const r = body.result;
  if (!r?.node_info || !r.sync_info) throw new Error("no status in answer");
  return {
    network: String(r.node_info.network),
    catchingUp: Boolean(r.sync_info.catching_up),
    height: Number(r.sync_info.latest_block_height),
    blockTime: Date.parse(String(r.sync_info.latest_block_time)),
  };
}
