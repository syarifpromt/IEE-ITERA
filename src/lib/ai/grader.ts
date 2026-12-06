import { revalidatePath } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import type {
  AIProviderType,
  AssignmentRow,
  SubmissionRow,
} from "@/types/database";
import { gradeWithNineRouter } from "./ninerouter";
import { renderPdfBufferToJpegImages } from "./pdf-to-images";
import { buildGradingMessages } from "./prompts";
import { calculateTotalMaxScore, type QuestionWeight } from "./schema";

export interface RunAutoGradingOptions {
  preferredProviderOverride?: AIProviderType;
  allowRegradeValidated?: boolean;
}

export interface RunAutoGradingOutcome {
  ok: boolean;
  skipped?: boolean;
  errorMessage?: string;
  submission?: SubmissionRow | null;
}

function safeRevalidate(path: string) {
  try {
    revalidatePath(path);
  } catch {
    // Ignore when executed outside an active Next.js request context (e.g., scripts/tests)
  }
}

function normalizeWeights(raw: unknown): QuestionWeight[] {
  if (!Array.isArray(raw)) return [];
  const normalized: QuestionWeight[] = [];
  for (const item of raw) {
    const rec = item as Record<string, unknown>;
    const num = String(rec?.number ?? "").trim();
    const maxPts = Number(rec?.max_points ?? 0);
    if (!num || !Number.isFinite(maxPts) || maxPts <= 0) continue;
    const topic =
      typeof rec?.topic === "string" && rec.topic.trim()
        ? rec.topic.trim()
        : undefined;
    normalized.push(
      topic
        ? { number: num, topic, max_points: maxPts }
        : { number: num, max_points: maxPts }
    );
  }
  return normalized;
}

/**
 * End-to-end automated multimodal grading orchestrator for a student submission:
 * 1. Fetches private Answer Key PDF (answer-keys) & Student PDF (student-submissions) via Service Role.
 * 2. Converts both PDFs into crisp JPEG base64 images via MuPDF WASM (<= 15 pages, ~1400px, q=82).
 * 3. Sends images + question_weights + ai_grading_prompt to local 9Router (/v1/chat/completions) with auto-fallback.
 * 4. Validates & clamps JSON scores, writing status='ai_graded' (or 'ai_failed' on failure).
 */
