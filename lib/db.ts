import { MongoClient, MongoServerError } from "mongodb";
import type { ClientSession, Db } from "mongodb";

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

export interface CreditBalance {
  credits: number;
  reservedCredits: number;
}

export interface SessionRow {
  token_hash: string;
  user_id: string;
  expires_at: Date;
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

export interface GenerationDocument extends GenerationRow {
  user_id: string;
}

type MongoGlobal = typeof globalThis & {
  __museMongoClient?: MongoClient;
  __museMongoDatabase?: Promise<Db>;
};

const globalForMongo = globalThis as MongoGlobal;

export function getDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI must be configured on the server.");
  }

  if (!globalForMongo.__museMongoDatabase) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10_000,
    });
    globalForMongo.__museMongoClient = client;

    const connection = client.connect().then(async () => {
      const database = client.db(process.env.MONGODB_DATABASE || undefined);
      await Promise.all([
        database.collection<UserRow>("users").createIndex({ id: 1 }, { unique: true }),
        database.collection<UserRow>("users").createIndex({ email: 1 }, { unique: true }),
        database.collection<SessionRow>("sessions").createIndex({ token_hash: 1 }, { unique: true }),
        database.collection<SessionRow>("sessions").createIndex(
          { expires_at: 1 },
          { expireAfterSeconds: 0 },
        ),
        database.collection<GenerationDocument>("generations").createIndex({ id: 1 }, { unique: true }),
        database.collection<GenerationDocument>("generations").createIndex({
          user_id: 1,
          created_at: -1,
        }),
      ]);
      return database;
    });

    globalForMongo.__museMongoDatabase = connection.catch(async (error: unknown) => {
      if (globalForMongo.__museMongoClient === client) {
        delete globalForMongo.__museMongoClient;
        delete globalForMongo.__museMongoDatabase;
      }
      await client.close();
      throw error;
    });
  }

  return globalForMongo.__museMongoDatabase;
}

export async function closeDatabase(): Promise<void> {
  const client = globalForMongo.__museMongoClient;
  delete globalForMongo.__museMongoClient;
  delete globalForMongo.__museMongoDatabase;
  await client?.close();
}

export async function withTransaction<T>(
  callback: (session: ClientSession) => Promise<T>,
): Promise<T> {
  await getDatabase();
  const client = globalForMongo.__museMongoClient;
  if (!client) {
    throw new Error("MongoDB client is not connected.");
  }

  const session = client.startSession();
  let result!: T;
  try {
    await session.withTransaction(async () => {
      result = await callback(session);
    });
    return result;
  } finally {
    await session.endSession();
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

export async function readUser(id: string): Promise<UserRow | undefined> {
  const row = await (await getDatabase()).collection<UserRow>("users").findOne({ id });
  return row ?? undefined;
}

export async function findUserByEmail(email: string): Promise<UserRow | undefined> {
  const row = await (await getDatabase()).collection<UserRow>("users").findOne({ email });
  return row ?? undefined;
}

export async function insertUser(user: UserRow): Promise<void> {
  await (await getDatabase()).collection<UserRow>("users").insertOne(user);
}

export function isDuplicateKeyError(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}

export function generationFromDocument(row: GenerationDocument): GenerationRow {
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
