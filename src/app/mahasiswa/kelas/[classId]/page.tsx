import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  ClassroomTabsViewD3,
  type MaterialWithUrl,
  type StudentAssignmentCardData,
} from "@/components/classroom/ClassroomTabsViewD3";
import { AppShell } from "@/components/layout/AppShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { loadClassroomDetailRosterAndTeam } from "@/lib/classroom/team-teaching-loader";
import type {
  ClassRow,
  CourseMaterialRow,
  StudentSafeAssignmentRow,
  StudentSafeSubmissionRow,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Ruang Kelas Mahasiswa",
};

interface MahasiswaClassPageProps {
  params: Promise<{ classId: string }>;
}

async function MahasiswaClassContent({ params }: MahasiswaClassPageProps) {
  const { classId } = await params;
  const { supabase, userId, profile, requestTimestampMs } =
    await requireAuthenticatedProfile({
      expectedRole: "mahasiswa",
      nextPath: `/mahasiswa/kelas/${classId}`,
    });

  // Verify student enrollment
  const { data: membership } = await supabase
    .from("class_members")
    .select("id")
    .eq("class_id", classId)
    .eq("student_id", userId)
    .maybeSingle();

  if (!membership) {
    redirect("/mahasiswa");
  }

  // STRICT SECURITY: Mahasiswa ONLY reads safe views for assignments & submissions,
  // and studentRoster is strictly scrubbed of fellow students' emails on the server.
  const [
    rosterBundle,
    materialsRes,
    safeAssignmentsRes,
    safeSubmissionsRes,
    enrolledMembersRes,
  ] = await Promise.all([
    loadClassroomDetailRosterAndTeam({
      supabase,
      classId,
      viewerId: userId,
      viewerRole: "mahasiswa",
    }),
    supabase
      .from("course_materials")
      .select("*")
      .eq("class_id", classId)
      .order("meeting_number", { ascending: true })
      .order("created_at", { ascending: true }),
    supabase
      .from("student_assignments_safe_view")
      .select("*")
      .eq("class_id", classId)
      .order("due_date", { ascending: false }),
    supabase.from("student_submissions_safe_view").select("*"),
    supabase
      .from("class_members")
      .select("class_id")
      .eq("student_id", userId),
  ]);

  const cls = rosterBundle.cls;
  if (!cls) {
    notFound();
  }

  const enrolledClassIds = (enrolledMembersRes.data ?? []).map(
    (m) => (m as { class_id: string }).class_id
  );
  let enrolledClasses: Pick<
    ClassRow,
    "id" | "course_code" | "course_name" | "class_parallel"
  >[] = [];
  if (enrolledClassIds.length > 0) {
    const { data: clsRows } = await supabase
      .from("classes")
      .select("id, course_code, course_name, class_parallel")
      .in("id", enrolledClassIds);
    enrolledClasses = (clsRows ?? []) as Pick<
      ClassRow,
      "id" | "course_code" | "course_name" | "class_parallel"
    >[];
  }

  const sidebarClasses = enrolledClasses.map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    metaText: item.course_code,
    href: `/mahasiswa/kelas/${item.id}`,
    isActive: item.id === cls.id,
  }));
  const switcherClasses = enrolledClasses.map((item) => ({
    id: item.id,
    course_code: item.course_code,
    course_name: item.course_name,
    class_parallel: item.class_parallel,
    href: `/mahasiswa/kelas/${item.id}`,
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
        uploadedByName:
          rosterBundle.lecturerNameById.get(mat.uploaded_by) ?? null,
      };
    })
  );

  const safeAssignments = (safeAssignmentsRes.data ??
    []) as StudentSafeAssignmentRow[];
  const safeSubmissions = (safeSubmissionsRes.data ??
    []) as StudentSafeSubmissionRow[];

  const submissionByAssignmentId = new Map(
    safeSubmissions.map((s) => [s.assignment_id, s])
  );

  const studentAssignments: StudentAssignmentCardData[] = safeAssignments.map(
    (assignment) => ({
      assignment: {
        ...assignment,
        question_weights: Array.isArray(assignment.question_weights)
          ? assignment.question_weights
          : [],
        max_score: Number(assignment.max_score),
      },
      submission: submissionByAssignmentId.get(assignment.id) ?? null,
    })
  );

  return (
    <AppShell
      profile={profile}
      mobileTitle={`${cls.course_code} • ${cls.class_parallel}`}
      mobileSubtitle={cls.course_name}
      mobileBackHref="/mahasiswa"
      sidebarClasses={sidebarClasses}
      sidebarClassesTitle="Kelas Diikuti"
      createClassHref="/mahasiswa"
    >
      <ClassroomTabsViewD3
        role="mahasiswa"
        cls={cls}
        lecturerName={rosterBundle.teachingTeamSummary}
        studentCount={rosterBundle.studentRoster.length}
        initialMaterials={materialsWithUrl}
        studentAssignments={studentAssignments}
        switcherClasses={switcherClasses}
        serverNowMs={requestTimestampMs}
        currentUserId={userId}
        initialTeachingLecturers={rosterBundle.teachingLecturers}
        initialStudentRoster={rosterBundle.studentRoster}
        canManageDestructiveActions={false}
      />
    </AppShell>
  );
}

export default function MahasiswaClassPage({
  params,
}: MahasiswaClassPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang kelas...
        </div>
      }
    >
      <MahasiswaClassContent params={params} />
    </Suspense>
  );
}
