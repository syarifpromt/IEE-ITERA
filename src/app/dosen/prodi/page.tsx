import { Suspense } from "react";
import type { Metadata } from "next";
import { ProdiManagementWorkspace } from "@/components/academic/ProdiManagementWorkspace";
import { AppShell } from "@/components/layout/AppShell";
import { loadAcademicAndExamSchedules } from "@/lib/academic/schedule-loader";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import type { AcademicScheduleRow, BeritaAcaraRow } from "@/types/database";

export const metadata: Metadata = {
  title: "Kelola Info Prodi — Jadwal & Berita Acara",
};

async function ProdiAdminContent() {
  const { supabase, profile } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    requireProdiAdmin: true,
    nextPath: "/dosen/prodi",
  });

  const [schedulesRes, beritaRes, examBundle] = await Promise.all([
    supabase
      .from("academic_schedules")
      .select("*")
      .order("semester", { ascending: true })
      .order("course_code", { ascending: true }),
    supabase
      .from("berita_acara")
      .select("*")
      .order("published_at", { ascending: false }),
    loadAcademicAndExamSchedules(supabase),
  ]);

  const initialSchedules = (schedulesRes.data ?? []) as AcademicScheduleRow[];
  const initialBerita = (beritaRes.data ?? []) as BeritaAcaraRow[];

  return (
    <AppShell
      profile={profile}
      mobileTitle="Kelola Info Prodi"
      mobileSubtitle="Jadwal, UTS/UAS & Berita Acara"
      mobileBackHref="/dosen"
    >
      <ProdiManagementWorkspace
        initialSchedules={initialSchedules}
        initialBeritaAcara={initialBerita}
        initialExamSchedules={examBundle.examSchedules}
        initialCampusRooms={examBundle.campusRooms}
        adminName={profile.full_name}
        embeddedInAppShell
      />
    </AppShell>
  );
}

export default function DosenProdiPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 text-xs text-on-surface-muted">
          Memuat Panel Pengelola Prodi TI ITERA...
        </div>
      }
    >
      <ProdiAdminContent />
    </Suspense>
  );
}
