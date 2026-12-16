type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  error?: { message?: string };
};

type OpenAIResponse = {
  output?: Array<{
    content?: Array<{ type?: string; text?: string }>;
  }>;
  error?: { message?: string; code?: string };
};

const systemInstruction =
  "You are a skilled, original songwriting collaborator. Follow the user's format and creative details. Never imitate a named living artist or reproduce existing song lyrics.";

export class AiGenerationError extends Error {
  readonly status: number;

  constructor(
    message: string,
    status = 502,
  ) {
    super(message);
    this.status = status;
    this.name = "AiGenerationError";
  }
}

export async function generateWithAI(instruction: string, maxTokens: number): Promise<string> {
  const provider = process.env.AI_PROVIDER ?? "gemini";
  if (provider === "openai") return generateWithOpenAI(instruction, maxTokens);
  if (provider === "gemini") return generateWithGemini(instruction, maxTokens);
  throw new AiGenerationError("AI_PROVIDER must be set to either 'gemini' or 'openai'.", 503);
}

async function generateWithGemini(instruction: string, maxTokens: number): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new AiGenerationError(
      "AI generation is not configured yet. Add a Gemini API key to the server's .env file.",
      503,
    );
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [{ role: "user", parts: [{ text: instruction }] }],
          generationConfig: { temperature: 0.9, maxOutputTokens: maxTokens },
        }),
        signal: AbortSignal.timeout(60_000),
        cache: "no-store",
      },
    );
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new AiGenerationError("The AI provider took too long to respond. Please try again.", 504);
    }
    throw new AiGenerationError("Could not reach the AI provider. Check your connection and try again.", 502);
  }

  const payload = (await response.json().catch(() => null)) as GeminiResponse | null;
  if (!response.ok) {
    if (response.status === 429) {
      throw new AiGenerationError(
        "The free AI quota is temporarily busy. Wait a little and try again.",
        429,
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new AiGenerationError("The Gemini API key was rejected. Check the server configuration.", 502);
    }
    console.error("Gemini request failed", response.status, payload?.error?.message);
    throw new AiGenerationError("The AI provider could not complete this request. Please try again.", 502);
  }

  const content = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!content) {
    throw new AiGenerationError(
      "The AI provider returned no usable text. Your credits were not used.",
      502,
    );
  }
  return content;
}

async function generateWithOpenAI(instruction: string, maxTokens: number): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new AiGenerationError(
      "OpenAI is selected but not configured. Add OPENAI_API_KEY to the server's .env file.",
      503,
    );
  }

  const model = process.env.OPENAI_MODEL || "gpt-6-luna";
  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        instructions: systemInstruction,
        input: instruction,
        max_output_tokens: maxTokens,
        store: false,
      }),
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new AiGenerationError("The AI provider took too long to respond. Please try again.", 504);
    }
    throw new AiGenerationError("Could not reach the AI provider. Check your connection and try again.", 502);
  }

  const payload = (await response.json().catch(() => null)) as OpenAIResponse | null;
  if (!response.ok) {
    if (response.status === 429) {
      const code = payload?.error?.code;
      const message = code === "insufficient_quota"
        ? "The OpenAI API credit balance or quota is unavailable. Check your promotional credits and billing settings."
        : "The OpenAI API is temporarily rate-limited. Wait a little and try again.";
      throw new AiGenerationError(message, 429);
    }
    if (response.status === 401 || response.status === 403) {
      throw new AiGenerationError("The OpenAI API key was rejected. Check the server configuration.", 502);
    }
    console.error("OpenAI request failed", response.status, payload?.error?.code, payload?.error?.message);
    throw new AiGenerationError("The AI provider could not complete this request. Please try again.", 502);
  }

  const content = payload?.output
    ?.flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!content) {
    throw new AiGenerationError(
      "The AI provider returned no usable text. Your credits were not used.",
      502,
    );
  }
  return content;
}
