import { Suspense } from "react";
import type { Metadata } from "next";
import {
  LecturerClassList,
  type LecturerClassSummary,
} from "@/components/classroom/LecturerClassList";
import { AppShell } from "@/components/layout/AppShell";
import { requireAuthenticatedProfile } from "@/lib/auth/session";
import type { ClassRow } from "@/types/database";

export const metadata: Metadata = {
  title: "Ruang Dosen — Kelas Saya",
};

async function DosenDashboardContent() {
  const { supabase, userId, profile } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    nextPath: "/dosen",
  });

  const { data: classRows } = await supabase
    .from("classes")
    .select("*")
    .eq("lecturer_id", userId)
    .order("created_at", { ascending: false });

  const classes = (classRows ?? []) as ClassRow[];
  const classIds = classes.map((c) => c.id);

  let memberCounts = new Map<string, number>();
  let materialCounts = new Map<string, number>();
  let assignmentCounts = new Map<string, number>();

  if (classIds.length > 0) {
    const [membersRes, materialsRes, assignmentsRes] = await Promise.all([
      supabase
        .from("class_members")
        .select("class_id")
        .in("class_id", classIds),
      supabase
        .from("course_materials")
        .select("class_id")
        .in("class_id", classIds),
      supabase
        .from("assignments")
        .select("class_id")
        .in("class_id", classIds),
    ]);

    memberCounts = countByClassId(membersRes.data);
    materialCounts = countByClassId(materialsRes.data);
    assignmentCounts = countByClassId(assignmentsRes.data);
  }

  const summaries: LecturerClassSummary[] = classes.map((c) => ({
    ...c,
    studentCount: memberCounts.get(c.id) ?? 0,
    materialCount: materialCounts.get(c.id) ?? 0,
    assignmentCount: assignmentCounts.get(c.id) ?? 0,
  }));

  return (
    <AppShell profile={profile}>
      <LecturerClassList
        initialClasses={summaries}
        lecturerName={profile.full_name}
        isProdiAdmin={profile.is_prodi_admin}
      />
    </AppShell>
  );
}

function countByClassId(
  rows: { class_id: string }[] | null | undefined
): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows ?? []) {
    map.set(row.class_id, (map.get(row.class_id) ?? 0) + 1);
  }
  return map;
}

export default function DosenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat ruang kelas dosen...
        </div>
      }
    >
      <DosenDashboardContent />
    </Suspense>
  );
}
