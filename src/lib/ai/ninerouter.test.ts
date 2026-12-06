import assert from "node:assert/strict";
import test from "node:test";
import {
  gradeWithNineRouter,
  NineRouterGradingError,
  resolveNineRouterCandidates,
  type NineRouterCompletionClient,
  type NineRouterConfig,
} from "./ninerouter.ts";
import type { QuestionWeight } from "./schema.ts";

const TEST_CONFIG: NineRouterConfig = {
  gatewayMode: "9router",
  baseUrl: "http://localhost:20128/v1",
  apiKey: "9router-local-key",
  modelGemini: "gemini/gemini-2.5-flash",
  modelGpt: "openai/gpt-4o",
  modelCombo: "",
  timeoutMs: 10_000,
};

const SAMPLE_WEIGHTS: QuestionWeight[] = [
  { number: "1", topic: "Formulasi", max_points: 30 },
  { number: "2", topic: "Simpleks", max_points: 70 },
];

test("resolveNineRouterCandidates menyusun urutan model utama dan auto-fallback", () => {
  const geminiFirst = resolveNineRouterCandidates("gemini", TEST_CONFIG);
  assert.deepEqual(
    geminiFirst.map((c) => [c.provider, c.model, c.isFallback]),
    [
      ["gemini", "gemini/gemini-2.5-flash", false],
      ["openai", "openai/gpt-4o", true],
    ]
  );

  const gptFirst = resolveNineRouterCandidates("openai", TEST_CONFIG);
  assert.deepEqual(
    gptFirst.map((c) => [c.provider, c.model, c.isFallback]),
    [
      ["openai", "openai/gpt-4o", false],
      ["gemini", "gemini/gemini-2.5-flash", true],
    ]
  );

  const withCombo = resolveNineRouterCandidates("gemini", {
    ...TEST_CONFIG,
    modelCombo: "combo/vision-auto",
  });
  assert.equal(withCombo[0].model, "combo/vision-auto");
  assert.equal(withCombo[1].model, "gemini/gemini-2.5-flash");
  assert.equal(withCombo[2].model, "openai/gpt-4o");

  const withExplicitOverride = resolveNineRouterCandidates(
    "openai",
    {
      ...TEST_CONFIG,
      modelCombo: "combo/vision-auto",
    },
    { explicitProviderOverride: true }
  );
  assert.equal(withExplicitOverride[0].model, "openai/gpt-4o");
});

test("gradeWithNineRouter melakukan auto-fallback ke GPT saat Gemini gagal", async () => {
  const calledModels: string[] = [];

  const mockClient: NineRouterCompletionClient = {
    chat: {
      completions: {
        create: async ({ model }) => {
          calledModels.push(model);
          if (model.includes("gemini")) {
            throw new Error("503 Provider rate limited");
          }
          return {
            model,
            choices: [
              {
                message: {
                  content: `\`\`\`json
{
  "total_recommended_score": 82,
  "max_possible_score": 100,
  "handwriting_and_image_clarity": "cukup_terbaca",
  "lecturer_summary": "Hasil fallback GPT Vision berjalan mulus.",
  "questions": [
    {
      "question_number": "1",
      "max_points": 30,
      "awarded_points": 30,
      "clarity_flag": "jelas",
      "reasoning_for_student": "Formulasi fungsi tujuan dan kendala tepat.",
      "internal_note_for_lecturer": "Sesuai kunci hal 1."
    },
    {
      "question_number": "2",
      "max_points": 70,
      "awarded_points": 52,
      "clarity_flag": "cukup_terbaca",
      "reasoning_for_student": "Iterasi awal benar, ada kekeliruan baris Z iterasi kedua.",
      "internal_note_for_lecturer": "Cek halaman 2."
    }
  ]
}
\`\`\``,
                },
              },
            ],
          };
        },
      },
    },
  };

  const output = await gradeWithNineRouter({
    messages: [{ role: "user", content: "Nilai tugas" }],
    questionWeights: SAMPLE_WEIGHTS,
    preferredProvider: "gemini",
    config: TEST_CONFIG,
    client: mockClient,
  });

  assert.deepEqual(calledModels, ["gemini/gemini-2.5-flash", "openai/gpt-4o"]);
  assert.equal(output.usedFallback, true);
  assert.equal(output.providerUsed, "openai");
  assert.equal(output.modelName, "openai/gpt-4o");
  assert.equal(output.result.total_recommended_score, 82);
  assert.equal(output.attempts.length, 1);
});

test("gradeWithNineRouter melempar NineRouterGradingError informatif bila 9Router lokal sedang mati", async () => {
  const offlineClient: NineRouterCompletionClient = {
    chat: {
      completions: {
        create: async () => {
          throw new Error("Connection error: connect ECONNREFUSED 127.0.0.1:20128");
        },
      },
    },
  };

  await assert.rejects(
    () =>
      gradeWithNineRouter({
        messages: [{ role: "user", content: "Nilai tugas" }],
        questionWeights: SAMPLE_WEIGHTS,
        preferredProvider: "gemini",
        config: TEST_CONFIG,
        client: offlineClient,
      }),
    (err: unknown) => {
      assert.ok(err instanceof NineRouterGradingError);
      assert.equal(err.isGatewayOffline, true);
      assert.equal(err.attempts.length, 2);
      assert.match(err.message, /9Router/i);
      return true;
    }
  );
});
