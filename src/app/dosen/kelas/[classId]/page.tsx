import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ClassroomTabsViewD3,
  type LecturerAssignmentCardData,
  type MaterialWithUrl,
} from "@/components/classroom/ClassroomTabsViewD3";
import { AppShell } from "@/components/layout/AppShell";
import { loadAcademicAndExamSchedules } from "@/lib/academic/schedule-loader";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  getAuthorizedDataClient,
  loadAllProdiClassesWithTeam,
  loadClassroomDetailRosterAndTeam,
} from "@/lib/classroom/team-teaching-loader";
import type {
  AssignmentRow,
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

  const dataClient = getAuthorizedDataClient(supabase);
  const scheduleBundle = await loadAcademicAndExamSchedules(supabase);

  const [rosterBundle, allClassesBundle, materialsRes, assignmentsRes] =
    await Promise.all([
      loadClassroomDetailRosterAndTeam({
        supabase,
        classId,
        viewerId: userId,
        viewerRole: "dosen",
        viewerFullName: profile.full_name,
        viewerIsProdiAdmin: profile.is_prodi_admin,
        prodiSchedules: scheduleBundle.academicSchedules,
      }),
      loadAllProdiClassesWithTeam({
        supabase,
        currentLecturerId: userId,
        currentLecturerName: profile.full_name,
        prodiSchedules: scheduleBundle.academicSchedules,
      }),
      dataClient
        .from("course_materials")
        .select("*")
        .eq("class_id", classId)
        .order("meeting_number", { ascending: true })
        .order("created_at", { ascending: true }),
      dataClient
        .from("assignments")
        .select("*")
        .eq("class_id", classId)
        .order("due_date", { ascending: false }),
    ]);

  const cls = rosterBundle.cls;
  if (!cls) {
    notFound();
  }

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

  const switcherClasses = allClasses.map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    href: `/dosen/kelas/${item.id}`,
  }));

  const materialsRaw = (materialsRes.data ?? []) as CourseMaterialRow[];
  const materialsWithUrl: MaterialWithUrl[] = await Promise.all(
    materialsRaw.map(async (mat) => {
      const { data: signed } = await dataClient.storage
        .from("class-materials")
        .createSignedUrl(mat.file_pdf_path, 3600);
      return {
        ...mat,
        signedUrl: signed?.signedUrl ?? null,
        uploadedByName:
          rosterBundle.lecturerNameById.get(mat.uploaded_by) ?? null,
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
    const { data: subRows } = await dataClient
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
        lecturerName={rosterBundle.teachingTeamSummary}
        studentCount={rosterBundle.studentRoster.length}
        initialMaterials={materialsWithUrl}
        lecturerAssignments={lecturerAssignments}
        switcherClasses={switcherClasses}
        currentUserId={userId}
        initialTeachingLecturers={rosterBundle.teachingLecturers}
        initialStudentRoster={rosterBundle.studentRoster}
        canManageDestructiveActions={rosterBundle.canManageDestructiveActions}
        availableProdiLecturers={rosterBundle.availableProdiLecturers}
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
