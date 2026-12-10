// Private bookkeeping for practice cases (Turso): who asked when (for the rate limits) and signatures already used.
import { createClient, type Client } from "@libsql/client";
import { checkLimits, type Limit } from "../../demo";

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS demo_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, address TEXT NOT NULL, at INTEGER NOT NULL, case_id INTEGER)",
  "CREATE TABLE IF NOT EXISTS demo_used (nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)",
];

export class DemoStore {
  private constructor(private db: Client) {}
  static async open(db: Client): Promise<DemoStore> {
    await db.batch(SCHEMA, "write");
    return new DemoStore(db);
  }
  private run(sql: string, ...args: (string | number)[]) {
    return this.db.execute({ sql, args });
  }

  async spend(nonce: string, expires: number, now: number): Promise<boolean> {
    await this.run("DELETE FROM demo_used WHERE expires_at < ?", now);
    return (await this.run("INSERT OR IGNORE INTO demo_used VALUES (?, ?)", nonce, expires)).rowsAffected === 1;
  }

  /** Takes a slot if the limits allow it. Returns the slot id, or the reason it was refused. */
  async reserve(address: string, now: number): Promise<{ id: number } | Extract<Limit, { ok: false }>> {
    const { rows } = await this.run("SELECT address, at FROM demo_requests WHERE at > ?", now - 24 * 60 * 60_000);
    const limit = checkLimits(rows.map((r) => ({ address: String(r.address), at: Number(r.at) })), address, now);
    if (!limit.ok) return limit;
    const res = await this.run("INSERT INTO demo_requests (address, at) VALUES (?, ?)", address, now);
    return { id: Number(res.lastInsertRowid) };
  }

  /** The practice case could not be posted: give the slot back. */
  async release(id: number) {
    await this.run("DELETE FROM demo_requests WHERE id = ?", id);
  }

  async attach(id: number, caseId: number) {
    await this.run("UPDATE demo_requests SET case_id = ? WHERE id = ?", caseId, id);
  }

  async lastCase(address: string): Promise<{ caseId: number | null; at: number } | null> {
    const { rows } = await this.run("SELECT case_id, at FROM demo_requests WHERE address = ? ORDER BY at DESC LIMIT 1", address);
    return rows[0] ? { caseId: rows[0].case_id === null ? null : Number(rows[0].case_id), at: Number(rows[0].at) } : null;
  }
}

let shared: Promise<DemoStore> | undefined;
export function openDemoStore(env: Record<string, string | undefined> = process.env): Promise<DemoStore> | null {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = env;
  if (!url || !authToken) return null;
  shared ??= DemoStore.open(createClient({ url: url.trim(), authToken: authToken.trim() })).catch((err) => {
    shared = undefined;
    throw err;
  });
  return shared;
}
