import { revalidatePath } from "next/cache";
import { after, NextResponse } from "next/server";
import { z } from "zod";
import { runAutoGrading } from "@/lib/ai/grader";
import { isSafePdfStoragePath } from "@/lib/security/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";

export const maxDuration = 60;

const SubmitPayloadSchema = z.object({
  assignmentId: z.string().uuid("ID tugas tidak valid."),
  submissionPdfPath: z
    .string()
    .trim()
    .min(5, "Path file pengumpulan tidak valid.")
    .refine((p) => isSafePdfStoragePath(p), "Path atau format file pengumpulan tidak valid."),
  pdfPageCount: z.coerce
    .number()
    .int()
    .min(1, "Jumlah halaman minimal 1.")
    .max(15, "Jumlah halaman maksimal 15 halaman."),
  fileSizeBytes: z.coerce
    .number()
    .int()
    .min(1, "Ukuran berkas tidak valid.")
    .max(10 * 1024 * 1024, "Ukuran berkas maksimal 10 MB."),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase (termasuk SUPABASE_SERVICE_ROLE_KEY) belum dikonfigurasi pada .env.local.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = SubmitPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Data pengumpulan tidak memenuhi syarat validasi.",
      },
      { status: 400 }
    );
  }

  const { assignmentId, submissionPdfPath, pdfPageCount, fileSizeBytes } =
    parsed.data;

  // 1. Authenticate caller via SSR session cookie
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk mengumpulkan tugas." },
      { status: 401 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle<Pick<ProfileRow, "id" | "role">>();

  if (!profile || profile.role !== "mahasiswa") {
    return NextResponse.json(
      { error: "Hanya akun Mahasiswa yang dapat mengumpulkan jawaban tugas." },
      { status: 403 }
    );
  }

  // 2. Enforce strict ownership prefix {assignment_id}/{student_id}/{filename}.pdf
  const expectedPrefix = `${assignmentId}/${user.id}/`;
  const relativeFileName = submissionPdfPath.startsWith(expectedPrefix)
    ? submissionPdfPath.slice(expectedPrefix.length)
    : "";
  if (
    !isSafePdfStoragePath(submissionPdfPath, expectedPrefix) ||
    !relativeFileName ||
    relativeFileName.includes("/")
  ) {
    return NextResponse.json(
      { error: "Path penyimpanan file jawaban tidak sesuai identitas akun Anda." },
      { status: 403 }
    );
  }

  // 3. Privileged Service Role verification & atomic upsert into public.submissions
  const admin = createAdminSupabaseClient();

  const { data: assignment, error: asgErr } = await admin
    .from("assignments")
    .select(
      "id, class_id, due_date, allow_late_submission, max_pdf_size_mb, max_pdf_pages"
    )
    .eq("id", assignmentId)
    .maybeSingle<{
      id: string;
      class_id: string;
      due_date: string;
      allow_late_submission: boolean;
      max_pdf_size_mb: number;
      max_pdf_pages: number;
    }>();

  if (asgErr || !assignment) {
    return NextResponse.json(
      { error: "Tugas tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: membership } = await admin
    .from("class_members")
    .select("id")
    .eq("class_id", assignment.class_id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { error: "Anda tidak terdaftar sebagai anggota kelas untuk tugas ini." },
      { status: 403 }
    );
  }

  // 4. Verifikasi eksistensi & metadata file langsung pada bucket Storage (jangan hanya percaya body klien)
  const folderPath = `${assignmentId}/${user.id}`;
  const { data: listedFiles, error: listErr } = await admin.storage
    .from("student-submissions")
    .list(folderPath, {
      limit: 100,
      search: relativeFileName,
    });

  const storedObject = (listedFiles ?? []).find(
    (entry) => entry.name === relativeFileName
  );

  if (listErr || !storedObject) {
    return NextResponse.json(
      {
        error:
          "Berkas jawaban belum ditemukan di penyimpanan. Mohon unggah ulang file Anda.",
      },
      { status: 400 }
    );
  }

  const storedMime =
    typeof storedObject.metadata?.mimetype === "string"
      ? storedObject.metadata.mimetype.toLowerCase()
      : null;
  if (storedMime && storedMime !== "application/pdf") {
    await admin.storage.from("student-submissions").remove([submissionPdfPath]);
    return NextResponse.json(
      { error: "Format berkas yang diunggah tidak sesuai ketentuan dokumen." },
      { status: 400 }
    );
  }

  const authoritativeFileSizeBytes =
    typeof storedObject.metadata?.size === "number" &&
    storedObject.metadata.size > 0
      ? storedObject.metadata.size
      : fileSizeBytes;

  // Enforce per-assignment PDF limits using authoritative Storage size
  const maxAllowedBytes = assignment.max_pdf_size_mb * 1024 * 1024;
  if (authoritativeFileSizeBytes > maxAllowedBytes) {
    await admin.storage.from("student-submissions").remove([submissionPdfPath]);
    return NextResponse.json(
      {
        error: `Ukuran file melebihi batas maksimal tugas (${assignment.max_pdf_size_mb} MB).`,
      },
      { status: 400 }
    );
  }

  if (pdfPageCount > assignment.max_pdf_pages) {
    await admin.storage.from("student-submissions").remove([submissionPdfPath]);
    return NextResponse.json(
      {
        error: `Jumlah halaman file (${pdfPageCount}) melebihi batas maksimal tugas (${assignment.max_pdf_pages} halaman).`,
      },
      { status: 400 }
    );
  }

  // Check existing submission to enforce non-validated resubmission rule
  const { data: existingSubmission } = await admin
    .from("submissions")
    .select("id, status, submission_pdf_path")
    .eq("assignment_id", assignmentId)
    .eq("student_id", user.id)
    .maybeSingle<{
      id: string;
      status: string;
      submission_pdf_path: string;
    }>();

  if (existingSubmission?.status === "validated") {
    if (existingSubmission.submission_pdf_path !== submissionPdfPath) {
      await admin.storage
        .from("student-submissions")
        .remove([submissionPdfPath]);
    }
    return NextResponse.json(
      {
        error:
          "Nilai tugas ini telah divalidasi dosen sehingga berkas jawaban tidak dapat diganti lagi.",
      },
      { status: 403 }
    );
  }

  // Evaluate deadline & allow_late_submission policy on server clock
  const now = new Date();
  const isLate = now.getTime() > new Date(assignment.due_date).getTime();

  if (isLate && !assignment.allow_late_submission) {
    await admin.storage.from("student-submissions").remove([submissionPdfPath]);
    return NextResponse.json(
      {
        error:
          "Tenggat pengumpulan telah berakhir dan tugas ini mengunci unggahan otomatis.",
      },
      { status: 403 }
    );
  }

  const { data: savedSubmission, error: upsertErr } = await admin
    .from("submissions")
    .upsert(
      {
        assignment_id: assignmentId,
        student_id: user.id,
        submission_pdf_path: submissionPdfPath,
        pdf_page_count: pdfPageCount,
        file_size_bytes: authoritativeFileSizeBytes,
        is_late: isLate,
        status: "grading",
        ai_provider_used: null,
        ai_model_name: null,
        ai_score: null,
        ai_breakdown: null,
        ai_error_message: null,
        submitted_at: now.toISOString(),
      },
      { onConflict: "assignment_id,student_id" }
    )
    .select(
      "id, assignment_id, student_id, submission_pdf_path, pdf_page_count, file_size_bytes, is_late, status, submitted_at, updated_at"
    )
    .single();

  if (upsertErr || !savedSubmission) {
    await admin.storage.from("student-submissions").remove([submissionPdfPath]);
    return NextResponse.json(
      {
        error: `Gagal mencatat pengumpulan tugas: ${upsertErr?.message ?? "Tidak diketahui"}`,
      },
      { status: 500 }
    );
  }

  // Clean up superseded PDF file on resubmission
  if (
    existingSubmission?.submission_pdf_path &&
    existingSubmission.submission_pdf_path !== submissionPdfPath
  ) {
    await admin.storage
      .from("student-submissions")
      .remove([existingSubmission.submission_pdf_path]);
  }

  const { data: signed } = await admin.storage
    .from("student-submissions")
    .createSignedUrl(savedSubmission.submission_pdf_path, 3600);

  revalidatePath(`/mahasiswa/kelas/${assignment.class_id}`);
  revalidatePath(
    `/mahasiswa/kelas/${assignment.class_id}/tugas/${assignmentId}`
  );
  revalidatePath(`/dosen/kelas/${assignment.class_id}`);
  revalidatePath(`/dosen/kelas/${assignment.class_id}/tugas/${assignmentId}`);

  // Trigger automated multimodal AI grading asynchronously without blocking student UI response
  after(async () => {
    await runAutoGrading(savedSubmission.id);
  });

  return NextResponse.json({
    ok: true,
    message: isLate
      ? "File jawaban berhasil dikumpulkan (dengan label Terlambat) dan masuk antrean evaluasi."
      : "File jawaban berhasil dikumpulkan tepat waktu dan masuk antrean evaluasi.",
    submission: {
      ...savedSubmission,
      final_score: null,
      student_feedback: null,
      lecturer_note: null,
      validated_at: null,
    },
    signedSubmissionUrl: signed?.signedUrl ?? null,
  });
}
