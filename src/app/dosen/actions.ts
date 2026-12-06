"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  buildSafeStudentFeedback,
  calculateTotalMaxScore,
  normalizeQuestionKey,
  QuestionWeightsArraySchema,
  roundScore,
} from "@/lib/ai/schema";
import { generateJoinCode } from "@/lib/classroom/join-code";
import { isSafePdfStoragePath } from "@/lib/security/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  AssignmentRow,
  ClassRow,
  CourseMaterialRow,
  ProfileRow,
  SubmissionRow,
} from "@/types/database";

export interface ClassroomActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string>;
}

const CreateClassSchema = z.object({
  course_code: z
    .string()
    .trim()
    .min(3, "Kode MK minimal 3 karakter (contoh: TI2103).")
    .max(20, "Kode MK maksimal 20 karakter.")
    .transform((v) => v.toUpperCase()),
  course_name: z
    .string()
    .trim()
    .min(3, "Nama mata kuliah minimal 3 karakter.")
    .max(140, "Nama mata kuliah maksimal 140 karakter."),
  class_parallel: z
    .string()
    .trim()
    .min(1, "Kelas paralel wajib diisi (contoh: RA).")
    .max(10, "Kelas paralel maksimal 10 karakter.")
    .transform((v) => v.toUpperCase()),
  academic_year: z
    .string()
    .trim()
    .min(4, "Tahun akademik wajib diisi (contoh: 2026/2027 Ganjil).")
    .max(40, "Tahun akademik maksimal 40 karakter."),
});

const CreateMaterialSchema = z.object({
  class_id: z.string().uuid("ID kelas tidak valid."),
  meeting_number: z.coerce
    .number()
    .int()
    .min(1, "Pertemuan harus antara 1 dan 16.")
    .max(16, "Pertemuan harus antara 1 dan 16."),
  title: z
    .string()
    .trim()
    .min(3, "Judul modul minimal 3 karakter.")
    .max(160, "Judul modul maksimal 160 karakter."),
  description: z
    .string()
    .trim()
    .max(400, "Deskripsi maksimal 400 karakter.")
    .optional()
    .transform((v) => v || null),
  file_pdf_path: z
    .string()
    .trim()
    .min(5, "Path file materi tidak valid."),
});

const CreateAssignmentSchema = z.object({
  id: z.string().uuid("ID tugas tidak valid."),
  class_id: z.string().uuid("ID kelas tidak valid."),
  title: z
    .string()
    .trim()
    .min(3, "Judul tugas minimal 3 karakter.")
    .max(180, "Judul tugas maksimal 180 karakter."),
  instructions: z
    .string()
    .trim()
    .max(2000, "Instruksi maksimal 2000 karakter.")
    .optional()
    .transform((v) => v || null),
  question_pdf_path: z.string().trim().min(5, "File Soal wajib diunggah."),
  answer_key_pdf_path: z
    .string()
    .trim()
    .min(5, "File Kunci Jawaban wajib diunggah."),
  question_weights: QuestionWeightsArraySchema,
  ai_grading_prompt: z
    .string()
    .trim()
    .max(1500, "Instruksi khusus AI maksimal 1500 karakter.")
    .optional()
    .transform((v) => v || null),
  preferred_ai_provider: z.enum(["gemini", "openai"]),
  due_date: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(new Date(val).getTime()), {
      message: "Format tanggal dan jam tenggat tidak valid.",
    }),
  allow_late_submission: z.boolean(),
});

async function requireDosenSession() {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      error: "Konfigurasi Supabase belum diisi pada .env.local.",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false as const,
      error: "Sesi tidak valid. Silakan masuk kembali.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle<Pick<ProfileRow, "id" | "role">>();

  if (!profile || profile.role !== "dosen") {
    return {
      ok: false as const,
      error: "Akses ditolak: fitur ini khusus untuk akun Dosen.",
    };
  }

  return { ok: true as const, supabase, userId: user.id };
}

