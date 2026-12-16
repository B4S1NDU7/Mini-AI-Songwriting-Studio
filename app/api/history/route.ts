import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generationFromSql, getDatabase } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your history." }, { status: 401 });

  const generations = getDatabase()
    .prepare(
      `SELECT id, kind, title, content, details_json, credits_spent, created_at
       FROM generations WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    )
    .all(user.id)
    .map(generationFromSql);
  return NextResponse.json({ generations });
}
