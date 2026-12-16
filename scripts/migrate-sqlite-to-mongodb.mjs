import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { closeDatabase, getDatabase, withTransaction } from "../lib/db.ts";

if (!process.env.MONGODB_URI) {
  throw new Error("Set MONGODB_URI to the destination MongoDB database.");
}

const sourcePath =
  process.env.SQLITE_DATABASE_PATH ??
  process.env.DATABASE_PATH ??
  path.join(process.cwd(), "data", "studio.sqlite");
if (!existsSync(sourcePath)) {
  throw new Error(`SQLite database was not found at ${sourcePath}.`);
}

const sqlite = new DatabaseSync(sourcePath, { readOnly: true });

try {
  const users = sqlite
    .prepare("SELECT id, email, password_hash, credits, reserved_credits, created_at FROM users")
    .all();
  const sessions = sqlite
    .prepare("SELECT token_hash, user_id, expires_at FROM sessions")
    .all()
    .map((session) => {
      const expiresAt = new Date(session.expires_at);
      if (Number.isNaN(expiresAt.getTime())) {
        throw new Error(`Invalid session expiry for token ${session.token_hash}.`);
      }
      return { ...session, expires_at: expiresAt };
    });
  const generations = sqlite
    .prepare(
      "SELECT id, user_id, kind, title, content, details_json, credits_spent, created_at FROM generations",
    )
    .all();
  const database = await getDatabase();
  const usersCollection = database.collection("users");
  const sessionsCollection = database.collection("sessions");
  const generationsCollection = database.collection("generations");

  await withTransaction(async (transaction) => {
    const [userCount, sessionCount, generationCount] = await Promise.all([
      usersCollection.countDocuments({}, { session: transaction }),
      sessionsCollection.countDocuments({}, { session: transaction }),
      generationsCollection.countDocuments({}, { session: transaction }),
    ]);
    if (userCount + sessionCount + generationCount > 0) {
      throw new Error("Migration stopped: the target MongoDB collections are not empty.");
    }

    if (users.length) await usersCollection.insertMany(users, { session: transaction });
    if (sessions.length) await sessionsCollection.insertMany(sessions, { session: transaction });
    if (generations.length) await generationsCollection.insertMany(generations, { session: transaction });
  });

  console.log(
    `Migrated ${users.length} users, ${sessions.length} sessions, and ${generations.length} generations from ${sourcePath}.`,
  );
} finally {
  sqlite.close();
  await closeDatabase();
}
