// Private storage for expert applications (Turso). Nothing here goes on chain or to any AI. A decision deletes the
// application and keeps only who, which domain, the result and when.
import { seedQuestions } from "./seed";
import { createClient, type Client } from "@libsql/client";
import type { Form } from "../../applications";

export type Application = Form & { address: string; at: number };
export const MAX_PENDING = 300;

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS app_questions (domain TEXT PRIMARY KEY, questions TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS applications (address TEXT NOT NULL, domain TEXT NOT NULL, years INTEGER NOT NULL, link TEXT NOT NULL, summary TEXT NOT NULL, answers TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (address, domain))",
  "CREATE TABLE IF NOT EXISTS app_decisions (address TEXT NOT NULL, domain TEXT NOT NULL, result TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS app_used (nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)",
];

export class AppStore {
  private constructor(private db: Client) {}

  static async open(db: Client): Promise<AppStore> {
    await db.batch(SCHEMA, "write");
    return new AppStore(db);
  }

  private run(sql: string, ...args: (string | number)[]) {
    return this.db.execute({ sql, args });
  }

  async spend(nonce: string, expires: number, now: number): Promise<boolean> {
    await this.run("DELETE FROM app_used WHERE expires_at < ?", now);
    return (await this.run("INSERT OR IGNORE INTO app_used VALUES (?, ?)", nonce, expires)).rowsAffected === 1;
  }

  async questions(domain: string): Promise<string[]> {
    const { rows } = await this.run("SELECT questions FROM app_questions WHERE domain = ?", domain);
    // A domain the owner has not written questions for starts from the built-in bank.
    return rows[0] ? (JSON.parse(String(rows[0].questions)) as string[]) : seedQuestions(domain);
  }

  async setQuestions(domain: string, questions: string[]) {
    await this.run("INSERT INTO app_questions VALUES (?, ?) ON CONFLICT(domain) DO UPDATE SET questions = excluded.questions", domain, JSON.stringify(questions));
  }

  /** False when the queue is full. One application per wallet and domain: a new one replaces the old. */
  async submit(address: string, f: Form, now: number): Promise<boolean> {
    // One statement, so two applications arriving together cannot both pass the count and go over the cap.
    const done = await this.run(
      `INSERT INTO applications SELECT ?, ?, ?, ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM applications) < ? OR EXISTS (SELECT 1 FROM applications WHERE address = ? AND domain = ?)
       ON CONFLICT(address, domain) DO UPDATE SET years = excluded.years, link = excluded.link, summary = excluded.summary, answers = excluded.answers, at = excluded.at`,
      address, f.domain, f.years, f.link, f.summary, JSON.stringify(f.answers), now, MAX_PENDING, address, f.domain,
    );
    return done.rowsAffected === 1;
  }

  async pending(): Promise<Application[]> {
    const { rows } = await this.run("SELECT * FROM applications ORDER BY at ASC");
    return rows.map((r) => ({
      address: String(r.address),
      domain: String(r.domain),
      years: Number(r.years),
      link: String(r.link),
      summary: String(r.summary),
      answers: JSON.parse(String(r.answers)) as string[],
      at: Number(r.at),
    }));
  }

  /** Deletes the application and keeps only the result. False if there was none. */
  async decide(address: string, domain: string, result: "approved" | "rejected", now: number): Promise<boolean> {
    const gone = await this.run("DELETE FROM applications WHERE address = ? AND domain = ?", address, domain);
    if (gone.rowsAffected === 0) return false;
    await this.run("INSERT INTO app_decisions VALUES (?, ?, ?, ?)", address, domain, result, now);
    return true;
  }

  async hasPending(address: string, domain: string): Promise<boolean> {
    return (await this.run("SELECT 1 FROM applications WHERE address = ? AND domain = ?", address, domain)).rows.length > 0;
  }
}

let shared: Promise<AppStore> | undefined;
export function openAppStore(env: Record<string, string | undefined> = process.env): Promise<AppStore> | null {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = env;
  if (!url || !authToken) return null;
  shared ??= AppStore.open(createClient({ url: url.trim(), authToken: authToken.trim() })).catch((err) => {
    shared = undefined;
    throw err;
  });
  return shared;
}
