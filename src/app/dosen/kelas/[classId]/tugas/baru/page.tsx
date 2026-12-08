import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CreateAssignmentFormD4 } from "@/components/classroom/CreateAssignmentFormD4";
import { AppShell } from "@/components/layout/AppShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  getAuthorizedDataClient,
  loadAllProdiClassesWithTeam,
} from "@/lib/classroom/team-teaching-loader";
import type { ClassRow } from "@/types/database";

export const metadata: Metadata = {
  title: "Buat Tugas Baru & Bobot Poin Soal",
};

interface NewAssignmentPageProps {
  params: Promise<{ classId: string }>;
}

async function NewAssignmentContent({ params }: NewAssignmentPageProps) {
  const { classId } = await params;
  const { supabase, userId, profile } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    nextPath: `/dosen/kelas/${classId}/tugas/baru`,
  });

  const dataClient = getAuthorizedDataClient(supabase);

  const [clsRes, membersRes, allClassesBundle] = await Promise.all([
    dataClient
      .from("classes")
      .select("*")
      .eq("id", classId)
      .maybeSingle<ClassRow>(),
    dataClient
      .from("class_members")
      .select("id", { count: "exact", head: true })
      .eq("class_id", classId),
    loadAllProdiClassesWithTeam({
      supabase,
      currentLecturerId: userId,
      currentLecturerName: profile.full_name,
    }),
  ]);

  const cls = clsRes.data;
  if (!cls) {
    notFound();
  }

  const studentCount = membersRes.count ?? 0;
  const allClasses = allClassesBundle.classes;
  const sidebarPool = allClasses.some(
    (item) => item.isTeachingMember || item.id === cls.id
  )
    ? allClasses.filter((item) => item.isTeachingMember || item.id === cls.id)
    : allClasses;

  const sidebarClasses = sidebarPool.map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    metaText: `${item.course_code} • ${item.studentCount} Mhs`,
    href: `/dosen/kelas/${item.id}`,
    isActive: item.id === cls.id,
  }));

  return (
    <AppShell
      profile={profile}
      mobileTitle="Buat Tugas Baru"
      mobileSubtitle={`${cls.course_code} • Kelas ${cls.class_parallel}`}
      mobileBackHref={`/dosen/kelas/${cls.id}`}
      sidebarClasses={sidebarClasses}
      sidebarClassesTitle="Kelas Diampu"
      createClassHref="/dosen"
    >
      <CreateAssignmentFormD4 cls={cls} studentCount={studentCount} />
    </AppShell>
  );
}

export default function NewAssignmentPage({ params }: NewAssignmentPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat formulir buat tugas...
        </div>
      }
    >
      <NewAssignmentContent params={params} />
    </Suspense>
  );
}
