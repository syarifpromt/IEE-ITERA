"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { isSafePdfStoragePath } from "@/lib/security/validation";
import {
  BeritaAcaraMutationSchema,
  ScheduleMutationSchema,
} from "@/lib/academic/filter";
import type {
  ParsedClassScheduleExcelRow,
  ParsedExamScheduleExcelRow,
} from "@/lib/academic/excel-xlsx";
import { ExamScheduleMutationSchema } from "@/lib/academic/personal-schedule";
import {
  auditClassScheduleDrafts,
  auditExamScheduleDrafts,
  inferCourseSemester,
} from "@/lib/academic/prodi-conflict-engine";
import {
  CAMPUS_ROOM_TYPES,
  SEED_ACADEMIC_SCHEDULES,
  SEED_CAMPUS_ROOMS,
  SEED_EXAM_SCHEDULES,
} from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  BeritaAcaraRow,
  CampusRoomRow,
  CampusRoomType,
  ExamMode,
  ExamScheduleRow,
  ExamType,
  ProfileRow,
} from "@/types/database";

export interface ProdiActionResult<T = undefined> {
  ok: boolean;
  message: string;
  data?: T;
  fieldErrors?: Record<string, string>;
}

async function requireProdiAdmin() {
  if (!isSupabaseConfigured()) {
    return {
      ok: false as const,
      error:
        "Koneksi Supabase belum dikonfigurasi di .env.local. Lengkapi kredensial terlebih dahulu.",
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
      error: "Sesi login tidak valid. Silakan masuk kembali.",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role, is_prodi_admin")
    .eq("id", user.id)
    .maybeSingle<Pick<ProfileRow, "id" | "full_name" | "role" | "is_prodi_admin">>();

  if (
    profileError ||
    !profile ||
    profile.role !== "dosen" ||
    !profile.is_prodi_admin
  ) {
    return {
      ok: false as const,
      error:
        "Akses ditolak: fitur ini khusus bagi Dosen Pengelola Prodi (is_prodi_admin = true).",
    };
  }

  return {
    ok: true as const,
    supabase,
    userId: user.id,
  };
}

function normalizeSqlTime(value: string): string {
  return value.length === 5 ? `${value}:00` : value;
}

function revalidateAllSchedulePaths() {
  revalidatePath("/");
  revalidatePath("/dosen/prodi");
  revalidatePath("/dosen");
  revalidatePath("/dosen/jadwal");
  revalidatePath("/mahasiswa");
  revalidatePath("/mahasiswa/jadwal");
}

function isMissingExamTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

export async function saveScheduleAction(input: {
  id?: string;
  course_code: string;
  course_name: string;
  sks: number | string;
  semester: number | string;
  class_parallel: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  lecturer_name: string;
}): Promise<ProdiActionResult<AcademicScheduleRow>> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const parsed = ScheduleMutationSchema.safeParse({
    ...input,
    id: input.id && input.id.trim().length > 0 ? input.id.trim() : undefined,
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [key, errs] of Object.entries(flat)) {
      if (errs && errs[0]) fieldErrors[key] = errs[0];
    }
    return {
      ok: false,
      message: "Periksa kembali isian formulir jadwal mata kuliah.",
      fieldErrors,
    };
  }

  const payload = {
    course_code: parsed.data.course_code,
    course_name: parsed.data.course_name,
    sks: parsed.data.sks,
    semester: parsed.data.semester,
    class_parallel: parsed.data.class_parallel,
    day_of_week: parsed.data.day_of_week,
    start_time: normalizeSqlTime(parsed.data.start_time),
    end_time: normalizeSqlTime(parsed.data.end_time),
    room: parsed.data.room,
    lecturer_name: parsed.data.lecturer_name,
    updated_by: auth.userId,
  };

  if (parsed.data.id) {
    const { data, error } = await auth.supabase
      .from("academic_schedules")
      .update(payload)
      .eq("id", parsed.data.id)
      .select("*")
      .single<AcademicScheduleRow>();

    if (error || !data) {
      return {
        ok: false,
        message: `Gagal memperbarui jadwal: ${error?.message ?? "Tidak diketahui"}`,
      };
    }

    revalidateAllSchedulePaths();
    return {
      ok: true,
      message: `Jadwal ${data.course_code} Kelas ${data.class_parallel} berhasil diperbarui.`,
      data,
    };
  }

  const { data, error } = await auth.supabase
    .from("academic_schedules")
    .insert(payload)
    .select("*")
    .single<AcademicScheduleRow>();

  if (error || !data) {
    return {
      ok: false,
      message: `Gagal menambahkan jadwal baru: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: `Jadwal ${data.course_code} Kelas ${data.class_parallel} berhasil diterbitkan ke portal publik.`,
    data,
  };
}

export async function deleteScheduleAction(
  scheduleId: string
): Promise<ProdiActionResult> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const idCheck = z.string().uuid("ID jadwal tidak valid.").safeParse(scheduleId);
  if (!idCheck.success) {
    return { ok: false, message: "ID jadwal tidak valid." };
  }

  const { error } = await auth.supabase
    .from("academic_schedules")
    .delete()
    .eq("id", idCheck.data);

  if (error) {
    return {
      ok: false,
      message: `Gagal menghapus jadwal: ${error.message}`,
    };
  }

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: "Baris jadwal berhasil dihapus dari portal publik.",
  };
}

export async function seedSampleSchedulesAction(): Promise<
  ProdiActionResult<AcademicScheduleRow[]>
> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const { data: existingRows, error: fetchError } = await auth.supabase
    .from("academic_schedules")
    .select("course_code, class_parallel, day_of_week, start_time");

  if (fetchError) {
    return {
      ok: false,
      message: `Gagal membaca jadwal eksisting: ${fetchError.message}`,
    };
  }

  const existingKeys = new Set(
    (existingRows ?? []).map((row) =>
      [
        row.course_code.toUpperCase(),
        row.class_parallel.toUpperCase(),
        row.day_of_week.toLowerCase(),
        String(row.start_time).slice(0, 5),
      ].join("|")
    )
  );

  const toInsert = SEED_ACADEMIC_SCHEDULES.filter((item) => {
    const key = [
      item.course_code.toUpperCase(),
      item.class_parallel.toUpperCase(),
      item.day_of_week.toLowerCase(),
      item.start_time.slice(0, 5),
    ].join("|");
    return !existingKeys.has(key);
  }).map((item) => ({
    course_code: item.course_code,
    course_name: item.course_name,
    sks: item.sks,
    semester: item.semester,
    class_parallel: item.class_parallel,
    day_of_week: item.day_of_week,
    start_time: item.start_time,
    end_time: item.end_time,
    room: item.room,
    lecturer_name: item.lecturer_name,
    updated_by: auth.userId,
  }));

  if (toInsert.length === 0) {
    return {
      ok: true,
      message: "Seluruh data contoh jadwal TI ITERA sudah ada di database.",
      data: [],
    };
  }

  const { data: inserted, error: insertError } = await auth.supabase
    .from("academic_schedules")
    .insert(toInsert)
    .select("*");

  if (insertError) {
    return {
      ok: false,
      message: `Gagal memuat data seed: ${insertError.message}`,
    };
  }

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: `Berhasil menambahkan ${inserted?.length ?? toInsert.length} jadwal contoh TI ITERA ke database.`,
    data: (inserted ?? []) as AcademicScheduleRow[],
  };
}

export async function createBeritaAcaraRecordAction(input: {
  title: string;
  category: "berita_acara" | "pengumuman" | "edaran";
  summary?: string;
  pdf_url: string;
  pdf_storage_path: string;
}): Promise<ProdiActionResult<BeritaAcaraRow>> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const parsed = BeritaAcaraMutationSchema.safeParse(input);
  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [key, errs] of Object.entries(flat)) {
      if (errs && errs[0]) fieldErrors[key] = errs[0];
    }
    return {
      ok: false,
      message: "Data dokumen Berita Acara belum lengkap atau tidak valid.",
      fieldErrors,
    };
  }

  const { data, error } = await auth.supabase
    .from("berita_acara")
    .insert({
      title: parsed.data.title,
      category: parsed.data.category,
      summary: parsed.data.summary,
      pdf_url: parsed.data.pdf_url,
      pdf_storage_path: parsed.data.pdf_storage_path,
      published_by: auth.userId,
    })
    .select("*")
    .single<BeritaAcaraRow>();

  if (error || !data) {
    return {
      ok: false,
      message: `Gagal menyimpan Berita Acara ke database: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidatePath("/");
  revalidatePath("/dosen/prodi");
  return {
    ok: true,
    message: `Dokumen "${data.title}" berhasil diterbitkan ke portal publik.`,
    data,
  };
}

export async function deleteBeritaAcaraAction(
  beritaId: string,
  _clientStoragePath?: string
): Promise<ProdiActionResult> {
  void _clientStoragePath;
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const idCheck = z.string().uuid("ID dokumen tidak valid.").safeParse(beritaId);
  if (!idCheck.success) {
    return { ok: false, message: "ID dokumen tidak valid." };
  }

  // Ambil path storage otoritatif dari database sebelum menghapus (jangan percaya argumen klien)
  const { data: beritaRow } = await auth.supabase
    .from("berita_acara")
    .select("id, pdf_storage_path")
    .eq("id", idCheck.data)
    .maybeSingle<Pick<BeritaAcaraRow, "id" | "pdf_storage_path">>();

  if (!beritaRow) {
    return { ok: false, message: "Dokumen Berita Acara tidak ditemukan." };
  }

  const { error } = await auth.supabase
    .from("berita_acara")
    .delete()
    .eq("id", beritaRow.id);

  if (error) {
    return {
      ok: false,
      message: `Gagal menghapus Berita Acara: ${error.message}`,
    };
  }

  // Hapus objek PDF dari bucket academic-public memakai path otoritatif DB
  if (
    beritaRow.pdf_storage_path &&
    !beritaRow.pdf_storage_path.startsWith("samples/") &&
    isSafePdfStoragePath(beritaRow.pdf_storage_path)
  ) {
    await auth.supabase.storage
      .from("academic-public")
      .remove([beritaRow.pdf_storage_path]);
  }

  revalidatePath("/");
  revalidatePath("/dosen/prodi");
  return {
    ok: true,
    message: "Dokumen Berita Acara dan file lampiran berhasil dihapus.",
  };
}

export async function saveProdiExamScheduleAction(input: {
  id?: string;
  exam_type: ExamType;
  course_code: string;
  course_name: string;
  class_parallel: string;
  academic_year?: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  room: string;
  exam_mode: ExamMode;
  notes?: string;
}): Promise<ProdiActionResult<ExamScheduleRow>> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const parsed = ExamScheduleMutationSchema.safeParse({
    ...input,
    id: input.id && input.id.trim().length > 0 ? input.id.trim() : undefined,
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [key, errs] of Object.entries(flat)) {
      if (errs && errs[0]) fieldErrors[key] = errs[0];
    }
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "Periksa kembali isian formulir jadwal ujian UTS/UAS.",
      fieldErrors,
    };
  }

  const payload = {
    exam_type: parsed.data.exam_type,
    course_code: parsed.data.course_code,
    course_name: parsed.data.course_name,
    class_parallel: parsed.data.class_parallel,
    academic_year: parsed.data.academic_year,
    exam_date: parsed.data.exam_date,
    start_time: normalizeSqlTime(parsed.data.start_time),
    end_time: normalizeSqlTime(parsed.data.end_time),
    room: parsed.data.room,
    exam_mode: parsed.data.exam_mode,
    notes: parsed.data.notes,
    updated_by: auth.userId,
  };

  const query = parsed.data.id
    ? auth.supabase
        .from("exam_schedules")
        .update(payload)
        .eq("id", parsed.data.id)
        .select("*")
        .single<ExamScheduleRow>()
    : auth.supabase
        .from("exam_schedules")
        .upsert(payload, {
          onConflict: "exam_type,course_code,class_parallel,academic_year",
        })
        .select("*")
        .single<ExamScheduleRow>();

  const { data, error } = await query;

  if (error || !data) {
    if (isMissingExamTableError(error)) {
      return {
        ok: false,
        message:
          "Tabel exam_schedules belum tersedia di Supabase. Jalankan migrasi supabase/migrations/006_personal_schedule_and_exams.sql di SQL Editor terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal menyimpan jadwal ${parsed.data.exam_type}: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: `Jadwal ${data.exam_type} ${data.course_code} (${data.class_parallel}) berhasil disimpan.`,
    data,
  };
}

export async function deleteProdiExamScheduleAction(
  examId: string
): Promise<ProdiActionResult> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const idCheck = z.string().uuid("ID jadwal ujian tidak valid.").safeParse(examId);
  if (!idCheck.success) {
    return { ok: false, message: "ID jadwal ujian tidak valid." };
  }

  const { error } = await auth.supabase
    .from("exam_schedules")
    .delete()
    .eq("id", idCheck.data);

  if (error) {
    if (isMissingExamTableError(error)) {
      return {
        ok: false,
        message:
          "Tabel exam_schedules belum dimigrasi. Jalankan supabase/migrations/006_personal_schedule_and_exams.sql terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal menghapus jadwal ujian: ${error.message}`,
    };
  }

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: "Jadwal ujian berhasil dihapus dari database Prodi.",
  };
}

export async function seedSampleExamSchedulesAction(): Promise<
  ProdiActionResult<ExamScheduleRow[]>
> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const toUpsert = SEED_EXAM_SCHEDULES.map((item) => ({
    exam_type: item.exam_type,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    academic_year: item.academic_year,
    exam_date: item.exam_date,
    start_time: item.start_time,
    end_time: item.end_time,
    room: item.room,
    exam_mode: item.exam_mode,
    notes: item.notes,
    updated_by: auth.userId,
  }));

  const { data: upserted, error } = await auth.supabase
    .from("exam_schedules")
    .upsert(toUpsert, {
      onConflict: "exam_type,course_code,class_parallel,academic_year",
    })
    .select("*");

  if (error) {
    if (isMissingExamTableError(error)) {
      return {
        ok: false,
        message:
          "Tabel exam_schedules belum tersedia di Supabase. Jalankan migrasi supabase/migrations/006_personal_schedule_and_exams.sql di SQL Editor terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal memuat contoh jadwal UTS/UAS: ${error.message}`,
    };
  }

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: `Berhasil memuat ${upserted?.length ?? toUpsert.length} jadwal contoh UTS & UAS TI ITERA ke database.`,
    data: (upserted ?? []) as ExamScheduleRow[],
  };
}

// ============================================================================
// Bulk Excel Publish Actions (Enforces 0 Conflicts Server-Side Before Commit)
// ============================================================================

export async function bulkPublishClassSchedulesAction(
  rows: ParsedClassScheduleExcelRow[],
  mode: "merge" | "replace"
): Promise<ProdiActionResult<AcademicScheduleRow[]>> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return {
      ok: false,
      message: "Tidak ada baris jadwal kuliah yang dapat diterbitkan.",
    };
  }

  let existingRows: AcademicScheduleRow[] = [];
  if (mode === "merge") {
    const { data: active } = await auth.supabase
      .from("academic_schedules")
      .select("*");
    existingRows = (active ?? []) as AcademicScheduleRow[];
  }

  const audit = auditClassScheduleDrafts(rows, existingRows);
  if (!audit.isReadyToPublish) {
    return {
      ok: false,
      message: `Publikasi dibatalkan: masih terdeteksi ${audit.conflictCount} baris jadwal tabrakan atau belum valid. Selesaikan seluruh tabrakan terlebih dahulu.`,
    };
  }

  if (mode === "replace") {
    const { error: delErr } = await auth.supabase
      .from("academic_schedules")
      .delete()
      .not("id", "is", null);
    if (delErr) {
      return {
        ok: false,
        message: `Gagal membersihkan jadwal lama: ${delErr.message}`,
      };
    }
  } else if (existingRows.length > 0) {
    // Hapus entri lama yang memiliki pasangan (course_code, class_parallel, day_of_week) yang sama agar tidak terduplikasi
    const incomingKeys = new Set(
      rows.map(
        (r) =>
          `${r.course_code.toUpperCase()}::${r.class_parallel.toUpperCase()}::${r.day_of_week.toLowerCase()}`
      )
    );
    const idsToReplace = existingRows
      .filter((ex) =>
        incomingKeys.has(
          `${ex.course_code.toUpperCase()}::${ex.class_parallel.toUpperCase()}::${ex.day_of_week.toLowerCase()}`
        )
      )
      .map((ex) => ex.id);

    if (idsToReplace.length > 0) {
      await auth.supabase
        .from("academic_schedules")
        .delete()
        .in("id", idsToReplace);
    }
  }

  const payload = rows.map((r) => ({
    course_code: r.course_code.trim().toUpperCase(),
    course_name: r.course_name.trim(),
    sks: r.sks,
    semester: r.semester,
    class_parallel: r.class_parallel.trim().toUpperCase(),
    day_of_week: r.day_of_week.trim(),
    start_time: normalizeSqlTime(r.start_time),
    end_time: normalizeSqlTime(r.end_time),
    room: r.room.trim().toUpperCase(),
    lecturer_name: r.lecturer_name.trim() || "Dosen Pengampu TI ITERA",
    updated_by: auth.userId,
  }));

  const { error: insertErr } = await auth.supabase
    .from("academic_schedules")
    .insert(payload);

  if (insertErr) {
    return {
      ok: false,
      message: `Gagal menerbitkan jadwal kuliah: ${insertErr.message}`,
    };
  }

  const { data: allSchedules } = await auth.supabase
    .from("academic_schedules")
    .select("*")
    .order("semester", { ascending: true })
    .order("course_code", { ascending: true });

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: `Jadwal perkuliahan (${payload.length} kelas) berhasil diperbarui tanpa tabrakan.`,
    data: (allSchedules ?? []) as AcademicScheduleRow[],
  };
}

