// The private side of alerts, in a Turso database: which Telegram chat belongs
// to which wallet, and what has already been sent. None of this goes on chain.
import { createClient, type Client } from "@libsql/client";

export type Subscriber = { address: string; chat: string };
export type Kind = "drawn" | "reveal" | "reveal-soon" | "settled" | "drawer-low";

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS subscribers (address TEXT PRIMARY KEY, chat TEXT NOT NULL, linked_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS link_codes (code_hash TEXT PRIMARY KEY, address TEXT NOT NULL, expires_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS used_challenges (nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS watched (address TEXT NOT NULL, case_id INTEGER NOT NULL, PRIMARY KEY (address, case_id))",
  "CREATE TABLE IF NOT EXISTS test_alerts (address TEXT PRIMARY KEY, at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS sent (address TEXT NOT NULL, case_id INTEGER NOT NULL, round INTEGER NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (address, case_id, round, kind))",
];

export class Store {
  private constructor(private db: Client) {}

  static async open(db: Client): Promise<Store> {
    await db.batch(SCHEMA, "write");
    return new Store(db);
  }

  private async run(sql: string, ...args: (string | number)[]) {
    return this.db.execute({ sql, args });
  }

  /** Marks a signed challenge as spent. False if it was spent before. */
  async spend(nonce: string, expires: number, now: number): Promise<boolean> {
    await this.run("DELETE FROM used_challenges WHERE expires_at < ?", now);
    return (await this.run("INSERT OR IGNORE INTO used_challenges VALUES (?, ?)", nonce, expires)).rowsAffected === 1;
  }

  /** Keeps one link code per wallet: a newer one replaces the older. */
  async putCode(codeHash: string, address: string, expires: number, now: number) {
    await this.run("DELETE FROM link_codes WHERE address = ? OR expires_at < ?", address, now);
    await this.run("INSERT INTO link_codes VALUES (?, ?, ?)", codeHash, address, expires);
  }

  /** Uses up a link code and ties its wallet to the chat. Null if unknown, used or expired. */
  async link(codeHash: string, chat: string, now: number): Promise<string | null> {
    const { rows } = await this.run("DELETE FROM link_codes WHERE code_hash = ? AND expires_at >= ? RETURNING address", codeHash, now);
    if (!rows[0]) return null;
    const address = String(rows[0].address);
    await this.run("INSERT INTO subscribers VALUES (?, ?, ?) ON CONFLICT(address) DO UPDATE SET chat = excluded.chat, linked_at = excluded.linked_at", address, chat, now);
    return address;
  }

  async isLinked(address: string): Promise<boolean> {
    return (await this.run("SELECT 1 FROM subscribers WHERE address = ?", address)).rows.length === 1;
  }

  /** The Telegram chat tied to a wallet, or null. */
  async chatOf(address: string): Promise<string | null> {
    const { rows } = await this.run("SELECT chat FROM subscribers WHERE address = ?", address);
    return rows[0] ? String(rows[0].chat) : null;
  }

  /** Takes the wallet's turn to send a test alert. Returns 0 if it may send now, else the seconds to wait. */
  async tryTest(address: string, now: number, windowMs: number): Promise<number> {
    const claimed = await this.run(
      "INSERT INTO test_alerts VALUES (?, ?) ON CONFLICT(address) DO UPDATE SET at = excluded.at WHERE test_alerts.at <= ?",
      address,
      now,
      now - windowMs,
    );
    if (claimed.rowsAffected === 1) return 0;
    const { rows } = await this.run("SELECT at FROM test_alerts WHERE address = ?", address);
    return Math.max(1, Math.ceil((Number(rows[0]?.at ?? now) + windowMs - now) / 1000));
  }

  /** Gives the turn back, for a test alert that could not be sent. */
  async untest(address: string) {
    await this.run("DELETE FROM test_alerts WHERE address = ?", address);
  }

  async count(): Promise<number> {
    return Number((await this.run("SELECT COUNT(*) AS n FROM subscribers")).rows[0].n);
  }

  async subscribers(): Promise<Subscriber[]> {
    const { rows } = await this.run("SELECT address, chat FROM subscribers ORDER BY address");
    return rows.map((r) => ({ address: String(r.address), chat: String(r.chat) }));
  }

  /** Deletes everything kept about a wallet. */
  async remove(address: string) {
    await this.db.batch(
      ["subscribers", "link_codes", "watched", "sent", "test_alerts"].map((table) => ({ sql: `DELETE FROM ${table} WHERE address = ?`, args: [address] })),
      "write",
    );
  }

  /** Deletes every wallet tied to a chat and returns them. */
  async removeChat(chat: string): Promise<string[]> {
    const { rows } = await this.run("SELECT address FROM subscribers WHERE chat = ?", chat);
    const addresses = rows.map((r) => String(r.address));
    for (const address of addresses) await this.remove(address);
    return addresses;
  }

  async watch(address: string, caseId: number) {
    await this.run("INSERT OR IGNORE INTO watched VALUES (?, ?)", address, caseId);
  }

  async watching(address: string): Promise<number[]> {
    return (await this.run("SELECT case_id FROM watched WHERE address = ?", address)).rows.map((r) => Number(r.case_id));
  }

  async unwatch(address: string, caseId: number) {
    await this.run("DELETE FROM watched WHERE address = ? AND case_id = ?", address, caseId);
  }

  /** Claims an alert before sending it, so two runs at once cannot both send it. */
  async claim(address: string, caseId: number, round: number, kind: Kind): Promise<boolean> {
    return (await this.run("INSERT OR IGNORE INTO sent VALUES (?, ?, ?, ?)", address, caseId, round, kind)).rowsAffected === 1;
  }

  /** Cases whose settled alert was already sent to this wallet. */
  async settledCases(address: string): Promise<Set<number>> {
    const { rows } = await this.run("SELECT case_id FROM sent WHERE address = ? AND kind = 'settled'", address);
    return new Set(rows.map((r) => Number(r.case_id)));
  }

  async release(address: string, caseId: number, round: number, kind: Kind) {
    await this.run("DELETE FROM sent WHERE address = ? AND case_id = ? AND round = ? AND kind = ?", address, caseId, round, kind);
  }
}

let shared: Promise<Store> | undefined;

/** The Turso store, or null when the environment does not name one. */
export function openStore(env: Record<string, string | undefined> = process.env): Promise<Store> | null {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = env;
  if (!url || !authToken) return null;
  shared ??= Store.open(createClient({ url: url.trim(), authToken: authToken.trim() })).catch((err) => {
    shared = undefined;
    throw err;
  });
  return shared;
}
