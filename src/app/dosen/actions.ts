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
import {
  isSameLecturerIdentity,
  splitLecturerTeamNames,
} from "@/lib/classroom/team-teaching";
import { makeCourseParallelKey } from "@/lib/academic/personal-schedule";
import { EXAM_MODES, SEED_ACADEMIC_SCHEDULES } from "@/lib/academic/seed-data";
import { isSafePdfStoragePath } from "@/lib/security/validation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  AcademicScheduleRow,
  AssignmentRow,
  ClassRow,
  ClassTeachingLecturerItem,
  CourseMaterialRow,
  ExamMode,
  ExamScheduleRow,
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
    .select("id, full_name, nim_nip, email, role, is_prodi_admin")
    .eq("id", user.id)
    .maybeSingle<
      Pick<
        ProfileRow,
        "id" | "full_name" | "nim_nip" | "email" | "role" | "is_prodi_admin"
      >
    >();

  if (!profile || profile.role !== "dosen") {
    return {
      ok: false as const,
      error: "Akses ditolak: fitur ini khusus untuk akun Dosen.",
    };
  }

  const dataClient = isSupabaseAdminConfigured()
    ? createAdminSupabaseClient()
    : supabase;

  return {
    ok: true as const,
    supabase,
    dataClient,
    userId: user.id,
    fullName: profile.full_name,
    nimNip: profile.nim_nip,
    email: profile.email,
    isProdiAdmin: Boolean(profile.is_prodi_admin),
  };
}

function isMissingMigrationError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

/**
 * Memeriksa apakah Dosen merupakan anggota Tim Pengampu kelas (pembuat kelas,
 * terdaftar di class_lecturers, atau namanya tercantum di Jadwal Resmi Prodi)
 * ATAU merupakan Pengelola Prodi — digunakan untuk pengaman aksi destruktif.
 */
async function checkTeachingTeamOrProdiAdmin(
  auth: Extract<Awaited<ReturnType<typeof requireDosenSession>>, { ok: true }>,
  classId: string
): Promise<{
  exists: boolean;
  allowed: boolean;
  cls: ClassRow | null;
}> {
  const { data: cls } = await auth.dataClient
    .from("classes")
    .select("*")
    .eq("id", classId)
    .maybeSingle<ClassRow>();

  if (!cls) {
    return { exists: false, allowed: false, cls: null };
  }

  if (auth.isProdiAdmin || cls.lecturer_id === auth.userId) {
    return { exists: true, allowed: true, cls };
  }

  const { data: coRow, error: coErr } = await auth.dataClient
    .from("class_lecturers")
    .select("id")
    .eq("class_id", classId)
    .eq("lecturer_id", auth.userId)
    .maybeSingle();

  if (!coErr && coRow) {
    return { exists: true, allowed: true, cls };
  }

  // Fallback pencocokan nama pada Jadwal Resmi Prodi
  const { data: schRows } = await auth.dataClient
    .from("academic_schedules")
    .select("course_code, class_parallel, lecturer_name");

  const schedules =
    schRows && schRows.length > 0
      ? (schRows as Pick<
          AcademicScheduleRow,
          "course_code" | "class_parallel" | "lecturer_name"
        >[])
      : SEED_ACADEMIC_SCHEDULES;

  const targetKey = makeCourseParallelKey(cls.course_code, cls.class_parallel);
  const matchedBySchedule = schedules.some(
    (s) =>
      makeCourseParallelKey(s.course_code, s.class_parallel) === targetKey &&
      splitLecturerTeamNames(s.lecturer_name).some((name) =>
        isSameLecturerIdentity(name, auth.fullName)
      )
  );

  return { exists: true, allowed: matchedBySchedule, cls };
}