export async function bulkPublishExamSchedulesAction(
  rows: ParsedExamScheduleExcelRow[],
  mode: "merge" | "replace"
): Promise<ProdiActionResult<ExamScheduleRow[]>> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return {
      ok: false,
      message: "Tidak ada baris jadwal ujian UTS/UAS yang dapat diterbitkan.",
    };
  }

  const { data: prodiSchData } = await auth.supabase
    .from("academic_schedules")
    .select("*");
  const prodiSchedules =
    prodiSchData && prodiSchData.length > 0
      ? (prodiSchData as AcademicScheduleRow[])
      : SEED_ACADEMIC_SCHEDULES;

  let existingExams: ExamScheduleRow[] = [];
  if (mode === "merge") {
    const { data: activeEx } = await auth.supabase
      .from("exam_schedules")
      .select("*");
    existingExams = (activeEx ?? []) as ExamScheduleRow[];
  }

  const audit = auditExamScheduleDrafts(rows, prodiSchedules, existingExams);
  if (!audit.isReadyToPublish) {
    return {
      ok: false,
      message: `Publikasi dibatalkan: masih terdeteksi ${audit.conflictCount} baris ujian tabrakan atau belum valid.`,
    };
  }

  if (mode === "replace") {
    const { error: delErr } = await auth.supabase
      .from("exam_schedules")
      .delete()
      .not("id", "is", null);

    if (delErr && isMissingExamTableError(delErr)) {
      return {
        ok: false,
        message:
          "Tabel exam_schedules belum tersedia di Supabase. Jalankan migrasi 006 & 007 di Supabase SQL Editor terlebih dahulu.",
      };
    }
  }

  const basePayload = rows.map((r) => ({
    exam_type: r.exam_type,
    course_code: r.course_code.trim().toUpperCase(),
    course_name: r.course_name.trim(),
    class_parallel: r.class_parallel.trim().toUpperCase(),
    academic_year: r.academic_year.trim() || "2026/2027 Ganjil",
    exam_date: r.exam_date.trim(),
    start_time: normalizeSqlTime(r.start_time),
    end_time: normalizeSqlTime(r.end_time),
    room: r.room.trim().toUpperCase(),
    exam_mode: r.exam_mode,
    notes: r.notes.trim() || null,
    semester: inferCourseSemester(r.course_code, r.semester, prodiSchedules),
    updated_by: auth.userId,
  }));

  let { error: upsertErr } = await auth.supabase
    .from("exam_schedules")
    .upsert(basePayload, {
      onConflict: "exam_type,course_code,class_parallel,academic_year",
    });

  // Fallback jika kolom semester (migrasi 007) belum ditambahkan tetapi tabel 006 sudah ada
  if (
    upsertErr &&
    (upsertErr.code === "42703" || upsertErr.code === "PGRST204")
  ) {
    const fallbackPayload = basePayload.map((item) => {
      const copy = { ...item };
      delete (copy as { semester?: number | null }).semester;
      return copy;
    });
    const retry = await auth.supabase
      .from("exam_schedules")
      .upsert(fallbackPayload, {
        onConflict: "exam_type,course_code,class_parallel,academic_year",
      });
    upsertErr = retry.error;
  }

  if (upsertErr) {
    if (isMissingExamTableError(upsertErr)) {
      return {
        ok: false,
        message:
          "Tabel exam_schedules belum tersedia di Supabase. Jalankan migrasi supabase/migrations/006_personal_schedule_and_exams.sql & 007_prodi_central_scheduling_and_rooms.sql terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal menerbitkan jadwal UTS/UAS: ${upsertErr.message}`,
    };
  }

  const { data: allExams } = await auth.supabase
    .from("exam_schedules")
    .select("*")
    .order("exam_date", { ascending: true })
    .order("start_time", { ascending: true });

  revalidateAllSchedulePaths();
  return {
    ok: true,
    message: `Jadwal ujian UTS/UAS (${basePayload.length} sesi) berhasil diperbarui tanpa tabrakan.`,
    data: (allExams ?? []) as ExamScheduleRow[],
  };
}

