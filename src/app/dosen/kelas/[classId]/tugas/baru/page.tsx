import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CreateAssignmentFormD4 } from "@/components/classroom/CreateAssignmentFormD4";
import { AppShell } from "@/components/layout/AppShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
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

  const [clsRes, membersRes, allClassesRes] = await Promise.all([
    supabase
      .from("classes")
      .select("*")
      .eq("id", classId)
      .eq("lecturer_id", userId)
      .maybeSingle<ClassRow>(),
    supabase
      .from("class_members")
      .select("id", { count: "exact", head: true })
      .eq("class_id", classId),
    supabase
      .from("classes")
      .select("id, course_code, course_name, class_parallel")
      .eq("lecturer_id", userId)
      .order("created_at", { ascending: false }),
  ]);

  const cls = clsRes.data;
  if (!cls) {
    notFound();
  }

  const studentCount = membersRes.count ?? 0;
  const sidebarClasses = (
    (allClassesRes.data ?? []) as Pick<
      ClassRow,
      "id" | "course_code" | "course_name" | "class_parallel"
    >[]
  ).map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    metaText:
      item.id === cls.id
        ? `${item.course_code} • ${studentCount} Mhs`
        : item.course_code,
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
