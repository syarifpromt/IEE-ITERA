import { Suspense } from "react";
import type { Metadata } from "next";
import {
  StudentClassList,
  type StudentClassSummary,
} from "@/components/classroom/StudentClassList";
import { AppShell } from "@/components/layout/AppShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import type { ClassRow, ProfileRow } from "@/types/database";

export const metadata: Metadata = {
  title: "Ruang Mahasiswa — Kelas Saya",
};

async function MahasiswaDashboardContent() {
  const { supabase, userId, profile } = await requireAuthenticatedProfile({
    expectedRole: "mahasiswa",
    nextPath: "/mahasiswa",
  });

  const { data: memberships } = await supabase
    .from("class_members")
    .select("class_id, joined_at")
    .eq("student_id", userId)
    .order("joined_at", { ascending: false });

  const classIds = (memberships ?? []).map((m) => m.class_id);
  let summaries: StudentClassSummary[] = [];

  if (classIds.length > 0) {
    const [classesRes, materialsRes, safeAssignmentsRes] = await Promise.all([
      supabase.from("classes").select("*").in("id", classIds),
      supabase
        .from("course_materials")
        .select("class_id")
        .in("class_id", classIds),
      supabase
        .from("student_assignments_safe_view")
        .select("class_id")
        .in("class_id", classIds),
    ]);

    const classRows = (classesRes.data ?? []) as ClassRow[];
    const lecturerIds = Array.from(new Set(classRows.map((c) => c.lecturer_id)));

    const { data: lecturers } =
      lecturerIds.length > 0
        ? await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", lecturerIds)
        : { data: [] };

    const lecturerMap = new Map(
      ((lecturers ?? []) as Pick<ProfileRow, "id" | "full_name">[]).map((l) => [
        l.id,
        l.full_name,
      ])
    );

    const materialCounts = new Map<string, number>();
    for (const m of materialsRes.data ?? []) {
      materialCounts.set(m.class_id, (materialCounts.get(m.class_id) ?? 0) + 1);
    }

    const assignmentCounts = new Map<string, number>();
    for (const a of safeAssignmentsRes.data ?? []) {
      assignmentCounts.set(
        a.class_id,
        (assignmentCounts.get(a.class_id) ?? 0) + 1
      );
    }

    const classById = new Map(classRows.map((c) => [c.id, c]));
    summaries = classIds
      .map((id) => classById.get(id))
      .filter((c): c is ClassRow => Boolean(c))
      .map((cls) => ({
        ...cls,
        lecturerName: lecturerMap.get(cls.lecturer_id) ?? "Dosen Pengampu",
        materialCount: materialCounts.get(cls.id) ?? 0,
        assignmentCount: assignmentCounts.get(cls.id) ?? 0,
      }));
  }

  return (
    <AppShell profile={profile}>
      <StudentClassList
        initialClasses={summaries}
        studentName={profile.full_name}
        studentNim={profile.nim_nip}
      />
    </AppShell>
  );
}

export default function MahasiswaPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang kelas mahasiswa...
        </div>
      }
    >
      <MahasiswaDashboardContent />
    </Suspense>
  );
}
