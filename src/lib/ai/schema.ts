import { z } from "zod";

export const QuestionWeightSchema = z.object({
  number: z.string().trim().min(1, "Nomor soal wajib diisi."),
  topic: z.string().trim().optional(),
  max_points: z.coerce
    .number()
    .positive("Poin maksimal tiap soal harus lebih dari 0."),
});

export const QuestionWeightsArraySchema = z
  .array(QuestionWeightSchema)
  .min(1, "Minimal harus terdapat 1 nomor soal.")
  .refine(
    (items) => {
      const seen = new Set<string>();
      for (const item of items) {
        const key = item.number.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    },
    { message: "Nomor soal tidak boleh duplikat (misal: 1, 2a, 2b)." }
  );

export const ClarityLevelSchema = z.enum([
  "jelas",
  "cukup_terbaca",
  "sulit_terbaca",
]);

export const AIQuestionGradingItemSchema = z.object({
  question_number: z.string(),
  max_points: z.coerce.number(),
  awarded_points: z.coerce.number().min(0),
  clarity_flag: ClarityLevelSchema,
  reasoning_for_student: z.string(),
  internal_note_for_lecturer: z.string(),
});

export const AIGradingResultSchema = z.object({
  total_recommended_score: z.coerce.number().min(0),
  max_possible_score: z.coerce.number().positive(),
  handwriting_and_image_clarity: ClarityLevelSchema,
  lecturer_summary: z.string(),
  questions: z.array(AIQuestionGradingItemSchema),
});

export const StudentFeedbackItemSchema = z.object({
  question_number: z.string().trim().min(1),
  max_points: z.coerce.number().positive(),
  awarded_points: z.coerce.number().min(0),
  reasoning_for_student: z.string().trim().min(1),
});

export type ClarityLevel = z.infer<typeof ClarityLevelSchema>;
export type QuestionWeight = z.infer<typeof QuestionWeightSchema>;
export type AIQuestionGradingItem = z.infer<typeof AIQuestionGradingItemSchema>;
export type AIGradingResult = z.infer<typeof AIGradingResultSchema>;
export type StudentFeedbackItemValidated = z.infer<
  typeof StudentFeedbackItemSchema
>;

export function roundScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function calculateTotalMaxScore(
  weights: { max_points: number }[]
): number {
  const sum = weights.reduce((acc, item) => {
    const val = Number(item.max_points);
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
  return roundScore(sum);
}

/**
 * Strips markdown ```json ... ``` fences and any accidental preamble/postscript
 * surrounding the outermost JSON object returned by Vision models via 9Router.
 */
export function stripMarkdownJsonFence(rawText: string): string {
  const withoutBom = rawText.replace(/^\uFEFF/, "").trim();
  if (!withoutBom) return "";

  const fencedMatch = withoutBom.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  const candidate = (fencedMatch ? fencedMatch[1] : withoutBom).trim();

  if (candidate.startsWith("{") && candidate.endsWith("}")) {
    return candidate;
  }

  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1).trim();
  }

  return candidate;
}

/**
 * Parses and validates raw text from 9Router against AIGradingResultSchema.
 */
export function parseRawAIGradingJson(rawText: string): AIGradingResult {
  const cleaned = stripMarkdownJsonFence(rawText);
  if (!cleaned) {
    throw new Error("Respons AI kosong sehingga tidak dapat diproses.");
  }

  let parsedUnknown: unknown;
  try {
    parsedUnknown = JSON.parse(cleaned);
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Format JSON rusak";
    throw new Error(`Output AI bukan JSON valid: ${detail}`);
  }

  const validated = AIGradingResultSchema.safeParse(parsedUnknown);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    const path = firstIssue?.path?.join(".") || "root";
    throw new Error(
      `Struktur JSON AI tidak sesuai kontrak skema (${path}: ${firstIssue?.message ?? "invalid"}).`
    );
  }

  return validated.data;
}

