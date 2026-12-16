import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after, before } from "node:test";

let database;
let db;
let credits;
const testUri = process.env.MONGODB_TEST_URI;
const testOptions = {
  skip: testUri ? false : "Set MONGODB_TEST_URI to run MongoDB integration tests.",
};

before(async () => {
  if (!testUri) return;
  process.env.MONGODB_URI = testUri;
  process.env.MONGODB_DATABASE = `mt_${randomUUID().replace(/-/g, "")}`;
  db = await import("../lib/db.ts");
  credits = await import("../lib/credits.ts");
  database = await db.getDatabase();
});

after(async () => {
  if (database) {
    await Promise.all(
      ["users", "sessions", "generations"].map((name) =>
        database.collection(name).deleteMany({}),
      ),
    );
  }
  await db?.closeDatabase();
});

async function createUser() {
  const id = randomUUID();
  await db.insertUser({
    id,
    email: `${id}@example.test`,
    password_hash: "test-hash",
    credits: 10,
    reserved_credits: 0,
    created_at: new Date().toISOString(),
  });
  return id;
}

test("only one simultaneous request can reserve the remaining credits", testOptions, async () => {
  const userId = await createUser();
  const outcomes = await Promise.all(
    Array.from({ length: 12 }, () => credits.reserveCredits(userId, 10)),
  );
  assert.equal(outcomes.filter(Boolean).length, 1);
  const reserved = await db.readUser(userId);
  assert.equal(reserved?.credits, 10);
  assert.equal(reserved?.reserved_credits, 10);

  const balance = await credits.commitGeneration(userId, {
    id: randomUUID(),
    kind: "lyrics",
    title: "Test song",
    content: "A generated draft",
    details_json: "{}",
    credits_spent: 10,
    created_at: new Date().toISOString(),
  });
  assert.deepEqual(balance, { credits: 0, reservedCredits: 0 });

  const completed = await db.readUser(userId);
  assert.equal(completed?.credits, 0);
  assert.equal(completed?.reserved_credits, 0);
});

test("releasing a failed generation reservation does not charge credits", testOptions, async () => {
  const userId = await createUser();
  assert.equal(await credits.reserveCredits(userId, 2), true);
  await credits.releaseCredits(userId, 2);
  const user = await db.readUser(userId);
  assert.equal(user?.credits, 10);
  assert.equal(user?.reserved_credits, 0);
});

test("failed history insert rolls back the debit and reservation together", testOptions, async () => {
  const userId = await createUser();
  const duplicateId = randomUUID();
  const generation = {
    id: duplicateId,
    kind: "prompt",
    title: "Duplicate test",
    content: "Prompt",
    details_json: "{}",
    credits_spent: 2,
    created_at: new Date().toISOString(),
  };
  await database.collection("generations").insertOne({ ...generation, user_id: userId });
  assert.equal(await credits.reserveCredits(userId, 2), true);
  await assert.rejects(credits.commitGeneration(userId, generation));

  const user = await db.readUser(userId);
  assert.equal(user?.credits, 10);
  assert.equal(user?.reserved_credits, 2);
  await credits.releaseCredits(userId, 2);
});
