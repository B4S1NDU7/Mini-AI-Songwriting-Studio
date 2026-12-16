import assert from "node:assert/strict";
import test from "node:test";

process.env.AI_PROVIDER = "openai";
process.env.OPENAI_API_KEY = "unit-test-key";
process.env.OPENAI_MODEL = "test-model";

const { AiGenerationError, generateWithAI } = await import("../lib/ai.ts");

test("OpenAI Responses API request stays server-side and extracts generated text", async (context) => {
  const originalFetch = globalThis.fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (input, init) => {
    assert.equal(input, "https://api.openai.com/v1/responses");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer unit-test-key");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, "test-model");
    assert.equal(body.input, "Write a chorus.");
    assert.match(body.instructions, /original songwriting collaborator/);
    assert.equal(body.max_output_tokens, 500);
    assert.equal(body.store, false);

    return new Response(JSON.stringify({
      output: [
        { type: "reasoning", content: [] },
        { type: "message", content: [{ type: "output_text", text: "First line.\nSecond line." }] },
      ],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  assert.equal(await generateWithAI("Write a chorus.", 500), "First line.\nSecond line.");
});

test("OpenAI empty responses fail explicitly", async (context) => {
  const originalFetch = globalThis.fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () => new Response(JSON.stringify({ output: [] }), { status: 200 });

  await assert.rejects(
    generateWithAI("Write a chorus.", 500),
    (error) => error instanceof AiGenerationError && /no usable text/.test(error.message),
  );
});
