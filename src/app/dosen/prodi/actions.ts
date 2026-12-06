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
import { SEED_ACADEMIC_SCHEDULES } from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  BeritaAcaraRow,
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

    revalidatePath("/");
    revalidatePath("/dosen/prodi");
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

  revalidatePath("/");
  revalidatePath("/dosen/prodi");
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

  revalidatePath("/");
  revalidatePath("/dosen/prodi");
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

  revalidatePath("/");
  revalidatePath("/dosen/prodi");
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
