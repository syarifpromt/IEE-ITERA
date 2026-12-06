"use server";

import { revalidatePath } from "next/cache";
import {
  isValidJoinCodeFormat,
  normalizeJoinCode,
} from "@/lib/classroom/join-code";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ClassRow, ProfileRow } from "@/types/database";

export interface JoinClassResult {
  ok: boolean;
  message: string;
  joinedClass?: ClassRow;
}

export async function joinClassByCodeAction(
  rawCode: string
): Promise<JoinClassResult> {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return {
      ok: false,
      message: "Konfigurasi Supabase (termasuk kunci server) belum diisi pada .env.local.",
    };
  }

  const normalized = normalizeJoinCode(rawCode);
  if (!isValidJoinCodeFormat(normalized)) {
    return {
      ok: false,
      message:
        "Kode kelas harus terdiri dari 6 karakter huruf/angka valid (tanpa 0, O, 1, I).",
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      message: "Sesi login tidak valid. Silakan masuk kembali.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle<Pick<ProfileRow, "id" | "role">>();

  if (!profile || profile.role !== "mahasiswa") {
    return {
      ok: false,
      message: "Hanya akun Mahasiswa yang dapat bergabung ke kelas dengan kode.",
    };
  }

  // Pencarian join_code dan pencatatan keanggotaan dilakukan server-side via Service Role
  // agar tabel public.classes & public.class_members tetap tertutup dari enumerasi/bypass REST API.
  const admin = createAdminSupabaseClient();

  const { data: targetClass, error: classErr } = await admin
    .from("classes")
    .select("*")
    .eq("join_code", normalized)
    .maybeSingle<ClassRow>();

  if (classErr || !targetClass) {
    return {
      ok: false,
      message: `Kode kelas "${normalized}" tidak ditemukan. Periksa kembali kode dari dosen pengampu.`,
    };
  }

  const { data: existingMember } = await admin
    .from("class_members")
    .select("id")
    .eq("class_id", targetClass.id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (existingMember) {
    return {
      ok: false,
      message: `Anda sudah terdaftar di kelas ${targetClass.course_code} — ${targetClass.course_name} (${targetClass.class_parallel}).`,
    };
  }

  const { error: insertErr } = await admin.from("class_members").insert({
    class_id: targetClass.id,
    student_id: user.id,
  });

  if (insertErr) {
    return {
      ok: false,
      message: `Gagal bergabung ke kelas: ${insertErr.message}`,
    };
  }

  revalidatePath("/mahasiswa");
  revalidatePath(`/dosen/kelas/${targetClass.id}`);

  return {
    ok: true,
    message: `Berhasil bergabung ke ${targetClass.course_code} — ${targetClass.course_name} (Kelas ${targetClass.class_parallel}).`,
    joinedClass: targetClass,
  };
}
