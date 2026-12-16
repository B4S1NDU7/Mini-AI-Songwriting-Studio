import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after, before } from "node:test";

let database;
let db;
let credits;
let directory;

before(async () => {
  directory = mkdtempSync(path.join(os.tmpdir(), "muse-credit-test-"));
  process.env.DATABASE_PATH = path.join(directory, "test.sqlite");
  db = await import("../lib/db.ts");
  credits = await import("../lib/credits.ts");
  database = db.getDatabase();
  db.insertUser({
    id: "concurrency-user",
    email: "concurrency@example.test",
    password_hash: "test-hash",
    credits: 10,
    reserved_credits: 0,
    created_at: new Date().toISOString(),
  });
});

after(() => {
  database?.close();
  if (directory) rmSync(directory, { recursive: true, force: true });
});

test("only one simultaneous request can reserve the remaining cost", async () => {
  const outcomes = await Promise.all(
    Array.from({ length: 12 }, () =>
      Promise.resolve().then(() => credits.reserveCredits("concurrency-user", 10)),
    ),
  );
  assert.equal(outcomes.filter(Boolean).length, 1);
  const reserved = db.readUser("concurrency-user");
  assert.equal(reserved?.credits, 10);
  assert.equal(reserved?.reserved_credits, 10);

  credits.commitGeneration("concurrency-user", {
    id: randomUUID(),
    kind: "lyrics",
    title: "Test song",
    content: "A generated draft",
    details_json: "{}",
    credits_spent: 10,
    created_at: new Date().toISOString(),
  });
  const completed = db.readUser("concurrency-user");
  assert.equal(completed?.credits, 0);
  assert.equal(completed?.reserved_credits, 0);
});

test("releasing a failed generation reservation does not charge credits", () => {
  assert.equal(credits.reserveCredits("concurrency-user", 2), false);
  database.prepare("UPDATE users SET credits = 10 WHERE id = ?").run("concurrency-user");
  assert.equal(credits.reserveCredits("concurrency-user", 2), true);
  credits.releaseCredits("concurrency-user", 2);
  const user = db.readUser("concurrency-user");
  assert.equal(user?.credits, 10);
  assert.equal(user?.reserved_credits, 0);
});

test("failed history insert rolls back the debit and reservation together", () => {
  const duplicateId = randomUUID();
  database.prepare(
    "INSERT INTO generations (id, user_id, kind, title, content, details_json, credits_spent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    duplicateId,
    "concurrency-user",
    "prompt",
    "Already saved",
    "Existing prompt",
    "{}",
    2,
    new Date().toISOString(),
  );
  assert.equal(credits.reserveCredits("concurrency-user", 2), true);
  const generation = {
    id: duplicateId,
    kind: "prompt",
    title: "Duplicate test",
    content: "Prompt",
    details_json: "{}",
    credits_spent: 2,
    created_at: new Date().toISOString(),
  };
  assert.throws(() => credits.commitGeneration("concurrency-user", generation));
  const user = db.readUser("concurrency-user");
  assert.equal(user?.credits, 10);
  assert.equal(user?.reserved_credits, 2);
  credits.releaseCredits("concurrency-user", 2);
});
