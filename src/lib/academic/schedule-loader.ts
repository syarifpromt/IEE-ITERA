import "server-only";

import {
  SEED_ACADEMIC_SCHEDULES,
  SEED_CAMPUS_ROOMS,
  SEED_EXAM_SCHEDULES,
} from "@/lib/academic/seed-data";
import type { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  AcademicScheduleRow,
  CampusRoomRow,
  ExamScheduleRow,
} from "@/types/database";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof createServerSupabaseClient>
>;

export interface LoadedAcademicAndExamSchedules {
  academicSchedules: AcademicScheduleRow[];
  examSchedules: ExamScheduleRow[];
  campusRooms: CampusRoomRow[];
  isUsingSeedExamFallback: boolean;
  examTableMissing: boolean;
  roomTableMissing: boolean;
}

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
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

/**
 * Memuat jadwal kuliah resmi Prodi (academic_schedules), jadwal ujian UTS/UAS
 * (exam_schedules), serta Master Ruangan (campus_rooms) dengan fallback aman ke
 * data seed bawaan bila tabel masih kosong atau migrasi 006/007 belum dijalankan.
 */
export async function loadAcademicAndExamSchedules(
  supabase: ServerSupabaseClient
): Promise<LoadedAcademicAndExamSchedules> {
  const [schedulesRes, examsRes, roomsRes] = await Promise.all([
    supabase
      .from("academic_schedules")
      .select("*")
      .order("semester", { ascending: true })
      .order("course_code", { ascending: true }),
    supabase
      .from("exam_schedules")
      .select("*")
      .order("exam_date", { ascending: true })
      .order("start_time", { ascending: true }),
    supabase
      .from("campus_rooms")
      .select("*")
      .order("building", { ascending: true })
      .order("room_code", { ascending: true }),
  ]);

  const rawSchedules = (schedulesRes.data ?? []) as AcademicScheduleRow[];
  const academicSchedules =
    rawSchedules.length > 0 ? rawSchedules : SEED_ACADEMIC_SCHEDULES;

  const examTableMissing = isMissingRelationError(examsRes.error);
  const rawExams = (examsRes.data ?? []) as ExamScheduleRow[];
  const isUsingSeedExamFallback = examTableMissing || rawExams.length === 0;
  const examSchedules = isUsingSeedExamFallback
    ? SEED_EXAM_SCHEDULES
    : rawExams;

  const roomTableMissing = isMissingRelationError(roomsRes.error);
  const rawRooms = (roomsRes.data ?? []) as CampusRoomRow[];
  const campusRooms =
    roomTableMissing || rawRooms.length === 0 ? SEED_CAMPUS_ROOMS : rawRooms;

  return {
    academicSchedules,
    examSchedules,
    campusRooms,
    isUsingSeedExamFallback,
    examTableMissing,
    roomTableMissing,
  };
}
