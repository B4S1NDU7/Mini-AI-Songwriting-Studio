import { getDatabase, transaction, type GenerationRow } from "./db.ts";

export function reserveCredits(userId: string, cost: number): boolean {
  const result = getDatabase()
    .prepare(
      "UPDATE users SET reserved_credits = reserved_credits + ? WHERE id = ? AND credits - reserved_credits >= ?",
    )
    .run(cost, userId, cost);
  return Number(result.changes) === 1;
}

export function releaseCredits(userId: string, cost: number): void {
  transaction(() => {
    const result = getDatabase()
      .prepare(
        "UPDATE users SET reserved_credits = reserved_credits - ? WHERE id = ? AND reserved_credits >= ?",
      )
      .run(cost, userId, cost);
    if (Number(result.changes) !== 1) {
      throw new Error("Credit reservation could not be released.");
    }
  });
}

export function commitGeneration(userId: string, generation: GenerationRow): void {
  transaction(() => {
    const database = getDatabase();
    const debit = database
      .prepare(
        "UPDATE users SET credits = credits - ?, reserved_credits = reserved_credits - ? WHERE id = ? AND credits >= ? AND reserved_credits >= ?",
      )
      .run(
        generation.credits_spent,
        generation.credits_spent,
        userId,
        generation.credits_spent,
        generation.credits_spent,
      );
    if (Number(debit.changes) !== 1) {
      throw new Error("Generation reservation could not be completed.");
    }

    database
      .prepare(
        "INSERT INTO generations (id, user_id, kind, title, content, details_json, credits_spent, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        generation.id,
        userId,
        generation.kind,
        generation.title,
        generation.content,
        generation.details_json,
        generation.credits_spent,
        generation.created_at,
      );
  });
}
