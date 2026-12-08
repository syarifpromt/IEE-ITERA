import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ErgonomicGradingWorkspace,
  type GradingStudentSubmissionItem,
  type NotSubmittedStudentItem,
} from "@/components/grading/ErgonomicGradingWorkspace";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import { getAuthorizedDataClient } from "@/lib/classroom/team-teaching-loader";
import type {
  AssignmentRow,
  ClassRow,
  ProfileRow,
  SubmissionRow,
} from "@/types/database";

export const metadata: Metadata = {
  title: "Workspace Validasi Tugas & Evaluasi AI Dosen",
};

interface DosenGradingPageProps {
  params: Promise<{ classId: string; assignmentId: string }>;
  searchParams: Promise<{ submission?: string }>;
}

async function DosenGradingWorkspaceContent({
  params,
  searchParams,
}: DosenGradingPageProps) {
  const [{ classId, assignmentId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);

  const { supabase } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    nextPath: `/dosen/kelas/${classId}/tugas/${assignmentId}`,
  });

  const dataClient = getAuthorizedDataClient(supabase);

  const { data: cls } = await dataClient
    .from("classes")
    .select("*")
    .eq("id", classId)
    .maybeSingle<ClassRow>();

  if (!cls) notFound();

  const { data: rawAssignment } = await dataClient
    .from("assignments")
    .select("*")
    .eq("id", assignmentId)
    .eq("class_id", classId)
    .maybeSingle<AssignmentRow>();

  if (!rawAssignment) notFound();

  const assignment: AssignmentRow = {
    ...rawAssignment,
    question_weights: Array.isArray(rawAssignment.question_weights)
      ? rawAssignment.question_weights
      : [],
    max_score: Number(rawAssignment.max_score),
  };

  const [
    submissionsRes,
    classMembersRes,
    dosenProfilesRes,
    questionSigned,
    keySigned,
  ] = await Promise.all([
    dataClient
      .from("submissions")
      .select("*")
      .eq("assignment_id", assignmentId)
      .order("submitted_at", { ascending: true }),
    dataClient
      .from("class_members")
      .select("student_id")
      .eq("class_id", classId),
    dataClient
      .from("profiles")
      .select("id, full_name")
      .eq("role", "dosen"),
    dataClient.storage
      .from("class-materials")
      .createSignedUrl(assignment.question_pdf_path, 3600),
    dataClient.storage
      .from("answer-keys")
      .createSignedUrl(assignment.answer_key_pdf_path, 3600),
  ]);

  const submissions = (submissionsRes.data ?? []) as SubmissionRow[];
  const enrolledStudentIds = (classMembersRes.data ?? []).map(
    (m) => (m as { student_id: string }).student_id
  );
  const submittedStudentIdSet = new Set(submissions.map((s) => s.student_id));
  const allStudentIds = Array.from(
    new Set([...submissions.map((s) => s.student_id), ...enrolledStudentIds])
  );
  const submissionPaths = submissions.map((s) => s.submission_pdf_path);

  const dosenNameMap = new Map(
    (
      (dosenProfilesRes.data ?? []) as Pick<ProfileRow, "id" | "full_name">[]
    ).map((d) => [d.id, d.full_name])
  );

  const [studentProfilesRes, batchSignedRes] = await Promise.all([
    allStudentIds.length > 0
      ? dataClient
          .from("profiles")
          .select("id, full_name, nim_nip")
          .in("id", allStudentIds)
      : Promise.resolve({ data: [] }),
    submissionPaths.length > 0
      ? dataClient.storage
          .from("student-submissions")
          .createSignedUrls(submissionPaths, 3600)
      : Promise.resolve({ data: [] }),
  ]);

  const studentMap = new Map(
    (
      (studentProfilesRes.data ?? []) as Pick<
        ProfileRow,
        "id" | "full_name" | "nim_nip"
      >[]
    ).map((p) => [p.id, p])
  );

  const signedUrlByPath = new Map<string, string>();
  for (const entry of batchSignedRes.data ?? []) {
    if (entry.path && entry.signedUrl) {
      signedUrlByPath.set(entry.path, entry.signedUrl);
    }
  }

  const items: GradingStudentSubmissionItem[] = submissions.map((sub) => {
    const profile = studentMap.get(sub.student_id);
    return {
      submission: sub,
      studentName: profile?.full_name ?? "Mahasiswa",
      studentNim: profile?.nim_nip ?? "-",
      signedSubmissionUrl: signedUrlByPath.get(sub.submission_pdf_path) ?? null,
      validatedByName: sub.validated_by
        ? (dosenNameMap.get(sub.validated_by) ?? null)
        : null,
    };
  });

  const notSubmittedStudents: NotSubmittedStudentItem[] = enrolledStudentIds
    .filter((id) => !submittedStudentIdSet.has(id))
    .map((id) => {
      const profile = studentMap.get(id);
      return {
        studentId: id,
        studentName: profile?.full_name ?? "Mahasiswa",
        studentNim: profile?.nim_nip ?? "-",
      };
    })
    .sort((a, b) => a.studentName.localeCompare(b.studentName, "id"));

  return (
    <ErgonomicGradingWorkspace
      cls={cls}
      assignment={assignment}
      items={items}
      notSubmittedStudents={notSubmittedStudents}
      totalEnrolledCount={Math.max(enrolledStudentIds.length, items.length)}
      initialSubmissionId={resolvedSearchParams.submission ?? null}
      questionSignedUrl={questionSigned.data?.signedUrl ?? null}
      answerKeySignedUrl={keySigned.data?.signedUrl ?? null}
    />
  );
}

export default function DosenGradingWorkspacePage({
  params,
  searchParams,
}: DosenGradingPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang validasi tugas &amp; evaluasi AI dosen...
        </div>
      }
    >
      <DosenGradingWorkspaceContent
        params={params}
        searchParams={searchParams}
      />
    </Suspense>
  );
}
