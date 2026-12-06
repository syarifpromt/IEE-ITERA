import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGradingMessages,
  GRADING_SYSTEM_PROMPT,
} from "./prompts.ts";
import {
  buildSafeStudentFeedback,
  normalizeAndClampAIGradingResult,
  normalizeQuestionKey,
  parseRawAIGradingJson,
  stripMarkdownJsonFence,
  type QuestionWeight,
} from "./schema.ts";

test("stripMarkdownJsonFence membersihkan blok markdown json dan teks pembungkus", () => {
  const fenced =
    'Berikut hasil evaluasi AI:\n```json\n{"total_recommended_score": 82}\n```\nSemoga membantu.';
  assert.equal(stripMarkdownJsonFence(fenced), '{"total_recommended_score": 82}');

  const plainWithBom = '\uFEFF  {"ok": true}  ';
  assert.equal(stripMarkdownJsonFence(plainWithBom), '{"ok": true}');
});

test("normalizeQuestionKey menyamakan format nomor soal yang bervariasi", () => {
  assert.equal(normalizeQuestionKey("Soal 1"), "1");
  assert.equal(normalizeQuestionKey("No. 2a)"), "2a");
  assert.equal(normalizeQuestionKey("Nomor 2B."), "2b");
  assert.equal(normalizeQuestionKey("  3c: "), "3c");
});

test("parseRawAIGradingJson & normalizeAndClampAIGradingResult membatasi skor dan melengkapi soal yang terlewat", () => {
  const weights: QuestionWeight[] = [
    { number: "1", topic: "Formulasi Programa Linier", max_points: 30 },
    { number: "2a", topic: "Tabel Iterasi Simpleks", max_points: 40 },
    { number: "2b", topic: "Analisis Sensitivitas", max_points: 30 },
  ];

  const rawAiText = `\`\`\`json
{
  "total_recommended_score": 999,
  "max_possible_score": 100,
  "handwriting_and_image_clarity": "cukup_terbaca",
  "lecturer_summary": "Formulasi sudah baik, ada kekeliruan kecil pada iterasi kedua.",
  "questions": [
    {
      "question_number": "Soal 1.",
      "max_points": 50,
      "awarded_points": 45,
      "clarity_flag": "jelas",
      "reasoning_for_student": "Fungsi tujuan dan kendala sudah lengkap.",
      "internal_note_for_lecturer": "Sesuai kunci halaman 1."
    },
    {
      "question_number": "2A",
      "max_points": 40,
      "awarded_points": 32.5,
      "clarity_flag": "cukup_terbaca",
      "reasoning_for_student": "Pivot iterasi 1 tepat, namun pembaruan baris Z pada iterasi 2 keliru.",
      "internal_note_for_lecturer": "Cek RHS baris S1 halaman 2."
    }
  ]
}
\`\`\``;

  const parsed = parseRawAIGradingJson(rawAiText);
  const normalized = normalizeAndClampAIGradingResult(parsed, weights);

  assert.equal(normalized.max_possible_score, 100);
  assert.equal(normalized.questions.length, 3);
  // Soal 1 clamped from 45 down to max_points 30
  assert.equal(normalized.questions[0].question_number, "1");
  assert.equal(normalized.questions[0].max_points, 30);
  assert.equal(normalized.questions[0].awarded_points, 30);
  // Soal 2a matched case-insensitively
  assert.equal(normalized.questions[1].question_number, "2a");
  assert.equal(normalized.questions[1].awarded_points, 32.5);
  // Soal 2b was omitted by AI -> safe 0-point placeholder created
  assert.equal(normalized.questions[2].question_number, "2b");
  assert.equal(normalized.questions[2].max_points, 30);
  assert.equal(normalized.questions[2].awarded_points, 0);
  // Total accurately recomputed (30 + 32.5 + 0 = 62.5)
  assert.equal(normalized.total_recommended_score, 62.5);
});

test("buildSafeStudentFeedback membuang catatan internal dosen agar tidak bocor ke mahasiswa", () => {
  const safe = buildSafeStudentFeedback([
    {
      question_number: "1",
      max_points: 30,
      awarded_points: 35,
      reasoning_for_student: "Langkah formulasi sudah tepat.",
      // @ts-expect-error simulating accidental extra internal fields
      internal_note_for_lecturer: "Kunci rahasia: Z = 1400",
      clarity_flag: "jelas",
    },
  ]);

  assert.equal(safe.length, 1);
  assert.equal(safe[0].awarded_points, 30);
  assert.equal("internal_note_for_lecturer" in safe[0], false);
  assert.equal("clarity_flag" in safe[0], false);
});

test("prompts.ts menegakkan aturan anti-bocor kunci jawaban dan menyusun gambar Dokumen A & B", () => {
  assert.match(GRADING_SYSTEM_PROMPT, /DILARANG KERAS/i);
  assert.match(GRADING_SYSTEM_PROMPT, /reasoning_for_student/);
  assert.match(GRADING_SYSTEM_PROMPT, /internal_note_for_lecturer/);

  const messages = buildGradingMessages({
    assignmentTitle: "Tugas 2: Metode Simpleks",
    assignmentInstructions: "Selesaikan dengan tabel iterasi Simpleks.",
    questionWeights: [
      { number: "1", topic: "Formulasi", max_points: 30 },
      { number: "2", topic: "Iterasi", max_points: 70 },
    ],
    maxScore: 100,
    aiGradingPrompt: "Berikan kredit parsial bila kolom pivot benar.",
    answerKeyPages: [
      {
        pageNumber: 1,
        width: 1400,
        height: 1980,
        mimeType: "image/jpeg",
        base64: "AAAA",
        dataUrl: "data:image/jpeg;base64,AAAA",
        byteLength: 4,
      },
    ],
    studentSubmissionPages: [
      {
        pageNumber: 1,
        width: 1400,
        height: 1980,
        mimeType: "image/jpeg",
        base64: "BBBB",
        dataUrl: "data:image/jpeg;base64,BBBB",
        byteLength: 4,
      },
    ],
  });

  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, "system");
  assert.equal(messages[1].role, "user");
  assert.ok(Array.isArray(messages[1].content));
  const imageParts = messages[1].content.filter(
    (part) => part.type === "image_url"
  );
  assert.equal(imageParts.length, 2);
});
