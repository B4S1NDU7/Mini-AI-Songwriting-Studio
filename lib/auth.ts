import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import {
  getDatabase,
  publicUser,
  readUser,
  type PublicUser,
  type SessionRow,
} from "@/lib/db";

export const SESSION_COOKIE = "songstudio_session";
const SESSION_DAYS = 30;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await (await getDatabase()).collection<SessionRow>("sessions").insertOne({
    token_hash: hashToken(token),
    user_id: userId,
    expires_at: expiresAt,
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await (await getDatabase())
      .collection<SessionRow>("sessions")
      .deleteOne({ token_hash: hashToken(token) });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await (await getDatabase()).collection<SessionRow>("sessions").findOne({
    token_hash: hashToken(token),
    expires_at: { $gt: new Date() },
  });
  if (!session) return null;

  const user = await readUser(session.user_id);
  return user ? publicUser(user) : null;
}

