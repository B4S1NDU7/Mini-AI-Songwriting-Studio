import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { createSession } from "@/lib/auth";
import { getDatabase, publicUser, type UserRow } from "@/lib/db";
import { registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email, choose a password of at least 8 characters, and confirm you are 18 or older." },
      { status: 400 },
    );
  }

  const email = parsed.data.email.toLowerCase();
  const existing = getDatabase()
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email);
  if (existing) {
    return NextResponse.json({ error: "An account with that email already exists. Try signing in." }, { status: 409 });
  }

  const user: UserRow = {
    id: randomUUID(),
    email,
    password_hash: await bcrypt.hash(parsed.data.password, 12),
    credits: 10,
    reserved_credits: 0,
    created_at: new Date().toISOString(),
  };
  try {
    getDatabase()
      .prepare(
        "INSERT INTO users (id, email, password_hash, credits, reserved_credits, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(user.id, user.email, user.password_hash, user.credits, user.reserved_credits, user.created_at);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint failed")) {
      return NextResponse.json({ error: "An account with that email already exists. Try signing in." }, { status: 409 });
    }
    throw error;
  }

  await createSession(user.id);
  return NextResponse.json({ user: publicUser(user) }, { status: 201 });
}
