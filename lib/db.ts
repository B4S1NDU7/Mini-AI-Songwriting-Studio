import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  credits: number;
  reserved_credits: number;
  created_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  credits: number;
  reservedCredits: number;
}

export interface GenerationRow {
  id: string;
  kind: "lyrics" | "prompt";
  title: string;
  content: string;
  details_json: string;
  credits_spent: number;
  created_at: string;
}

const databasePath =
  process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "studio.sqlite");
mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);
database.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    credits INTEGER NOT NULL DEFAULT 10 CHECK (credits >= 0),
    reserved_credits INTEGER NOT NULL DEFAULT 0 CHECK (reserved_credits >= 0),
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
  CREATE TABLE IF NOT EXISTS generations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('lyrics', 'prompt')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    details_json TEXT NOT NULL,
    credits_spent INTEGER NOT NULL CHECK (credits_spent > 0),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS generations_user_created_idx
    ON generations(user_id, created_at DESC);
`);

export function getDatabase(): DatabaseSync {
  return database;
}

export function transaction<T>(callback: () => T): T {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = callback();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function publicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    credits: row.credits,
    reservedCredits: row.reserved_credits,
  };
}

export function readUser(id: string): UserRow | undefined {
  return getDatabase()
    .prepare("SELECT id, email, password_hash, credits, reserved_credits, created_at FROM users WHERE id = ?")
    .get(id) as UserRow | undefined;
}

export function insertUser(user: UserRow): void {
  getDatabase()
    .prepare(
      "INSERT INTO users (id, email, password_hash, credits, reserved_credits, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(
      user.id,
      user.email,
      user.password_hash,
      user.credits,
      user.reserved_credits,
      user.created_at,
    );
}

export function generationFromSql(row: Record<string, SQLOutputValue>): GenerationRow {
    const { id, kind, title, content, details_json, credits_spent, created_at } = row;
    if (
      typeof id !== "string" ||
      (kind !== "lyrics" && kind !== "prompt") ||
      typeof title !== "string" ||
      typeof content !== "string" ||
      typeof details_json !== "string" ||
      typeof credits_spent !== "number" ||
      typeof created_at !== "string"
    ) {
      throw new Error("The generation record in the database is invalid.");
    }
    return { id, kind, title, content, details_json, credits_spent, created_at };
}