export async function createLecturerStorageUploadTokenAction(input: {
  bucket: "class-materials" | "answer-keys";
  class_id: string;
  storage_path: string;
}): Promise<ClassroomActionResult<{ path: string; token: string }>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const schema = z.object({
    bucket: z.enum(["class-materials", "answer-keys"]),
    class_id: z.string().uuid("ID kelas tidak valid."),
    storage_path: z.string().trim().min(5, "Path penyimpanan tidak valid."),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Parameter unggah tidak valid.",
    };
  }

  if (
    !isSafePdfStoragePath(
      parsed.data.storage_path,
      `${parsed.data.class_id}/`
    )
  ) {
    return {
      ok: false,
      message: "Path penyimpanan file tidak sesuai struktur kelas.",
    };
  }

  const { data: cls } = await auth.dataClient
    .from("classes")
    .select("id")
    .eq("id", parsed.data.class_id)
    .maybeSingle();

  if (!cls) {
    return { ok: false, message: "Ruang kelas tidak ditemukan." };
  }

  const { data, error } = await auth.dataClient.storage
    .from(parsed.data.bucket)
    .createSignedUploadUrl(parsed.data.storage_path);

  if (error || !data?.token) {
    return {
      ok: false,
      message: `Gagal menyiapkan izin unggah file: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  return {
    ok: true,
    message: "Token unggah siap.",
    data: {
      path: data.path,
      token: data.token,
    },
  };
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

  let data: ClassRow | null = null;
  let lastErrorMessage = "Tidak diketahui";

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateJoinCode(6);
    const { data: existing } = await auth.dataClient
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

  // Daftarkan pembuat kelas sebagai 'koordinator' & rekan dosen dari Jadwal Resmi Prodi (bila tabel 008 tersedia)
  const teamInserts: {
    class_id: string;
    lecturer_id: string;
    role_label: "koordinator" | "pengajar";
  }[] = [
    {
      class_id: data.id,
      lecturer_id: auth.userId,
      role_label: "koordinator",
    },
  ];

  const [{ data: schRows }, { data: dosenProfiles }] = await Promise.all([
    auth.dataClient
      .from("academic_schedules")
      .select("course_code, class_parallel, lecturer_name"),
    auth.dataClient
      .from("profiles")
      .select("id, full_name")
      .eq("role", "dosen"),
  ]);

  const schedules =
    schRows && schRows.length > 0
      ? (schRows as Pick<
          AcademicScheduleRow,
          "course_code" | "class_parallel" | "lecturer_name"
        >[])
      : SEED_ACADEMIC_SCHEDULES;

  const targetKey = makeCourseParallelKey(data.course_code, data.class_parallel);
  const matchingSchedules = schedules.filter(
    (s) => makeCourseParallelKey(s.course_code, s.class_parallel) === targetKey
  );

  for (const sch of matchingSchedules) {
    for (const schedName of splitLecturerTeamNames(sch.lecturer_name)) {
      const matched = ((dosenProfiles ?? []) as Pick<
        ProfileRow,
        "id" | "full_name"
      >[]).find(
        (p) =>
          p.id !== auth.userId && isSameLecturerIdentity(p.full_name, schedName)
      );
      if (
        matched &&
        !teamInserts.some((item) => item.lecturer_id === matched.id)
      ) {
        teamInserts.push({
          class_id: data.id,
          lecturer_id: matched.id,
          role_label: "pengajar",
        });
      }
    }
  }

  await auth.dataClient
    .from("class_lecturers")
    .upsert(teamInserts, { onConflict: "class_id,lecturer_id" });

  revalidatePath("/dosen");
  revalidatePath("/dosen/jadwal");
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
}): Promise<
  ClassroomActionResult<
    CourseMaterialRow & {
      signedUrl: string | null;
      uploadedByName: string;
    }
  >
> {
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

  // Setiap akun Dosen di Prodi diizinkan mengunggah modul perkuliahan
  const { data: cls } = await auth.dataClient
    .from("classes")
    .select("id")
    .eq("id", parsed.data.class_id)
    .maybeSingle();

  if (!cls) {
    return {
      ok: false,
      message: "Ruang kelas tidak ditemukan.",
    };
  }

  const { data, error } = await auth.dataClient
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

  const { data: signed } = await auth.dataClient.storage
    .from("class-materials")
    .createSignedUrl(data.file_pdf_path, 3600);

  revalidatePath(`/dosen/kelas/${parsed.data.class_id}`);
  revalidatePath(`/mahasiswa/kelas/${parsed.data.class_id}`);

  return {
    ok: true,
    message: `Materi Pertemuan ${data.meeting_number} berhasil ditambahkan oleh ${auth.fullName}.`,
    data: {
      ...data,
      signedUrl: signed?.signedUrl ?? null,
      uploadedByName: auth.fullName,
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
      message:
        idCheck.error.issues[0]?.message ?? "Parameter hapus tidak valid.",
    };
  }

  const perm = await checkTeachingTeamOrProdiAdmin(auth, idCheck.data.classId);
  if (!perm.exists) {
    return { ok: false, message: "Ruang kelas tidak ditemukan." };
  }
  if (!perm.allowed) {
    return {
      ok: false,
      message:
        "Aksi dibatasi: hanya Tim Dosen Pengampu kelas ini atau Pengelola Prodi yang dapat menghapus modul.",
    };
  }

  const { data: materialRow } = await auth.dataClient
    .from("course_materials")
    .select("id, file_pdf_path")
    .eq("id", idCheck.data.materialId)
    .eq("class_id", idCheck.data.classId)
    .maybeSingle<Pick<CourseMaterialRow, "id" | "file_pdf_path">>();

  if (!materialRow) {
    return {
      ok: false,
      message: "Materi kuliah tidak ditemukan pada kelas ini.",
    };
  }

  const { error } = await auth.dataClient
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
    await auth.dataClient.storage
      .from("class-materials")
      .remove([materialRow.file_pdf_path]);
  }

  revalidatePath(`/dosen/kelas/${idCheck.data.classId}`);
  revalidatePath(`/mahasiswa/kelas/${idCheck.data.classId}`);
  return {
    ok: true,
    message: "Materi kuliah dan file lampiran telah dihapus.",
  };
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

  const { data: cls } = await auth.dataClient
    .from("classes")
    .select("id")
    .eq("id", class_id)
    .maybeSingle();

  if (!cls) {
    return {
      ok: false,
      message: "Ruang kelas tidak ditemukan.",
    };
  }

  const maxScore = calculateTotalMaxScore(question_weights);
  if (maxScore <= 0) {
    return {
      ok: false,
      message: "Total skor maksimal dari bobot soal harus lebih dari 0.",
    };
  }

  const { data, error } = await auth.dataClient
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
}): Promise<
  ClassroomActionResult<SubmissionRow & { validated_by_name: string }>
> {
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

  const { data: submission } = await auth.dataClient
    .from("submissions")
    .select("*")
    .eq("id", submission_id)
    .maybeSingle<SubmissionRow>();

  if (!submission) {
    return { ok: false, message: "Pengumpulan mahasiswa tidak ditemukan." };
  }

  const { data: assignment } = await auth.dataClient
    .from("assignments")
    .select("*")
    .eq("id", submission.assignment_id)
    .maybeSingle<AssignmentRow>();

  if (!assignment) {
    return { ok: false, message: "Data tugas terkait tidak ditemukan." };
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

  const { data: updated, error: updateErr } = await auth.dataClient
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
    message: `Nilai akhir (${finalScore} / ${assignment.max_score}) berhasil divalidasi oleh ${auth.fullName} dan dipublikasikan ke mahasiswa.`,
    data: {
      ...updated,
      validated_by_name: auth.fullName,
    },
  };
}

// ============================================================================
// Pengelolaan Anggota Kelas & Tim Dosen Pengampu (Team Teaching)
// ============================================================================

export async function addOrJoinClassLecturerAction(input: {
  class_id: string;
  target_lecturer_id?: string;
}): Promise<ClassroomActionResult<ClassTeachingLecturerItem>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const schema = z.object({
    class_id: z.string().uuid("ID kelas tidak valid."),
    target_lecturer_id: z.string().uuid("ID dosen tidak valid.").optional(),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ?? "Parameter tim dosen tidak valid.",
    };
  }

  const targetId = parsed.data.target_lecturer_id ?? auth.userId;
  const isSelfJoin = targetId === auth.userId;

  const perm = await checkTeachingTeamOrProdiAdmin(auth, parsed.data.class_id);
  if (!perm.exists || !perm.cls) {
    return { ok: false, message: "Ruang kelas tidak ditemukan." };
  }

  if (!isSelfJoin && !perm.allowed) {
    return {
      ok: false,
      message:
        "Hanya anggota Tim Dosen Pengampu kelas ini atau Pengelola Prodi yang dapat menambahkan rekan dosen lain.",
    };
  }

  const { data: targetProfile } = await auth.dataClient
    .from("profiles")
    .select("id, full_name, nim_nip, email, role")
    .eq("id", targetId)
    .maybeSingle<
      Pick<ProfileRow, "id" | "full_name" | "nim_nip" | "email" | "role">
    >();

  if (!targetProfile || targetProfile.role !== "dosen") {
    return {
      ok: false,
      message: "Akun tujuan bukan merupakan Dosen terdaftar.",
    };
  }

  const roleLabel =
    perm.cls.lecturer_id === targetProfile.id ? "koordinator" : "pengajar";

  const { error } = await auth.dataClient.from("class_lecturers").upsert(
    {
      class_id: parsed.data.class_id,
      lecturer_id: targetProfile.id,
      role_label: roleLabel,
    },
    { onConflict: "class_id,lecturer_id" }
  );

  if (error) {
    if (isMissingMigrationError(error)) {
      return {
        ok: false,
        message:
          "Tabel class_lecturers belum tersedia di Supabase. Jalankan migrasi supabase/migrations/008_team_teaching_and_class_roster.sql di SQL Editor terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal memperbarui tim dosen: ${error.message}`,
    };
  }

  revalidatePath("/dosen");
  revalidatePath("/dosen/jadwal");
  revalidatePath(`/dosen/kelas/${parsed.data.class_id}`);
  revalidatePath(`/mahasiswa/kelas/${parsed.data.class_id}`);

  return {
    ok: true,
    message: isSelfJoin
      ? `Anda (${targetProfile.full_name}) kini terdaftar dalam Tim Dosen Pengampu kelas ini.`
      : `${targetProfile.full_name} berhasil ditambahkan ke Tim Dosen Pengampu.`,
    data: {
      id: targetProfile.id,
      full_name: targetProfile.full_name,
      nim_nip: targetProfile.nim_nip,
      email: targetProfile.email,
      role_label: roleLabel,
      isPrimaryCreator: perm.cls.lecturer_id === targetProfile.id,
      isRegisteredAccount: true,
    },
  };
}

