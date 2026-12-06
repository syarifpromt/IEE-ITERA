import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ClassroomTabsViewD3,
  type LecturerAssignmentCardData,
  type MaterialWithUrl,
} from "@/components/classroom/ClassroomTabsViewD3";
import { AppShell } from "@/components/layout/AppShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import type {
  AssignmentRow,
  ClassRow,
  CourseMaterialRow,
  SubmissionRow,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Ruang Kelas Dosen",
};

interface DosenClassPageProps {
  params: Promise<{ classId: string }>;
}

async function DosenClassContent({ params }: DosenClassPageProps) {
  const { classId } = await params;
  const { supabase, userId, profile } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    nextPath: `/dosen/kelas/${classId}`,
  });

  const { data: cls } = await supabase
    .from("classes")
    .select("*")
    .eq("id", classId)
    .eq("lecturer_id", userId)
    .maybeSingle<ClassRow>();

  if (!cls) {
    notFound();
  }

  const [membersRes, materialsRes, assignmentsRes, allClassesRes] =
    await Promise.all([
      supabase
        .from("class_members")
        .select("id", { count: "exact", head: true })
        .eq("class_id", classId),
      supabase
        .from("course_materials")
        .select("*")
        .eq("class_id", classId)
        .order("meeting_number", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("assignments")
        .select("*")
        .eq("class_id", classId)
        .order("due_date", { ascending: false }),
      supabase
        .from("classes")
        .select("id, course_code, course_name, class_parallel")
        .eq("lecturer_id", userId)
        .order("created_at", { ascending: false }),
    ]);

  const taughtClasses = (allClassesRes.data ?? []) as Pick<
    ClassRow,
    "id" | "course_code" | "course_name" | "class_parallel"
  >[];
  const sidebarClasses = taughtClasses.map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    metaText:
      item.id === cls.id
        ? `${item.course_code} • ${membersRes.count ?? 0} Mhs`
        : item.course_code,
    href: `/dosen/kelas/${item.id}`,
    isActive: item.id === cls.id,
  }));
  const switcherClasses = taughtClasses.map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    href: `/dosen/kelas/${item.id}`,
  }));

  const materialsRaw = (materialsRes.data ?? []) as CourseMaterialRow[];
  const materialsWithUrl: MaterialWithUrl[] = await Promise.all(
    materialsRaw.map(async (mat) => {
      const { data: signed } = await supabase.storage
        .from("class-materials")
        .createSignedUrl(mat.file_pdf_path, 3600);
      return {
        ...mat,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  const assignmentsRaw = (assignmentsRes.data ?? []) as AssignmentRow[];
  const assignmentIds = assignmentsRaw.map((a) => a.id);

  const submissionsByAssignment = new Map<
    string,
    Pick<SubmissionRow, "assignment_id" | "status" | "final_score">[]
  >();

  if (assignmentIds.length > 0) {
    const { data: subRows } = await supabase
      .from("submissions")
      .select("assignment_id, status, final_score")
      .in("assignment_id", assignmentIds);

    for (const sub of (subRows ?? []) as Pick<
      SubmissionRow,
      "assignment_id" | "status" | "final_score"
    >[]) {
      const list = submissionsByAssignment.get(sub.assignment_id) ?? [];
      list.push(sub);
      submissionsByAssignment.set(sub.assignment_id, list);
    }
  }

  const lecturerAssignments: LecturerAssignmentCardData[] = assignmentsRaw.map(
    (asg) => {
      const subs = submissionsByAssignment.get(asg.id) ?? [];
      const aiGradedCount = subs.filter((s) => s.status === "ai_graded").length;
      const aiFailedCount = subs.filter((s) => s.status === "ai_failed").length;
      const gradingCount = subs.filter(
        (s) => s.status === "grading" || s.status === "submitted"
      ).length;
      const validated = subs.filter((s) => s.status === "validated");
      const validScores = validated
        .map((s) => Number(s.final_score))
        .filter((n) => Number.isFinite(n));
      const averageFinalScore =
        validScores.length > 0
          ? validScores.reduce((a, b) => a + b, 0) / validScores.length
          : null;

      return {
        id: asg.id,
        class_id: asg.class_id,
        title: asg.title,
        instructions: asg.instructions,
        question_weights: Array.isArray(asg.question_weights)
          ? asg.question_weights
          : [],
        max_score: Number(asg.max_score),
        preferred_ai_provider: asg.preferred_ai_provider,
        due_date: asg.due_date,
        allow_late_submission: asg.allow_late_submission,
        submittedCount: subs.length,
        aiGradedCount,
        aiFailedCount,
        gradingCount,
        validatedCount: validated.length,
        averageFinalScore,
      };
    }
  );

  return (
    <AppShell
      profile={profile}
      mobileTitle={`${cls.course_code} • ${cls.class_parallel}`}
      mobileSubtitle={cls.course_name}
      mobileBackHref="/dosen"
      sidebarClasses={sidebarClasses}
      sidebarClassesTitle="Kelas Diampu"
      createClassHref="/dosen"
    >
      <ClassroomTabsViewD3
        role="dosen"
        cls={cls}
        lecturerName={profile.full_name}
        studentCount={membersRes.count ?? 0}
        initialMaterials={materialsWithUrl}
        lecturerAssignments={lecturerAssignments}
        switcherClasses={switcherClasses}
      />
    </AppShell>
  );
}

export default function DosenClassPage({ params }: DosenClassPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang kelas...
        </div>
      }
    >
      <DosenClassContent params={params} />
    </Suspense>
  );
}
