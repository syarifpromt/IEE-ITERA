import { Suspense } from "react";
import type { Metadata } from "next";
import {
  LecturerClassList,
  type LecturerClassSummary,
} from "@/components/classroom/LecturerClassList";
import {
  AppShell,
  type SidebarClassItem,
} from "@/components/layout/AppShell";
import { loadAcademicAndExamSchedules } from "@/lib/academic/schedule-loader";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { loadAllProdiClassesWithTeam } from "@/lib/classroom/team-teaching-loader";

export const metadata: Metadata = {
  title: "Ruang Dosen — Kelas Saya",
};

async function DosenDashboardContent() {
  const { supabase, userId, profile } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    nextPath: "/dosen",
  });

  const scheduleBundle = await loadAcademicAndExamSchedules(supabase);
  const prodiClassesBundle = await loadAllProdiClassesWithTeam({
    supabase,
    currentLecturerId: userId,
    currentLecturerName: profile.full_name,
    prodiSchedules: scheduleBundle.academicSchedules,
  });

  const summaries: LecturerClassSummary[] = prodiClassesBundle.classes.map(
    (c) => ({
      ...c,
      teachingTeamSummary: c.teachingTeamSummary,
      isTeachingMember: c.isTeachingMember,
    })
  );

  const sidebarSource = summaries.some((c) => c.isTeachingMember)
    ? summaries.filter((c) => c.isTeachingMember)
    : summaries;

  const sidebarClasses: SidebarClassItem[] = sidebarSource.map((cls) => ({
    id: cls.id,
    course_code: cls.course_code,
    course_name: cls.course_name,
    class_parallel: cls.class_parallel,
    metaText: `${cls.course_code} • ${cls.studentCount} Mhs`,
    href: `/dosen/kelas/${cls.id}`,
  }));

  return (
    <AppShell profile={profile} sidebarClasses={sidebarClasses}>
      <LecturerClassList
        initialClasses={summaries}
        lecturerName={profile.full_name}
        isProdiAdmin={profile.is_prodi_admin}
        academicSchedules={scheduleBundle.academicSchedules}
        examSchedules={scheduleBundle.examSchedules}
      />
    </AppShell>
  );
}

export default function DosenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang kelas dosen...
        </div>
      }
    >
      <DosenDashboardContent />
    </Suspense>
  );
}