export async function removeClassLecturerAction(input: {
  class_id: string;
  target_lecturer_id: string;
}): Promise<ClassroomActionResult> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const schema = z.object({
    class_id: z.string().uuid("ID kelas tidak valid."),
    target_lecturer_id: z.string().uuid("ID dosen tidak valid."),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Parameter tidak valid.",
    };
  }

  const perm = await checkTeachingTeamOrProdiAdmin(auth, parsed.data.class_id);
  if (!perm.exists || !perm.cls) {
    return { ok: false, message: "Ruang kelas tidak ditemukan." };
  }

  if (perm.cls.lecturer_id === parsed.data.target_lecturer_id) {
    return {
      ok: false,
      message:
        "Dosen Koordinator pembuat kelas utama tidak dapat dihapus dari tim pengampu.",
    };
  }

  const isSelfLeave = parsed.data.target_lecturer_id === auth.userId;
  if (!isSelfLeave && !perm.allowed) {
    return {
      ok: false,
      message:
        "Aksi dibatasi: hanya Tim Dosen Pengampu kelas ini atau Pengelola Prodi yang dapat mengubah daftar pengajar.",
    };
  }

  const { error } = await auth.dataClient
    .from("class_lecturers")
    .delete()
    .eq("class_id", parsed.data.class_id)
    .eq("lecturer_id", parsed.data.target_lecturer_id);

  if (error) {
    if (isMissingMigrationError(error)) {
      return {
        ok: false,
        message:
          "Tabel class_lecturers belum dimigrasi. Jalankan 008_team_teaching_and_class_roster.sql terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal mengeluarkan dosen dari tim pengampu: ${error.message}`,
    };
  }

  revalidatePath("/dosen");
  revalidatePath("/dosen/jadwal");
  revalidatePath(`/dosen/kelas/${parsed.data.class_id}`);
  revalidatePath(`/mahasiswa/kelas/${parsed.data.class_id}`);

  return {
    ok: true,
    message: isSelfLeave
      ? "Anda telah keluar dari daftar Tim Dosen Pengampu kelas ini."
      : "Rekan dosen telah dihapus dari Tim Dosen Pengampu kelas ini.",
  };
}