export async function runAutoGrading(
  submissionId: string,
  options?: RunAutoGradingOptions
): Promise<RunAutoGradingOutcome> {
  if (!isSupabaseAdminConfigured()) {
    return {
      ok: false,
      errorMessage:
        "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi sehingga evaluasi AI otomatis belum dapat berjalan.",
    };
  }

  const admin = createAdminSupabaseClient();

  const { data: submission, error: subErr } = await admin
    .from("submissions")
    .select("*")
    .eq("id", submissionId)
    .maybeSingle<SubmissionRow>();

  if (subErr || !submission) {
    return {
      ok: false,
      errorMessage: "Data pengumpulan mahasiswa tidak ditemukan.",
    };
  }

  const wasAlreadyValidated = submission.status === "validated";
  if (wasAlreadyValidated && !options?.allowRegradeValidated) {
    return { ok: true, skipped: true, submission };
  }

  const { data: assignment, error: asgErr } = await admin
    .from("assignments")
    .select("*")
    .eq("id", submission.assignment_id)
    .maybeSingle<AssignmentRow>();

  if (asgErr || !assignment) {
    return {
      ok: false,
      errorMessage: "Data tugas terkait tidak ditemukan.",
    };
  }

  const snapshotPdfPath = submission.submission_pdf_path;

  const markFailure = async (message: string): Promise<RunAutoGradingOutcome> => {
    const truncatedMessage = message.slice(0, 900);
    const { data: failedRow } = await admin
      .from("submissions")
      .update({
        status: wasAlreadyValidated ? "validated" : "ai_failed",
        ai_error_message: truncatedMessage,
      })
      .eq("id", submissionId)
      .eq("submission_pdf_path", snapshotPdfPath)
      .select("*")
      .maybeSingle<SubmissionRow>();

    safeRevalidate(`/dosen/kelas/${assignment.class_id}`);
    safeRevalidate(
      `/dosen/kelas/${assignment.class_id}/tugas/${assignment.id}`
    );

    return {
      ok: false,
      errorMessage: truncatedMessage,
      submission: failedRow ?? null,
    };
  };

  try {
    // Mark in-progress without revoking an already published validated status
    if (!wasAlreadyValidated) {
      await admin
        .from("submissions")
        .update({
          status: "grading",
          ai_error_message: null,
        })
        .eq("id", submissionId)
        .eq("submission_pdf_path", snapshotPdfPath);
    }

    const questionWeights = normalizeWeights(assignment.question_weights);
    if (questionWeights.length === 0) {
      return await markFailure(
        "Tugas belum memiliki bobot poin per nomor soal (question_weights) yang valid."
      );
    }

    // Download private Answer Key PDF & Student Submission PDF in parallel
    const [keyDownload, studentDownload] = await Promise.all([
      admin.storage
        .from("answer-keys")
        .download(assignment.answer_key_pdf_path),
      admin.storage
        .from("student-submissions")
        .download(snapshotPdfPath),
    ]);

    if (keyDownload.error || !keyDownload.data) {
      return await markFailure(
        `Gagal mengunduh File Kunci Jawaban: ${keyDownload.error?.message ?? "File tidak ditemukan"}`
      );
    }

    if (studentDownload.error || !studentDownload.data) {
      return await markFailure(
        `Gagal mengunduh File Jawaban Mahasiswa: ${studentDownload.error?.message ?? "File tidak ditemukan"}`
      );
    }

    const [keyBuffer, studentBuffer] = await Promise.all([
      keyDownload.data.arrayBuffer(),
      studentDownload.data.arrayBuffer(),
    ]);

    const maxPagesLimit = Math.max(
      1,
      Math.min(15, Number(assignment.max_pdf_pages || 15))
    );

    const [renderedKey, renderedStudent] = await Promise.all([
      renderPdfBufferToJpegImages(keyBuffer, {
        maxPages: 15,
        targetWidthPx: 1400,
        jpegQuality: 82,
      }),
      renderPdfBufferToJpegImages(studentBuffer, {
        maxPages: maxPagesLimit,
        targetWidthPx: 1400,
        jpegQuality: 82,
      }),
    ]);

    const maxScore =
      Number(assignment.max_score) > 0
        ? Number(assignment.max_score)
        : calculateTotalMaxScore(questionWeights);

    const messages = buildGradingMessages({
      assignmentTitle: assignment.title,
      assignmentInstructions: assignment.instructions,
      questionWeights,
      maxScore,
      aiGradingPrompt: assignment.ai_grading_prompt,
      answerKeyPages: renderedKey.pages,
      studentSubmissionPages: renderedStudent.pages,
    });

    const preferredProvider =
      options?.preferredProviderOverride ?? assignment.preferred_ai_provider;

    const graded = await gradeWithNineRouter({
      messages,
      questionWeights,
      preferredProvider,
      explicitProviderOverride: Boolean(options?.preferredProviderOverride),
    });

    const { data: updatedRow, error: updateErr } = await admin
      .from("submissions")
      .update({
        status: wasAlreadyValidated ? "validated" : "ai_graded",
        ai_provider_used: graded.providerUsed,
        ai_model_name: graded.modelName,
        ai_score: graded.result.total_recommended_score,
        ai_breakdown: graded.result,
        ai_error_message: null,
      })
      .eq("id", submissionId)
      .eq("submission_pdf_path", snapshotPdfPath)
      .select("*")
      .maybeSingle<SubmissionRow>();

    if (updateErr) {
      return await markFailure(
        `Gagal menyimpan draf hasil evaluasi AI ke database: ${updateErr.message}`
      );
    }

    safeRevalidate(`/dosen/kelas/${assignment.class_id}`);
    safeRevalidate(
      `/dosen/kelas/${assignment.class_id}/tugas/${assignment.id}`
    );

    return {
      ok: true,
      submission: updatedRow ?? null,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Terjadi kesalahan tidak terduga saat menjalankan evaluasi AI.";
    return await markFailure(message);
  }
}
