import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generationFromDocument, getDatabase, type GenerationDocument } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to view your history." }, { status: 401 });

  const documents = await (await getDatabase())
    .collection<GenerationDocument>("generations")
    .find({ user_id: user.id })
    .sort({ created_at: -1 })
    .limit(50)
    .toArray();
  const generations = documents.map(generationFromDocument);
  return NextResponse.json({ generations });
}