export async function removeClassStudentMemberAction(input: {
  class_id: string;
  student_id: string;
}): Promise<ClassroomActionResult> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const schema = z.object({
    class_id: z.string().uuid("ID kelas tidak valid."),
    student_id: z.string().uuid("ID mahasiswa tidak valid."),
  });

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Parameter tidak valid.",
    };
  }

  const perm = await checkTeachingTeamOrProdiAdmin(auth, parsed.data.class_id);
  if (!perm.exists) {
    return { ok: false, message: "Ruang kelas tidak ditemukan." };
  }
  if (!perm.allowed) {
    return {
      ok: false,
      message:
        "Aksi dibatasi: hanya Tim Dosen Pengampu kelas ini atau Pengelola Prodi yang dapat mengeluarkan mahasiswa.",
    };
  }

  const { error } = await auth.dataClient
    .from("class_members")
    .delete()
    .eq("class_id", parsed.data.class_id)
    .eq("student_id", parsed.data.student_id);

  if (error) {
    return {
      ok: false,
      message: `Gagal mengeluarkan mahasiswa dari kelas: ${error.message}`,
    };
  }

  revalidatePath("/dosen");
  revalidatePath(`/dosen/kelas/${parsed.data.class_id}`);
  revalidatePath("/mahasiswa");
  revalidatePath(`/mahasiswa/kelas/${parsed.data.class_id}`);

  return {
    ok: true,
    message: "Mahasiswa berhasil dikeluarkan dari daftar anggota kelas.",
  };
}

