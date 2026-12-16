import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { AiGenerationError, generateWithAI } from "@/lib/ai";
import { getCurrentUser } from "@/lib/auth";
import { getDatabase, type GenerationRow } from "@/lib/db";
import { commitGeneration, releaseCredits, reserveCredits } from "@/lib/credits";
import { generateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 70;

const costs = { lyrics: 5, prompt: 2 } as const;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to generate a song." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the form fields and try again." }, { status: 400 });
  }

  const input = parsed.data;
  const cost = costs[input.kind];
  if (!reserveCredits(user.id, cost)) {
    return NextResponse.json(
      { error: `You need ${cost} available credits for this generation.`, code: "INSUFFICIENT_CREDITS" },
      { status: 402 },
    );
  }

  let finalized = false;
  try {
    const title = input.kind === "lyrics" ? input.topic : input.idea;
    const instruction =
      input.kind === "lyrics"
        ? `Write original song lyrics based on this brief.\nTopic: ${input.topic}\nGenre: ${input.genre}\nMood: ${input.mood}\nLanguage: ${input.language}\n\nInclude clearly labeled sections (Verse 1, Pre-Chorus, Chorus, Verse 2, Bridge, Final Chorus). Make the chorus memorable and keep the imagery fresh. Do not include an explanation.`
        : `Create one detailed, ready-to-paste music-generation prompt from this brief.\nIdea: ${input.idea}\nGenre: ${input.genre}\nMood: ${input.mood}\nInstruments: ${input.instruments.join(", ")}\nVocal style: ${input.vocalStyle}\nTempo / energy: ${input.energy}\n\nDescribe arrangement, groove, production texture, dynamics, and vocal delivery in a cohesive paragraph. Be specific and concise. Return only the prompt.`;
    const content = await generateWithAI(instruction, input.kind === "lyrics" ? 1400 : 650);
    const generationId = randomUUID();
    const createdAt = new Date().toISOString();

    const generation: GenerationRow = {
      id: generationId,
      kind: input.kind,
      title: title.slice(0, 100),
      content,
      details_json: JSON.stringify(input),
      credits_spent: cost,
      created_at: createdAt,
    };
    commitGeneration(user.id, generation);
    finalized = true;

    const database = getDatabase();
    const balance = database
      .prepare("SELECT credits, reserved_credits FROM users WHERE id = ?")
      .get(user.id) as { credits: number; reserved_credits: number };
    return NextResponse.json({
      generation,
      credits: balance.credits,
      reservedCredits: balance.reserved_credits,
    });
  } catch (error) {
    if (!finalized) {
      releaseCredits(user.id, cost);
    }

    if (error instanceof AiGenerationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Generation could not be saved", error);
    return NextResponse.json(
      { error: "We couldn't save that generation. Your credits have been restored; please try again." },
      { status: 500 },
    );
  }
}
