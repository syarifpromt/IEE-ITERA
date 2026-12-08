import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StudentAssignmentSubmissionView } from "@/components/classroom/StudentAssignmentSubmissionView";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import {
  getAuthorizedDataClient,
  loadClassroomDetailRosterAndTeam,
} from "@/lib/classroom/team-teaching-loader";
import type {
  StudentSafeAssignmentRow,
  StudentSafeSubmissionRow,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Detail & Pengumpulan Tugas Mahasiswa",
};

interface StudentAssignmentPageProps {
  params: Promise<{ classId: string; assignmentId: string }>;
}

async function StudentAssignmentContent({
  params,
}: StudentAssignmentPageProps) {
  const { classId, assignmentId } = await params;
  const { supabase, userId, profile, requestTimestampMs } =
    await requireAuthenticatedProfile({
      expectedRole: "mahasiswa",
      nextPath: `/mahasiswa/kelas/${classId}/tugas/${assignmentId}`,
    });

  // Verify membership
  const { data: membership } = await supabase
    .from("class_members")
    .select("id")
    .eq("class_id", classId)
    .eq("student_id", userId)
    .maybeSingle();

  if (!membership) {
    redirect("/mahasiswa");
  }

  // STRICT SECURITY: Reads ONLY from student_assignments_safe_view & student_submissions_safe_view
  const [rosterBundle, safeAssignmentRes, safeSubmissionRes] =
    await Promise.all([
      loadClassroomDetailRosterAndTeam({
        supabase,
        classId,
        viewerId: userId,
        viewerRole: "mahasiswa",
      }),
      supabase
        .from("student_assignments_safe_view")
        .select("*")
        .eq("id", assignmentId)
        .eq("class_id", classId)
        .maybeSingle<StudentSafeAssignmentRow>(),
      supabase
        .from("student_submissions_safe_view")
        .select("*")
        .eq("assignment_id", assignmentId)
        .maybeSingle<StudentSafeSubmissionRow>(),
    ]);

  const cls = rosterBundle.cls;
  const rawAssignment = safeAssignmentRes.data;

  if (!cls || !rawAssignment) {
    notFound();
  }

  const assignment: StudentSafeAssignmentRow = {
    ...rawAssignment,
    question_weights: Array.isArray(rawAssignment.question_weights)
      ? rawAssignment.question_weights
      : [],
    max_score: Number(rawAssignment.max_score),
  };

  let submission = safeSubmissionRes.data ?? null;

  // Resolve validator lecturer's name ONLY after status === 'validated'
  if (submission && submission.status === "validated") {
    const dataClient = getAuthorizedDataClient(supabase);
    const { data: valMeta } = await dataClient
      .from("submissions")
      .select("validated_by")
      .eq("id", submission.id)
      .eq("student_id", userId)
      .maybeSingle<{ validated_by: string | null }>();

    const valName = valMeta?.validated_by
      ? (rosterBundle.lecturerNameById.get(valMeta.validated_by) ?? null)
      : null;

    submission = {
      ...submission,
      validated_by_name: valName,
    };
  }

  const [questionSigned, submissionSigned] = await Promise.all([
    supabase.storage
      .from("class-materials")
      .createSignedUrl(assignment.question_pdf_path, 3600),
    submission?.submission_pdf_path
      ? supabase.storage
          .from("student-submissions")
          .createSignedUrl(submission.submission_pdf_path, 3600)
      : Promise.resolve({ data: null }),
  ]);

  const shortDueLabel = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(assignment.due_date));

  return (
    <AppShell
      profile={profile}
      mobileTitle={assignment.title}
      mobileSubtitle={`${cls.course_code} • Kelas ${cls.class_parallel}`}
      mobileBackHref={`/mahasiswa/kelas/${cls.id}`}
      mobileRightBadge={<Badge variant="gold">{shortDueLabel}</Badge>}
    >
      <StudentAssignmentSubmissionView
        cls={cls}
        lecturerName={rosterBundle.teachingTeamSummary}
        studentId={userId}
        studentNim={profile.nim_nip}
        assignment={assignment}
        initialSubmission={submission}
        questionSignedUrl={questionSigned.data?.signedUrl ?? null}
        initialSubmissionSignedUrl={submissionSigned.data?.signedUrl ?? null}
        serverNowMs={requestTimestampMs}
      />
    </AppShell>
  );
}

export default function StudentAssignmentPage({
  params,
}: StudentAssignmentPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat detail tugas mahasiswa...
        </div>
      }
    >
      <StudentAssignmentContent params={params} />
    </Suspense>
  );
}