const LecturerExamNotesSchema = z.object({
  exam_id: z.string().uuid("ID jadwal ujian tidak valid."),
  exam_mode: z.enum(EXAM_MODES as [ExamMode, ...ExamMode[]], {
    message: "Pilih sifat ujian yang valid.",
  }),
  notes: z
    .string()
    .trim()
    .max(400, "Catatan ketentuan soal maksimal 400 karakter.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

/**
 * Seluruh Dosen di Prodi dapat melengkapi Sifat Ujian (exam_mode) dan
 * Catatan Ketentuan Soal (notes) pada jadwal UTS/UAS resmi Prodi
 * (tanggal, jam, dan ruangan tetap dikunci di Pengelola Prodi).
 */
export async function updateLecturerExamNotesAction(input: {
  exam_id: string;
  exam_mode: ExamMode;
  notes?: string;
}): Promise<ClassroomActionResult<ExamScheduleRow>> {
  const auth = await requireDosenSession();
  if (!auth.ok) return { ok: false, message: auth.error };

  const parsed = LecturerExamNotesSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "Data sifat atau catatan ujian tidak valid.",
    };
  }

  const { data: examRow, error: fetchErr } = await auth.dataClient
    .from("exam_schedules")
    .select("id, exam_type, course_code, class_parallel")
    .eq("id", parsed.data.exam_id)
    .maybeSingle<
      Pick<
        ExamScheduleRow,
        "id" | "exam_type" | "course_code" | "class_parallel"
      >
    >();

  if (fetchErr && isMissingMigrationError(fetchErr)) {
    return {
      ok: false,
      message:
        "Jadwal ujian resmi belum diterbitkan ke database oleh Pengelola Prodi.",
    };
  }

  if (!examRow) {
    return {
      ok: false,
      message:
        "Jadwal ujian belum diterbitkan di database oleh Pengelola Prodi.",
    };
  }

  const { data: updated, error } = await auth.dataClient
    .from("exam_schedules")
    .update({
      exam_mode: parsed.data.exam_mode,
      notes: parsed.data.notes,
      updated_by: auth.userId,
    })
    .eq("id", examRow.id)
    .select("*")
    .single<ExamScheduleRow>();

  if (error || !updated) {
    return {
      ok: false,
      message: `Gagal memperbarui ketentuan ujian: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidatePath("/dosen/jadwal");
  revalidatePath("/dosen/prodi");
  revalidatePath("/mahasiswa/jadwal");

  return {
    ok: true,
    message: `Sifat & ketentuan soal ${updated.exam_type} ${updated.course_code} (${updated.class_parallel}) berhasil disimpan.`,
    data: updated,
  };
}
