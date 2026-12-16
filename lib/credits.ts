import {
  getDatabase,
  withTransaction,
  type CreditBalance,
  type GenerationDocument,
  type GenerationRow,
  type UserRow,
} from "./db.ts";

export async function reserveCredits(userId: string, cost: number): Promise<boolean> {
  const result = await (await getDatabase()).collection<UserRow>("users").updateOne(
    {
      id: userId,
      $expr: { $gte: ["$credits", { $add: ["$reserved_credits", cost] }] },
    },
    { $inc: { reserved_credits: cost } },
  );
  return result.modifiedCount === 1;
}

export async function releaseCredits(userId: string, cost: number): Promise<void> {
  const result = await (await getDatabase()).collection<UserRow>("users").updateOne(
    { id: userId, reserved_credits: { $gte: cost } },
    { $inc: { reserved_credits: -cost } },
  );
  if (result.modifiedCount !== 1) {
    throw new Error("Credit reservation could not be released.");
  }
}

export async function commitGeneration(userId: string, generation: GenerationRow): Promise<CreditBalance> {
  return withTransaction(async (session) => {
    const database = await getDatabase();
    const debit = await database.collection<UserRow>("users").updateOne(
      {
        id: userId,
        credits: { $gte: generation.credits_spent },
        reserved_credits: { $gte: generation.credits_spent },
      },
      {
        $inc: {
          credits: -generation.credits_spent,
          reserved_credits: -generation.credits_spent,
        },
      },
      { session },
    );
    if (debit.modifiedCount !== 1) {
      throw new Error("Generation reservation could not be completed.");
    }

    const document: GenerationDocument = { ...generation, user_id: userId };
    await database.collection<GenerationDocument>("generations").insertOne(document, { session });

    const balance = await database.collection<UserRow>("users").findOne(
      { id: userId },
      { session, projection: { credits: 1, reserved_credits: 1, _id: 0 } },
    );
    if (!balance) {
      throw new Error("User balance could not be read after generation.");
    }
    return { credits: balance.credits, reservedCredits: balance.reserved_credits };
  });
}