export async function createClassAction(input: {
  course_code: string;
  course_name: string;
  class_parallel: string;
  academic_year: string;
}): Promise<ClassroomActionResult<ClassRow>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const parsed = CreateClassSchema.safeParse(input);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [k, v] of Object.entries(flat)) {
      if (v && v[0]) fieldErrors[k] = v[0];
    }
    return {
      ok: false,
      message: "Periksa kembali isian formulir pembuatan kelas.",
      fieldErrors,
    };
  }

  // Generate unique 6-char join_code without 0/O/1/I
  // Gunakan admin client bila tersedia agar pengecekan unik tetap mencakup kelas dosen lain
  // meskipun RLS public.classes membatasi SELECT hanya ke kelas terkait.
  const lookupClient = isSupabaseAdminConfigured()
    ? createAdminSupabaseClient()
    : auth.supabase;

  let data: ClassRow | null = null;
  let lastErrorMessage = "Tidak diketahui";

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateJoinCode(6);
    const { data: existing } = await lookupClient
      .from("classes")
      .select("id")
      .eq("join_code", candidate)
      .maybeSingle();

    if (existing) {
      continue;
    }

    const { data: inserted, error } = await auth.supabase
      .from("classes")
      .insert({
        course_code: parsed.data.course_code,
        course_name: parsed.data.course_name,
        class_parallel: parsed.data.class_parallel,
        academic_year: parsed.data.academic_year,
        join_code: candidate,
        lecturer_id: auth.userId,
      })
      .select("*")
      .single<ClassRow>();

    if (!error && inserted) {
      data = inserted;
      break;
    }

    if (error?.code === "23505") {
      // Tabrakan join_code unik — ulangi dengan kode baru
      continue;
    }

    lastErrorMessage = error?.message ?? "Tidak diketahui";
    break;
  }

  if (!data) {
    return {
      ok: false,
      message: `Gagal membuat kelas: ${lastErrorMessage}`,
    };
  }

  revalidatePath("/dosen");
  return {
    ok: true,
    message: `Kelas ${data.course_code} (${data.class_parallel}) berhasil dibuat dengan kode ${data.join_code}.`,
    data,
  };
}

