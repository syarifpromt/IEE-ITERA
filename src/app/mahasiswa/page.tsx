import { Suspense } from "react";
import type { Metadata } from "next";
import {
  StudentClassList,
  type QrJoinInvitePreview,
  type StudentClassSummary,
} from "@/components/classroom/StudentClassList";
import {
  AppShell,
  type SidebarClassItem,
} from "@/components/layout/AppShell";
import { loadAcademicAndExamSchedules } from "@/lib/academic/schedule-loader";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  isValidJoinCodeFormat,
  normalizeJoinCode,
} from "@/lib/classroom/join-code";
import { loadAllProdiClassesWithTeam } from "@/lib/classroom/team-teaching-loader";

export const metadata: Metadata = {
  title: "Ruang Mahasiswa — Kelas Saya",
};

interface MahasiswaPageProps {
  searchParams: Promise<{
    join?: string | string[];
  }>;
}

async function MahasiswaDashboardContent({ searchParams }: MahasiswaPageProps) {
  const params = await searchParams;
  const rawJoinParam = Array.isArray(params.join)
    ? params.join[0]
    : params.join;
  const trimmedJoin = (rawJoinParam ?? "").trim();

  const { supabase, userId, profile } = await requireAuthenticatedProfile({
    expectedRole: "mahasiswa",
    nextPath: trimmedJoin
      ? `/mahasiswa?join=${encodeURIComponent(trimmedJoin)}`
      : "/mahasiswa",
  });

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
    prodiClassesBundle.classes.map((item) => [item.id, item])
  );

  const classIds = (memberships ?? []).map((m) => m.class_id);
  const summaries: StudentClassSummary[] = classIds
    .map((id) => classById.get(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c))
    .map((cls) => ({
      ...cls,
      lecturerName: cls.teachingTeamSummary,
      materialCount: cls.materialCount,
      assignmentCount: cls.assignmentCount,
    }));

  // Resolve QR / Direct Join Invitation Preview safely (zero GET DB mutation)
  let qrJoinInvite: QrJoinInvitePreview | null = null;
  if (trimmedJoin.length > 0) {
    const normalizedCode = normalizeJoinCode(trimmedJoin);
    if (!isValidJoinCodeFormat(normalizedCode)) {
      qrJoinInvite = {
        status: "not_found",
        joinCode: trimmedJoin.toUpperCase().slice(0, 10),
      };
    } else {
      const invitedClass = prodiClassesBundle.classes.find(
        (c) => c.join_code.toUpperCase() === normalizedCode
      );

      if (!invitedClass) {
        qrJoinInvite = {
          status: "not_found",
          joinCode: normalizedCode,
        };
      } else {
        qrJoinInvite = {
          status: "found",
          joinCode: normalizedCode,
          classId: invitedClass.id,
          course_code: invitedClass.course_code,
          course_name: invitedClass.course_name,
          class_parallel: invitedClass.class_parallel,
          academic_year: invitedClass.academic_year,
          lecturerName: invitedClass.teachingTeamSummary,
          alreadyJoined: classIds.includes(invitedClass.id),
        };
      }
    }
  }

  const sidebarClasses: SidebarClassItem[] = summaries.map((cls) => ({
    id: cls.id,
    course_code: cls.course_code,
    course_name: cls.course_name,
    class_parallel: cls.class_parallel,
    metaText: `${cls.course_code} • ${cls.assignmentCount} Tugas`,
    href: `/mahasiswa/kelas/${cls.id}`,
  }));

  return (
    <AppShell profile={profile} sidebarClasses={sidebarClasses}>
      <StudentClassList
        initialClasses={summaries}
        studentName={profile.full_name}
        studentNim={profile.nim_nip}
        academicSchedules={scheduleBundle.academicSchedules}
        examSchedules={scheduleBundle.examSchedules}
        qrJoinInvite={qrJoinInvite}
      />
    </AppShell>
  );
}

export default function MahasiswaPage({ searchParams }: MahasiswaPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang kelas mahasiswa...
        </div>
      }
    >
      <MahasiswaDashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