// ============================================================================
// Master Ruangan Kampus/Prodi Actions (public.campus_rooms)
// ============================================================================

const CampusRoomMutationSchema = z.object({
  id: z.string().uuid().optional(),
  room_code: z
    .string()
    .trim()
    .min(2, "Kode ruang minimal 2 karakter (contoh: GK2-304).")
    .max(30, "Kode ruang maksimal 30 karakter.")
    .transform((v) => v.toUpperCase()),
  building: z
    .string()
    .trim()
    .min(2, "Nama gedung wajib diisi (contoh: Gedung Kuliah 2).")
    .max(80, "Nama gedung maksimal 80 karakter."),
  room_type: z.enum(
    CAMPUS_ROOM_TYPES as [CampusRoomType, ...CampusRoomType[]],
    { message: "Pilih tipe ruangan yang valid." }
  ),
  capacity: z.coerce
    .number()
    .int()
    .min(5, "Kapasitas minimal 5 kursi.")
    .max(500, "Kapasitas maksimal 500 kursi."),
  is_active: z.boolean().default(true),
});

export async function saveCampusRoomAction(input: {
  id?: string;
  room_code: string;
  building: string;
  room_type: CampusRoomType;
  capacity: number | string;
  is_active?: boolean;
}): Promise<ProdiActionResult<CampusRoomRow>> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const parsed = CampusRoomMutationSchema.safeParse({
    ...input,
    id: input.id && input.id.trim().length > 0 ? input.id.trim() : undefined,
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    const fieldErrors: Record<string, string> = {};
    for (const [k, errs] of Object.entries(flat)) {
      if (errs && errs[0]) fieldErrors[k] = errs[0];
    }
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "Periksa kembali isian formulir Master Ruangan.",
      fieldErrors,
    };
  }

  const payload = {
    room_code: parsed.data.room_code,
    building: parsed.data.building,
    room_type: parsed.data.room_type,
    capacity: parsed.data.capacity,
    is_active: parsed.data.is_active,
    updated_by: auth.userId,
  };

  const query = parsed.data.id
    ? auth.supabase
        .from("campus_rooms")
        .update(payload)
        .eq("id", parsed.data.id)
        .select("*")
        .single<CampusRoomRow>()
    : auth.supabase
        .from("campus_rooms")
        .upsert(payload, { onConflict: "room_code" })
        .select("*")
        .single<CampusRoomRow>();

  const { data, error } = await query;

  if (error || !data) {
    if (isMissingExamTableError(error)) {
      return {
        ok: false,
        message:
          "Tabel campus_rooms belum tersedia di Supabase. Jalankan migrasi supabase/migrations/007_prodi_central_scheduling_and_rooms.sql di SQL Editor terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal menyimpan ruangan: ${error?.message ?? "Tidak diketahui"}`,
    };
  }

  revalidatePath("/dosen/prodi");
  return {
    ok: true,
    message: `Ruangan ${data.room_code} (${data.building}, ${data.capacity} kursi) berhasil disimpan.`,
    data,
  };
}