export async function createCourseMaterialAction(input: {
  class_id: string;
  meeting_number: number | string;
  title: string;
  description?: string;
  file_pdf_path: string;
}): Promise<ClassroomActionResult<CourseMaterialRow & { signedUrl: string | null }>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const parsed = CreateMaterialSchema.safeParse(input);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [k, v] of Object.entries(flat)) {
      if (v && v[0]) fieldErrors[k] = v[0];
    }
    return {
      ok: false,
      message: "Data materi kuliah belum lengkap atau tidak valid.",
      fieldErrors,
    };
  }

  if (
    !isSafePdfStoragePath(
      parsed.data.file_pdf_path,
      `${parsed.data.class_id}/`
    )
  ) {
    return {
      ok: false,
      message: "Path penyimpanan file materi tidak sesuai struktur kelas.",
    };
  }

  const { data: cls } = await auth.supabase
    .from("classes")
    .select("id")
    .eq("id", parsed.data.class_id)
    .eq("lecturer_id", auth.userId)
    .maybeSingle();

  if (!cls) {
    return {
      ok: false,
      message: "Anda tidak memiliki izin mengunggah materi pada kelas ini.",
    };
  }

  const { data, error } = await auth.supabase
    .from("course_materials")
    .insert({
      class_id: parsed.data.class_id,
      meeting_number: parsed.data.meeting_number,
      title: parsed.data.title,
      description: parsed.data.description,
      file_pdf_path: parsed.data.file_pdf_path,
      uploaded_by: auth.userId,
    })
    .select("*")
    .single<CourseMaterialRow>();

  if (error || !data) {
    return {
      ok: false,
      message: `Gagal menyimpan materi: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  const { data: signed } = await auth.supabase.storage
    .from("class-materials")
    .createSignedUrl(data.file_pdf_path, 3600);

  revalidatePath(`/dosen/kelas/${parsed.data.class_id}`);
  revalidatePath(`/mahasiswa/kelas/${parsed.data.class_id}`);

  return {
    ok: true,
    message: `Materi Pertemuan ${data.meeting_number} berhasil ditambahkan.`,
    data: {
      ...data,
      signedUrl: signed?.signedUrl ?? null,
    },
  };
}

export async function deleteCourseMaterialAction(
  classId: string,
  materialId: string,
  _clientFilePdfPath?: string
): Promise<ClassroomActionResult> {
  void _clientFilePdfPath;
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const idCheck = z
    .object({
      classId: z.string().uuid("ID kelas tidak valid."),
      materialId: z.string().uuid("ID materi tidak valid."),
    })
    .safeParse({ classId, materialId });

  if (!idCheck.success) {
    return {
      ok: false,
      message: idCheck.error.issues[0]?.message ?? "Parameter hapus tidak valid.",
    };
  }

  const { data: cls } = await auth.supabase
    .from("classes")
    .select("id")
    .eq("id", idCheck.data.classId)
    .eq("lecturer_id", auth.userId)
    .maybeSingle();

  if (!cls) {
    return { ok: false, message: "Akses ditolak untuk kelas ini." };
  }

  // Ambil path file otoritatif dari database (JANGAN pernah mempercayai path dari klien)
  const { data: materialRow } = await auth.supabase
    .from("course_materials")
    .select("id, file_pdf_path")
    .eq("id", idCheck.data.materialId)
    .eq("class_id", idCheck.data.classId)
    .maybeSingle<Pick<CourseMaterialRow, "id" | "file_pdf_path">>();

  if (!materialRow) {
    return { ok: false, message: "Materi kuliah tidak ditemukan pada kelas ini." };
  }

  const { error } = await auth.supabase
    .from("course_materials")
    .delete()
    .eq("id", materialRow.id)
    .eq("class_id", idCheck.data.classId);

  if (error) {
    return {
      ok: false,
      message: `Gagal menghapus materi: ${error.message}`,
    };
  }

  if (
    materialRow.file_pdf_path &&
    isSafePdfStoragePath(materialRow.file_pdf_path, `${idCheck.data.classId}/`)
  ) {
    await auth.supabase.storage
      .from("class-materials")
      .remove([materialRow.file_pdf_path]);
  }

  revalidatePath(`/dosen/kelas/${idCheck.data.classId}`);
  revalidatePath(`/mahasiswa/kelas/${idCheck.data.classId}`);
  return { ok: true, message: "Materi kuliah dan file lampiran telah dihapus." };
}

export async function createAssignmentAction(input: {
  id: string;
  class_id: string;
  title: string;
  instructions?: string;
  question_pdf_path: string;
  answer_key_pdf_path: string;
  question_weights: { number: string; topic?: string; max_points: number }[];
  ai_grading_prompt?: string;
  preferred_ai_provider: "gemini" | "openai";
  due_date: string;
  allow_late_submission: boolean;
}): Promise<ClassroomActionResult<AssignmentRow>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const parsed = CreateAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [k, v] of Object.entries(flat)) {
      if (v && v[0]) fieldErrors[k] = v[0];
    }
    return {
      ok: false,
      message: "Periksa kembali isian formulir tugas dan bobot poin soal.",
      fieldErrors,
    };
  }

  const {
    id,
    class_id,
    title,
    instructions,
    question_pdf_path,
    answer_key_pdf_path,
    question_weights,
    ai_grading_prompt,
    preferred_ai_provider,
    due_date,
    allow_late_submission,
  } = parsed.data;

  if (
    !isSafePdfStoragePath(question_pdf_path, `${class_id}/`) ||
    !isSafePdfStoragePath(answer_key_pdf_path, `${class_id}/`)
  ) {
    return {
      ok: false,
      message: "Path penyimpanan file soal atau kunci jawaban tidak valid.",
    };
  }

  const { data: cls } = await auth.supabase
    .from("classes")
    .select("id")
    .eq("id", class_id)
    .eq("lecturer_id", auth.userId)
    .maybeSingle();

  if (!cls) {
    return {
      ok: false,
      message: "Anda tidak memiliki izin membuat tugas di kelas ini.",
    };
  }

  const maxScore = calculateTotalMaxScore(question_weights);
  if (maxScore <= 0) {
    return {
      ok: false,
      message: "Total skor maksimal dari bobot soal harus lebih dari 0.",
    };
  }

  const { data, error } = await auth.supabase
    .from("assignments")
    .insert({
      id,
      class_id,
      title,
      instructions,
      question_pdf_path,
      answer_key_pdf_path,
      question_weights,
      max_score: maxScore,
      ai_grading_prompt,
      preferred_ai_provider,
      due_date: new Date(due_date).toISOString(),
      allow_late_submission,
      max_pdf_size_mb: 10,
      max_pdf_pages: 15,
    })
    .select("*")
    .single<AssignmentRow>();

  if (error || !data) {
    return {
      ok: false,
      message: `Gagal menerbitkan tugas: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidatePath(`/dosen/kelas/${class_id}`);
  revalidatePath(`/mahasiswa/kelas/${class_id}`);

  return {
    ok: true,
    message: `Tugas "${data.title}" (Total ${maxScore} Poin) berhasil diterbitkan.`,
    data,
  };
}

const ValidateSubmissionGradeSchema = z.object({
  submission_id: z.string().uuid("ID pengumpulan tidak valid."),
  lecturer_note: z
    .string()
    .trim()
    .max(1500, "Catatan umum dosen maksimal 1500 karakter.")
    .optional()
    .transform((v) => v || null),
  questions: z
    .array(
      z.object({
        question_number: z.string().trim().min(1, "Nomor soal tidak valid."),
        awarded_points: z.coerce
          .number()
          .min(0, "Skor soal tidak boleh negatif."),
        reasoning_for_student: z
          .string()
          .trim()
          .min(1, "Alasan penilaian untuk mahasiswa wajib diisi.")
          .max(2000, "Alasan penilaian maksimal 2000 karakter per soal."),
      })
    )
    .min(1, "Minimal satu rincian penilaian soal diperlukan."),
});

export async function validateSubmissionGradeAction(input: {
  submission_id: string;
  lecturer_note?: string;
  questions: Array<{
    question_number: string;
    awarded_points: number;
    reasoning_for_student: string;
  }>;
}): Promise<ClassroomActionResult<SubmissionRow>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const parsed = ValidateSubmissionGradeSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "Periksa kembali skor dan alasan penilaian per soal sebelum validasi.",
    };
  }

  const { submission_id, lecturer_note, questions } = parsed.data;

  const { data: submission } = await auth.supabase
    .from("submissions")
    .select("*")
    .eq("id", submission_id)
    .maybeSingle<SubmissionRow>();

  if (!submission) {
    return { ok: false, message: "Pengumpulan mahasiswa tidak ditemukan." };
  }

  const { data: assignment } = await auth.supabase
    .from("assignments")
    .select("*")
    .eq("id", submission.assignment_id)
    .maybeSingle<AssignmentRow>();

  if (!assignment) {
    return { ok: false, message: "Data tugas terkait tidak ditemukan." };
  }

  const { data: cls } = await auth.supabase
    .from("classes")
    .select("id")
    .eq("id", assignment.class_id)
    .eq("lecturer_id", auth.userId)
    .maybeSingle();

  if (!cls) {
    return {
      ok: false,
      message: "Anda tidak memiliki izin memvalidasi nilai pada kelas ini.",
    };
  }

  const weights = Array.isArray(assignment.question_weights)
    ? assignment.question_weights
    : [];

  if (weights.length === 0) {
    return {
      ok: false,
      message: "Bobot soal pada tugas ini tidak valid.",
    };
  }

  const inputByKey = new Map<
    string,
    { awarded_points: number; reasoning_for_student: string }
  >();
  for (const item of questions) {
    inputByKey.set(normalizeQuestionKey(item.question_number), {
      awarded_points: item.awarded_points,
      reasoning_for_student: item.reasoning_for_student,
    });
  }

  const alignedFeedbackItems: Array<{
    question_number: string;
    max_points: number;
    awarded_points: number;
    reasoning_for_student: string;
  }> = [];

  for (const weight of weights) {
    const entry = inputByKey.get(normalizeQuestionKey(weight.number));
    if (!entry) {
      return {
        ok: false,
        message: `Penilaian untuk Soal ${weight.number} belum lengkap.`,
      };
    }

    const maxPts = roundScore(Number(weight.max_points));
    if (entry.awarded_points < 0 || entry.awarded_points > maxPts) {
      return {
        ok: false,
        message: `Skor Soal ${weight.number} harus berada antara 0 hingga ${maxPts} poin.`,
      };
    }

    alignedFeedbackItems.push({
      question_number: weight.number,
      max_points: maxPts,
      awarded_points: roundScore(entry.awarded_points),
      reasoning_for_student: entry.reasoning_for_student,
    });
  }

  const safeFeedback = buildSafeStudentFeedback(alignedFeedbackItems);
  const finalScore = roundScore(
    safeFeedback.reduce((acc, item) => acc + item.awarded_points, 0)
  );

  const { data: updated, error: updateErr } = await auth.supabase
    .from("submissions")
    .update({
      status: "validated",
      final_score: finalScore,
      student_feedback: safeFeedback,
      lecturer_note,
      validated_by: auth.userId,
      validated_at: new Date().toISOString(),
    })
    .eq("id", submission_id)
    .select("*")
    .single<SubmissionRow>();

  if (updateErr || !updated) {
    return {
      ok: false,
      message: `Gagal menyimpan validasi nilai: ${updateErr?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidatePath(`/dosen/kelas/${assignment.class_id}`);
  revalidatePath(`/dosen/kelas/${assignment.class_id}/tugas/${assignment.id}`);
  revalidatePath(`/mahasiswa/kelas/${assignment.class_id}`);
  revalidatePath(
    `/mahasiswa/kelas/${assignment.class_id}/tugas/${assignment.id}`
  );

  return {
    ok: true,
    message: `Nilai akhir (${finalScore} / ${assignment.max_score}) berhasil divalidasi dan dipublikasikan ke mahasiswa.`,
    data: updated,
  };
}
