import { Suspense } from "react";
import type { Metadata } from "next";
import { StudentScheduleWorkspace } from "@/components/academic/StudentScheduleWorkspace";
import {
  AppShell,
  type SidebarClassItem,
} from "@/components/layout/AppShell";
import type { PersonalClassContext } from "@/lib/academic/personal-schedule";
import { loadAcademicAndExamSchedules } from "@/lib/academic/schedule-loader";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { loadAllProdiClassesWithTeam } from "@/lib/classroom/team-teaching-loader";

export const metadata: Metadata = {
  title: "Jadwal Kuliah & Ujian UTS/UAS — Ruang Mahasiswa",
};

interface MahasiswaJadwalPageProps {
  searchParams: Promise<{ tab?: string }>;
}

async function MahasiswaJadwalContent({
  searchParams,
}: MahasiswaJadwalPageProps) {
  const [{ supabase, userId, profile }, resolvedParams] = await Promise.all([
    requireAuthenticatedProfile({
      expectedRole: "mahasiswa",
      nextPath: "/mahasiswa/jadwal",
    }),
    searchParams,
  ]);

  const [{ data: memberships }, scheduleBundle] = await Promise.all([
    supabase
      .from("class_members")
      .select("class_id, joined_at")
      .eq("student_id", userId)
      .order("joined_at", { ascending: false }),
    loadAcademicAndExamSchedules(supabase),
  ]);

  const prodiClassesBundle = await loadAllProdiClassesWithTeam({
    supabase,
    prodiSchedules: scheduleBundle.academicSchedules,
  });
  const classById = new Map(
    prodiClassesBundle.classes.map((c) => [c.id, c])
  );

  const classIds = (memberships ?? []).map((m) => m.class_id);
  const enrolledClasses: PersonalClassContext[] = classIds
    .map((id) => classById.get(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((cls) => ({
      ...cls,
      lecturerName: cls.teachingTeamSummary,
    }));

  const sidebarClasses: SidebarClassItem[] = enrolledClasses.map((cls) => ({
    id: cls.id,
    course_code: cls.course_code,
    course_name: cls.course_name,
    class_parallel: cls.class_parallel,
    metaText: cls.course_code,
    href: `/mahasiswa/kelas/${cls.id}`,
  }));

  const initialTab = resolvedParams.tab === "ujian" ? "ujian" : "kuliah";

  return (
    <AppShell
      profile={profile}
      mobileTitle="Jadwal & Ujian Saya"
      mobileSubtitle={`NIM ${profile.nim_nip}`}
      sidebarClasses={sidebarClasses}
    >
      <StudentScheduleWorkspace
        studentName={profile.full_name}
        studentNim={profile.nim_nip}
        enrolledClasses={enrolledClasses}
        academicSchedules={scheduleBundle.academicSchedules}
        examSchedules={scheduleBundle.examSchedules}
        initialTab={initialTab}
      />
    </AppShell>
  );
}

export default function MahasiswaJadwalPage(props: MahasiswaJadwalPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat jadwal kuliah &amp; ujian mahasiswa...
        </div>
      }
    >
      <MahasiswaJadwalContent {...props} />
    </Suspense>
  );
}
