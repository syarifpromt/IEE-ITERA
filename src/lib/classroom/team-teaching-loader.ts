import "server-only";

import { makeCourseParallelKey } from "@/lib/academic/personal-schedule";
import { SEED_ACADEMIC_SCHEDULES } from "@/lib/academic/seed-data";
import {
  formatTeachingTeamSummary,
  isSameLecturerIdentity,
  splitLecturerTeamNames,
} from "@/lib/classroom/team-teaching";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/supabase/config";
import type { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  AcademicScheduleRow,
  ClassLecturerRow,
  ClassRow,
  ClassStudentRosterItem,
  ClassTeachingLecturerItem,
  ProdiLecturerOption,
  ProfileRow,
  UserRole,
} from "@/types/database";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof createServerSupabaseClient>
>;

type DosenProfileBasic = Pick<
  ProfileRow,
  "id" | "full_name" | "nim_nip" | "email"
>;

export function getAuthorizedDataClient(supabase: ServerSupabaseClient) {
  return isSupabaseAdminConfigured() ? createAdminSupabaseClient() : supabase;
}

function isMissingTableError(
  err: { code?: string; message?: string } | null
): boolean {
  if (!err) return false;
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

async function safeSelectClassLecturers(
  client: ReturnType<typeof getAuthorizedDataClient>,
  classIds?: string[]
): Promise<ClassLecturerRow[]> {
  if (classIds && classIds.length === 0) return [];
  const baseQuery = client
    .from("class_lecturers")
    .select("*")
    .order("joined_at", { ascending: true });

  const { data, error } =
    classIds && classIds.length > 0
      ? await baseQuery.in("class_id", classIds)
      : await baseQuery;

  if (error) {
    if (isMissingTableError(error)) {
      return [];
    }
    return [];
  }
  return (data ?? []) as ClassLecturerRow[];
}

export function buildTeachingTeamForClass(params: {
  cls: ClassRow;
  explicitRows: ClassLecturerRow[];
  dosenById: Map<string, DosenProfileBasic>;
  allDosenProfiles: DosenProfileBasic[];
  prodiSchedules: AcademicScheduleRow[];
}): {
  teachingTeam: ClassTeachingLecturerItem[];
  teachingTeamSummary: string;
} {
  const { cls, explicitRows, dosenById, allDosenProfiles, prodiSchedules } =
    params;

  const team: ClassTeachingLecturerItem[] = [];

  // 1. Primary Creator ('koordinator')
  const creator = dosenById.get(cls.lecturer_id);
  team.push({
    id: cls.lecturer_id,
    full_name: creator?.full_name ?? "Dosen Koordinator Kelas",
    nim_nip: creator?.nim_nip ?? null,
    email: creator?.email ?? null,
    role_label: "koordinator",
    isPrimaryCreator: true,
    isRegisteredAccount: true,
  });

  // 2. Explicit co-lecturers registered in public.class_lecturers
  for (const row of explicitRows) {
    if (row.lecturer_id === cls.lecturer_id) continue;
    if (team.some((t) => t.isRegisteredAccount && t.id === row.lecturer_id)) {
      continue;
    }
    const prof = dosenById.get(row.lecturer_id);
    if (!prof) continue;
    team.push({
      id: prof.id,
      full_name: prof.full_name,
      nim_nip: prof.nim_nip,
      email: prof.email,
      role_label: row.role_label === "koordinator" ? "koordinator" : "pengajar",
      isPrimaryCreator: false,
      isRegisteredAccount: true,
    });
  }

  // 3. Co-lecturers listed in Prodi's official academic_schedules for (course_code, class_parallel)
  const courseKey = makeCourseParallelKey(cls.course_code, cls.class_parallel);
  const matchingSchedules = prodiSchedules.filter(
    (s) => makeCourseParallelKey(s.course_code, s.class_parallel) === courseKey
  );

  let schedIdx = 0;
  for (const sch of matchingSchedules) {
    for (const schedName of splitLecturerTeamNames(sch.lecturer_name)) {
      const alreadyIncluded = team.some((t) =>
        isSameLecturerIdentity(t.full_name, schedName)
      );
      if (alreadyIncluded) continue;

      const matchedProfile = allDosenProfiles.find((p) =>
        isSameLecturerIdentity(p.full_name, schedName)
      );

      if (matchedProfile) {
        if (
          !team.some(
            (t) => t.isRegisteredAccount && t.id === matchedProfile.id
          )
        ) {
          team.push({
            id: matchedProfile.id,
            full_name: matchedProfile.full_name,
            nim_nip: matchedProfile.nim_nip,
            email: matchedProfile.email,
            role_label: "pengajar",
            isPrimaryCreator: false,
            isRegisteredAccount: true,
          });
        }
      } else {
        schedIdx += 1;
        team.push({
          id: `prodi-sched-${cls.id}-${schedIdx}`,
          full_name: schedName,
          nim_nip: null,
          email: null,
          role_label: "jadwal_prodi",
          isPrimaryCreator: false,
          isRegisteredAccount: false,
        });
      }
    }
  }

  const teachingTeamSummary = formatTeachingTeamSummary(
    team.map((t) => t.full_name)
  );

  return { teachingTeam: team, teachingTeamSummary };
}

export interface EnrichedProdiClassItem extends ClassRow {
  studentCount: number;
  materialCount: number;
  assignmentCount: number;
  teachingTeam: ClassTeachingLecturerItem[];
  teachingTeamSummary: string;
  isTeachingMember: boolean;
}

export async function loadAllProdiClassesWithTeam(params: {
  supabase: ServerSupabaseClient;
  currentLecturerId?: string;
  currentLecturerName?: string;
  prodiSchedules?: AcademicScheduleRow[];
}): Promise<{
  classes: EnrichedProdiClassItem[];
  allProdiLecturers: ProdiLecturerOption[];
  lecturerNameById: Map<string, string>;
}> {
  const client = getAuthorizedDataClient(params.supabase);
  const schedules =
    params.prodiSchedules && params.prodiSchedules.length > 0
      ? params.prodiSchedules
      : SEED_ACADEMIC_SCHEDULES;

  const [classesRes, dosenProfilesRes] = await Promise.all([
    client
      .from("classes")
      .select("*")
      .order("created_at", { ascending: false }),
    client
      .from("profiles")
      .select("id, full_name, nim_nip, email")
      .eq("role", "dosen")
      .order("full_name", { ascending: true }),
  ]);

  const classRows = (classesRes.data ?? []) as ClassRow[];
  const allDosenProfiles = (dosenProfilesRes.data ?? []) as DosenProfileBasic[];
  const dosenById = new Map(allDosenProfiles.map((p) => [p.id, p]));
  const lecturerNameById = new Map(
    allDosenProfiles.map((p) => [p.id, p.full_name])
  );

  const classIds = classRows.map((c) => c.id);

  const [explicitLecturers, membersRes, materialsRes, assignmentsRes] =
    classIds.length > 0
      ? await Promise.all([
          safeSelectClassLecturers(client, classIds),
          client
            .from("class_members")
            .select("class_id")
            .in("class_id", classIds),
          client
            .from("course_materials")
            .select("class_id")
            .in("class_id", classIds),
          client
            .from("assignments")
            .select("class_id")
            .in("class_id", classIds),
        ])
      : [[], { data: [] }, { data: [] }, { data: [] }];

  const explicitByClassId = new Map<string, ClassLecturerRow[]>();
  for (const row of explicitLecturers) {
    const arr = explicitByClassId.get(row.class_id) ?? [];
    arr.push(row);
    explicitByClassId.set(row.class_id, arr);
  }

  const countBy = (rows: { class_id: string }[] | null | undefined) => {
    const map = new Map<string, number>();
    for (const r of rows ?? []) {
      map.set(r.class_id, (map.get(r.class_id) ?? 0) + 1);
    }
    return map;
  };

  const memberCounts = countBy(
    membersRes.data as { class_id: string }[] | null
  );
  const materialCounts = countBy(
    materialsRes.data as { class_id: string }[] | null
  );
  const assignmentCounts = countBy(
    assignmentsRes.data as { class_id: string }[] | null
  );

  const enriched: EnrichedProdiClassItem[] = classRows.map((cls) => {
    const { teachingTeam, teachingTeamSummary } = buildTeachingTeamForClass({
      cls,
      explicitRows: explicitByClassId.get(cls.id) ?? [],
      dosenById,
      allDosenProfiles,
      prodiSchedules: schedules,
    });

    const isTeachingMember = Boolean(
      params.currentLecturerId &&
        teachingTeam.some(
          (t) =>
            (t.isRegisteredAccount && t.id === params.currentLecturerId) ||
            (params.currentLecturerName &&
              isSameLecturerIdentity(t.full_name, params.currentLecturerName))
        )
    );

    return {
      ...cls,
      studentCount: memberCounts.get(cls.id) ?? 0,
      materialCount: materialCounts.get(cls.id) ?? 0,
      assignmentCount: assignmentCounts.get(cls.id) ?? 0,
      teachingTeam,
      teachingTeamSummary,
      isTeachingMember,
    };
  });

  return {
    classes: enriched,
    allProdiLecturers: allDosenProfiles,
    lecturerNameById,
  };
}

export async function loadClassroomDetailRosterAndTeam(params: {
  supabase: ServerSupabaseClient;
  classId: string;
  viewerId: string;
  viewerRole: UserRole;
  viewerFullName?: string;
  viewerIsProdiAdmin?: boolean;
  prodiSchedules?: AcademicScheduleRow[];
}): Promise<{
  cls: ClassRow | null;
  teachingLecturers: ClassTeachingLecturerItem[];
  teachingTeamSummary: string;
  isCurrentLecturerInTeam: boolean;
  canManageDestructiveActions: boolean;
  availableProdiLecturers: ProdiLecturerOption[];
  studentRoster: ClassStudentRosterItem[];
  lecturerNameById: Map<string, string>;
}> {
  const client = getAuthorizedDataClient(params.supabase);

  let schedules = params.prodiSchedules;
  if (!schedules || schedules.length === 0) {
    const { data: schRows } = await client
      .from("academic_schedules")
      .select("*");
    schedules =
      schRows && schRows.length > 0
        ? (schRows as AcademicScheduleRow[])
        : SEED_ACADEMIC_SCHEDULES;
  }

  const [clsRes, dosenProfilesRes, explicitLecturers, membersRes] =
    await Promise.all([
      client
        .from("classes")
        .select("*")
        .eq("id", params.classId)
        .maybeSingle<ClassRow>(),
      client
        .from("profiles")
        .select("id, full_name, nim_nip, email")
        .eq("role", "dosen")
        .order("full_name", { ascending: true }),
      safeSelectClassLecturers(client, [params.classId]),
      client
        .from("class_members")
        .select("student_id, joined_at")
        .eq("class_id", params.classId)
        .order("joined_at", { ascending: true }),
    ]);

  const cls = clsRes.data ?? null;
  const allDosenProfiles = (dosenProfilesRes.data ?? []) as DosenProfileBasic[];
  const dosenById = new Map(allDosenProfiles.map((p) => [p.id, p]));
  const lecturerNameById = new Map(
    allDosenProfiles.map((p) => [p.id, p.full_name])
  );

  if (!cls) {
    return {
      cls: null,
      teachingLecturers: [],
      teachingTeamSummary: "",
      isCurrentLecturerInTeam: false,
      canManageDestructiveActions: false,
      availableProdiLecturers: [],
      studentRoster: [],
      lecturerNameById,
    };
  }

  const { teachingTeam, teachingTeamSummary } = buildTeachingTeamForClass({
    cls,
    explicitRows: explicitLecturers,
    dosenById,
    allDosenProfiles,
    prodiSchedules: schedules,
  });

  const isCurrentLecturerInTeam =
    params.viewerRole === "dosen" &&
    teachingTeam.some(
      (t) =>
        (t.isRegisteredAccount && t.id === params.viewerId) ||
        (params.viewerFullName &&
          isSameLecturerIdentity(t.full_name, params.viewerFullName))
    );

  const canManageDestructiveActions =
    params.viewerRole === "dosen" &&
    (isCurrentLecturerInTeam || Boolean(params.viewerIsProdiAdmin));

  const memberRows = (membersRes.data ?? []) as {
    student_id: string;
    joined_at: string;
  }[];
  const studentIds = memberRows.map((m) => m.student_id);

  let studentProfiles: Pick<
    ProfileRow,
    "id" | "full_name" | "nim_nip" | "email"
  >[] = [];

  if (studentIds.length > 0) {
    const { data: profRows } = await client
      .from("profiles")
      .select("id, full_name, nim_nip, email")
      .in("id", studentIds);
    studentProfiles = (profRows ?? []) as Pick<
      ProfileRow,
      "id" | "full_name" | "nim_nip" | "email"
    >[];
  }

  const studentProfMap = new Map(studentProfiles.map((p) => [p.id, p]));

  // Only load submission counts when viewer is a Lecturer (never exposed to fellow students)
  let totalAssignments = 0;
  const submittedCountByStudent = new Map<string, number>();

  if (params.viewerRole === "dosen" && studentIds.length > 0) {
    const { data: asgRows } = await client
      .from("assignments")
      .select("id")
      .eq("class_id", params.classId);
    const asgIds = ((asgRows ?? []) as { id: string }[]).map((a) => a.id);
    totalAssignments = asgIds.length;

    if (asgIds.length > 0) {
      const { data: subRows } = await client
        .from("submissions")
        .select("student_id, assignment_id")
        .in("assignment_id", asgIds)
        .in("student_id", studentIds);
      for (const s of (subRows ?? []) as {
        student_id: string;
        assignment_id: string;
      }[]) {
        submittedCountByStudent.set(
          s.student_id,
          (submittedCountByStudent.get(s.student_id) ?? 0) + 1
        );
      }
    }
  }

  const studentRoster: ClassStudentRosterItem[] = memberRows
    .map((m) => {
      const prof = studentProfMap.get(m.student_id);
      const base: ClassStudentRosterItem = {
        student_id: m.student_id,
        full_name: prof?.full_name ?? "Mahasiswa ITERA",
        nim_nip: prof?.nim_nip ?? "-",
        joined_at: m.joined_at,
        isCurrentUser: m.student_id === params.viewerId,
      };

      if (params.viewerRole === "dosen") {
        base.email = prof?.email ?? null;
        base.submittedCount = submittedCountByStudent.get(m.student_id) ?? 0;
        base.totalAssignments = totalAssignments;
      }

      return base;
    })
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "id-ID"));

  return {
    cls,
    teachingLecturers: teachingTeam,
    teachingTeamSummary,
    isCurrentLecturerInTeam,
    canManageDestructiveActions,
    availableProdiLecturers:
      params.viewerRole === "dosen" ? allDosenProfiles : [],
    studentRoster,
    lecturerNameById,
  };
}
