import { Suspense } from "react";
import type { Metadata } from "next";
import { LecturerScheduleWorkspace } from "@/components/academic/LecturerScheduleWorkspace";
import {
  AppShell,
  type SidebarClassItem,
} from "@/components/layout/AppShell";
import type { PersonalClassContext } from "@/lib/academic/personal-schedule";
import { loadAcademicAndExamSchedules } from "@/lib/academic/schedule-loader";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { loadAllProdiClassesWithTeam } from "@/lib/classroom/team-teaching-loader";

export const metadata: Metadata = {
  title: "Jadwal Mengajar & Ujian Kelas — Ruang Dosen",
};

interface DosenJadwalPageProps {
  searchParams: Promise<{ tab?: string }>;
}

async function DosenJadwalContent({ searchParams }: DosenJadwalPageProps) {
  const [{ supabase, userId, profile }, resolvedParams] = await Promise.all([
    requireAuthenticatedProfile({
      expectedRole: "dosen",
      nextPath: "/dosen/jadwal",
    }),
    searchParams,
  ]);

  const scheduleBundle = await loadAcademicAndExamSchedules(supabase);
  const prodiClassesBundle = await loadAllProdiClassesWithTeam({
    supabase,
    currentLecturerId: userId,
    currentLecturerName: profile.full_name,
    prodiSchedules: scheduleBundle.academicSchedules,
  });

  const taughtClasses = prodiClassesBundle.classes.filter(
    (c) => c.isTeachingMember
  );

  const classes: PersonalClassContext[] = taughtClasses.map((c) => ({
    ...c,
    lecturerName: c.teachingTeamSummary,
    studentCount: c.studentCount,
  }));

  const sidebarClasses: SidebarClassItem[] = classes.map((cls) => ({
    id: cls.id,
    course_code: cls.course_code,
    course_name: cls.course_name,
    class_parallel: cls.class_parallel,
    metaText: `${cls.course_code} • ${cls.studentCount ?? 0} Mhs`,
    href: `/dosen/kelas/${cls.id}`,
  }));

  const initialTab = resolvedParams.tab === "ujian" ? "ujian" : "mengajar";

  return (
    <AppShell
      profile={profile}
      mobileTitle="Jadwal Mengajar Saya"
      mobileSubtitle={profile.full_name}
      sidebarClasses={sidebarClasses}
    >
      <LecturerScheduleWorkspace
        lecturerName={profile.full_name}
        isProdiAdmin={profile.is_prodi_admin}
        initialClasses={classes}
        academicSchedules={scheduleBundle.academicSchedules}
        initialExamSchedules={scheduleBundle.examSchedules}
        initialTab={initialTab}
      />
    </AppShell>
  );
}

export default function DosenJadwalPage(props: DosenJadwalPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat jadwal mengajar dosen...
        </div>
      }
    >
      <DosenJadwalContent {...props} />
    </Suspense>
  );
}