export async function deleteCampusRoomAction(
  roomId: string
): Promise<ProdiActionResult> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const idCheck = z.string().uuid("ID ruangan tidak valid.").safeParse(roomId);
  if (!idCheck.success) {
    return { ok: false, message: "ID ruangan tidak valid." };
  }

  const { error } = await auth.supabase
    .from("campus_rooms")
    .delete()
    .eq("id", idCheck.data);

  if (error) {
    if (isMissingExamTableError(error)) {
      return {
        ok: false,
        message:
          "Tabel campus_rooms belum dimigrasi. Jalankan 007_prodi_central_scheduling_and_rooms.sql terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal menghapus ruangan: ${error.message}`,
    };
  }

  revalidatePath("/dosen/prodi");
  return {
    ok: true,
    message: "Ruangan berhasil dihapus dari Master Ruangan Prodi.",
  };
}

export async function seedCampusRoomsAction(): Promise<
  ProdiActionResult<CampusRoomRow[]>
> {
  const auth = await requireProdiAdmin();
  if (!auth.ok) {
    return { ok: false, message: auth.error };
  }

  const payload = SEED_CAMPUS_ROOMS.map((r) => ({
    room_code: r.room_code,
    building: r.building,
    room_type: r.room_type,
    capacity: r.capacity,
    is_active: r.is_active,
    updated_by: auth.userId,
  }));

  const { data, error } = await auth.supabase
    .from("campus_rooms")
    .upsert(payload, { onConflict: "room_code" })
    .select("*")
    .order("building", { ascending: true })
    .order("room_code", { ascending: true });

  if (error) {
    if (isMissingExamTableError(error)) {
      return {
        ok: false,
        message:
          "Tabel campus_rooms belum tersedia di Supabase. Jalankan migrasi supabase/migrations/007_prodi_central_scheduling_and_rooms.sql terlebih dahulu.",
      };
    }
    return {
      ok: false,
      message: `Gagal memuat daftar ruangan bawaan: ${error.message}`,
    };
  }

  revalidatePath("/dosen/prodi");
  return {
    ok: true,
    message: `Berhasil memuat ${data?.length ?? payload.length} ruangan perkuliahan & laboratorium ITERA.`,
    data: (data ?? []) as CampusRoomRow[],
  };
}
