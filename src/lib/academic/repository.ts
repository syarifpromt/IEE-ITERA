import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig, isSupabaseConfigured } from "@/lib/supabase/config";
import type { AcademicScheduleRow, BeritaAcaraRow } from "@/types/database";
import { SEED_ACADEMIC_SCHEDULES, SEED_BERITA_ACARA } from "./seed-data";
import { sortSchedules } from "./filter";

export interface PublicAcademicPortalData {
  schedules: AcademicScheduleRow[];
  beritaAcara: BeritaAcaraRow[];
  schedulesSource: "supabase" | "seed";
  beritaAcaraSource: "supabase" | "seed";
  supabaseConfigured: boolean;
}

export async function getPublicAcademicPortalData(): Promise<PublicAcademicPortalData> {
  if (!isSupabaseConfigured()) {
    return {
      schedules: sortSchedules(SEED_ACADEMIC_SCHEDULES),
      beritaAcara: SEED_BERITA_ACARA,
      schedulesSource: "seed",
      beritaAcaraSource: "seed",
      supabaseConfigured: false,
    };
  }

  try {
    const { url, anonKey } = getSupabasePublicConfig();
    const supabase = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const [schedulesRes, beritaRes] = await Promise.all([
      supabase
        .from("academic_schedules")
        .select("*")
        .order("semester", { ascending: true })
        .order("course_code", { ascending: true }),
      supabase
        .from("berita_acara")
        .select("*")
        .order("published_at", { ascending: false }),
    ]);

    const liveSchedules =
      !schedulesRes.error &&
      Array.isArray(schedulesRes.data) &&
      schedulesRes.data.length > 0
        ? (schedulesRes.data as AcademicScheduleRow[])
        : null;

    const liveBerita =
      !beritaRes.error &&
      Array.isArray(beritaRes.data) &&
      beritaRes.data.length > 0
        ? (beritaRes.data as BeritaAcaraRow[])
        : null;

    return {
      schedules: sortSchedules(liveSchedules ?? SEED_ACADEMIC_SCHEDULES),
      beritaAcara: liveBerita ?? SEED_BERITA_ACARA,
      schedulesSource: liveSchedules ? "supabase" : "seed",
      beritaAcaraSource: liveBerita ? "supabase" : "seed",
      supabaseConfigured: true,
    };
  } catch {
    return {
      schedules: sortSchedules(SEED_ACADEMIC_SCHEDULES),
      beritaAcara: SEED_BERITA_ACARA,
      schedulesSource: "seed",
      beritaAcaraSource: "seed",
      supabaseConfigured: true,
    };
  }
}