/**
 * Normalizes question identifiers such as "Soal 2a.", "No. 2a", "2A)" -> "2a".
 */
export function normalizeQuestionKey(rawNumber: string): string {
  return rawNumber
    .trim()
    .toLowerCase()
    .replace(/^(?:soal|nomor|no\.?|#)\s*/i, "")
    .replace(/[\)\.\:\s]+$/g, "")
    .trim();
}

/**
 * Enforces deterministic alignment between AI output and the lecturer's
 * authoritative question_weights:
 * - Preserves exact lecturer question order & max_points.
 * - Clamps every awarded_points into [0, max_points].
 * - Fills safe 0-point placeholders for any omitted question.
 * - Recomputes total_recommended_score & max_possible_score accurately.
 */
export function normalizeAndClampAIGradingResult(
  raw: AIGradingResult,
  weights: QuestionWeight[]
): AIGradingResult {
  const aiByKey = new Map<string, AIQuestionGradingItem>();
  for (const item of raw.questions) {
    const key = normalizeQuestionKey(item.question_number);
    if (key && !aiByKey.has(key)) {
      aiByKey.set(key, item);
    }
  }

  const normalizedQuestions: AIQuestionGradingItem[] = weights.map((weight) => {
    const key = normalizeQuestionKey(weight.number);
    const matched = aiByKey.get(key);
    const maxPts = roundScore(Math.max(0, Number(weight.max_points)));

    if (!matched) {
      return {
        question_number: weight.number,
        max_points: maxPts,
        awarded_points: 0,
        clarity_flag: raw.handwriting_and_image_clarity,
        reasoning_for_student:
          "Jawaban untuk nomor soal ini belum terdeteksi secara jelas pada file jawaban yang diunggah. Mohon menunggu peninjauan langsung dari dosen pengampu.",
        internal_note_for_lecturer:
          "AI tidak menemukan nomor soal ini pada respons JSON atau lembar jawaban mahasiswa; silakan cek manual.",
      };
    }

    const clampedAwarded = roundScore(
      Math.max(
        0,
        Math.min(
          maxPts,
          Number.isFinite(matched.awarded_points) ? matched.awarded_points : 0
        )
      )
    );

    return {
      question_number: weight.number,
      max_points: maxPts,
      awarded_points: clampedAwarded,
      clarity_flag: matched.clarity_flag,
      reasoning_for_student:
        matched.reasoning_for_student.trim() ||
        "Penilaian langkah pengerjaan telah ditinjau berdasarkan rubrik tugas.",
      internal_note_for_lecturer:
        matched.internal_note_for_lecturer.trim() ||
        "Tidak ada catatan internal tambahan dari AI.",
    };
  });

  const maxPossibleScore = calculateTotalMaxScore(weights);
  const totalRecommendedScore = roundScore(
    normalizedQuestions.reduce((acc, q) => acc + q.awarded_points, 0)
  );

  return {
    total_recommended_score: Math.min(totalRecommendedScore, maxPossibleScore),
    max_possible_score: maxPossibleScore,
    handwriting_and_image_clarity: raw.handwriting_and_image_clarity,
    lecturer_summary:
      raw.lecturer_summary.trim() ||
      "Draf penilaian otomatis AI siap ditinjau dan divalidasi oleh dosen pengampu.",
    questions: normalizedQuestions,
  };
}

/**
 * Strips lecturer-only fields so only student-safe fields are stored into
 * submissions.student_feedback upon validation.
 */
export function buildSafeStudentFeedback(
  items: Array<{
    question_number: string;
    max_points: number;
    awarded_points: number;
    reasoning_for_student: string;
  }>
): StudentFeedbackItemValidated[] {
  return items.map((item) => ({
    question_number: item.question_number.trim(),
    max_points: roundScore(item.max_points),
    awarded_points: roundScore(
      Math.max(0, Math.min(item.max_points, item.awarded_points))
    ),
    reasoning_for_student: item.reasoning_for_student.trim(),
  }));
}
