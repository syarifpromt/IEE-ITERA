import type {
  AcademicScheduleRow,
  CampusRoomRow,
  ExamScheduleRow,
} from "@/types/database";
import { formatScheduleRange, formatScheduleTime } from "./filter.ts";
import type {
  ParsedClassScheduleExcelRow,
  ParsedExamScheduleExcelRow,
} from "./excel-xlsx.ts";
import { isTimeRangeOverlapping, timeToMinutes } from "./personal-schedule.ts";
import { findOverlappingLecturers } from "../classroom/team-teaching.ts";
import { ACADEMIC_DAYS } from "./seed-data.ts";

export type ConflictCategory =
  | "format_error"
  | "room_conflict"
  | "class_cohort_conflict"
  | "lecturer_conflict"
  | "duplicate_entry";

export interface ScheduleConflictIssue {
  category: ConflictCategory;
  message: string;
}

export interface AuditedClassDraftRow extends ParsedClassScheduleExcelRow {
  issues: ScheduleConflictIssue[];
  hasConflict: boolean;
}

export interface ClassScheduleAuditReport {
  rows: AuditedClassDraftRow[];
  totalCount: number;
  safeCount: number;
  conflictCount: number;
  isReadyToPublish: boolean;
}

export interface AuditedExamDraftRow extends ParsedExamScheduleExcelRow {
  inferredSemester: number | null;
  issues: ScheduleConflictIssue[];
  hasConflict: boolean;
}

export interface ExamScheduleAuditReport {
  rows: AuditedExamDraftRow[];
  totalCount: number;
  safeCount: number;
  conflictCount: number;
  isReadyToPublish: boolean;
}

export function normalizeRoomKey(room: string | null | undefined): string {
  return (room ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

/**
 * Menebak semester mata kuliah TI ITERA bila kolom semester belum terisi:
 * 1) Cari dari academic_schedules berdasarkan course_code.
 * 2) Pola baku kode MK ITERA (mis. TI2105 -> Tahun 2 Semester Ganjil = Semester 3;
 *    TI3205 -> Tahun 3 Semester Genap = Semester 6).
 */
export function inferCourseSemester(
  courseCode: string,
  explicitSemester: number | null | undefined,
  prodiSchedules: AcademicScheduleRow[] = []
): number | null {
  if (
    typeof explicitSemester === "number" &&
    explicitSemester >= 1 &&
    explicitSemester <= 8
  ) {
    return explicitSemester;
  }

  const codeUpper = courseCode.trim().toUpperCase();
  const matched = prodiSchedules.find(
    (s) => s.course_code.trim().toUpperCase() === codeUpper
  );
  if (matched) return matched.semester;

  const digitMatch = /^[A-Z]{2,4}([1-4])([1-2])\d{2}$/.exec(codeUpper);
  if (digitMatch) {
    const year = Number(digitMatch[1]);
    const term = Number(digitMatch[2]);
    return (year - 1) * 2 + term;
  }

  return null;
}

/**
 * Mengaudit kumpulan draf Jadwal Kuliah (baik dari Upload Excel maupun digabung
 * dengan jadwal aktif) untuk mendeteksi tabrakan Ruangan, Kelas/Angkatan, & Dosen.
 */
export function auditClassScheduleDrafts(
  draftRows: ParsedClassScheduleExcelRow[],
  existingActiveRows: AcademicScheduleRow[] = []
): ClassScheduleAuditReport {
  const validDaysSet = new Set(ACADEMIC_DAYS.map((d) => d.toLowerCase()));

  const audited: AuditedClassDraftRow[] = draftRows.map((row) => ({
    ...row,
    issues: [],
    hasConflict: false,
  }));

  // 1. Validate individual row format
  for (const row of audited) {
    if (!row.course_code || row.course_code.trim().length < 3) {
      row.issues.push({
        category: "format_error",
        message: "Kode MK wajib diisi (minimal 3 karakter).",
      });
    }
    if (!row.course_name || row.course_name.trim().length < 3) {
      row.issues.push({
        category: "format_error",
        message: "Nama mata kuliah wajib diisi.",
      });
    }
    if (!validDaysSet.has(row.day_of_week.toLowerCase())) {
      row.issues.push({
        category: "format_error",
        message: `Hari "${row.day_of_week || "-"}" tidak valid (gunakan Senin–Sabtu).`,
      });
    }
    const sMin = timeToMinutes(row.start_time);
    const eMin = timeToMinutes(row.end_time);
    if (sMin === null || eMin === null || sMin >= eMin) {
      row.issues.push({
        category: "format_error",
        message: "Jam mulai/selesai tidak valid (jam selesai harus setelah jam mulai).",
      });
    }
    if (!row.room || row.room.trim().length < 2) {
      row.issues.push({
        category: "format_error",
        message: "Kode ruangan wajib diisi.",
      });
    }
  }

  // Build unified comparison pool (other draft rows + non-replaced active DB rows)
  const draftCourseKeys = new Set(
    audited.map(
      (r) =>
        `${r.course_code.toUpperCase()}::${r.class_parallel.toUpperCase()}::${r.day_of_week.toLowerCase()}`
    )
  );

  const externalPeers = existingActiveRows.filter(
    (ex) =>
      !draftCourseKeys.has(
        `${ex.course_code.toUpperCase()}::${ex.class_parallel.toUpperCase()}::${ex.day_of_week.toLowerCase()}`
      )
  );

  // 2. Pairwise conflict check among draft rows
  for (let i = 0; i < audited.length; i++) {
    const a = audited[i];
    if (!a.day_of_week || !a.start_time || !a.end_time) continue;

    for (let j = i + 1; j < audited.length; j++) {
      const b = audited[j];
      if (!b.day_of_week || !b.start_time || !b.end_time) continue;
      if (a.day_of_week.toLowerCase() !== b.day_of_week.toLowerCase()) continue;

      if (
        !isTimeRangeOverlapping(
          a.start_time,
          a.end_time,
          b.start_time,
          b.end_time
        )
      ) {
        continue;
      }

      const rangeB = formatScheduleRange(b.start_time, b.end_time);
      const rangeA = formatScheduleRange(a.start_time, a.end_time);

      // Duplicate same course + parallel
      if (
        a.course_code.toUpperCase() === b.course_code.toUpperCase() &&
        a.class_parallel.toUpperCase() === b.class_parallel.toUpperCase()
      ) {
        a.issues.push({
          category: "duplicate_entry",
          message: `Duplikat jadwal ${b.course_code} (${b.class_parallel}) pada baris #${b.rowNumber}.`,
        });
        b.issues.push({
          category: "duplicate_entry",
          message: `Duplikat jadwal ${a.course_code} (${a.class_parallel}) pada baris #${a.rowNumber}.`,
        });
        continue;
      }

      // Room collision
      if (
        a.room &&
        b.room &&
        normalizeRoomKey(a.room) === normalizeRoomKey(b.room)
      ) {
        a.issues.push({
          category: "room_conflict",
          message: `Tabrakan Ruang ${a.room}: beririsan dengan ${b.course_name} (${b.course_code} ${b.class_parallel}, ${rangeB}).`,
        });
        b.issues.push({
          category: "room_conflict",
          message: `Tabrakan Ruang ${b.room}: beririsan dengan ${a.course_name} (${a.course_code} ${a.class_parallel}, ${rangeA}).`,
        });
      }

      // Class / Cohort (Semester + Parallel) collision
      if (
        a.semester === b.semester &&
        a.class_parallel.toUpperCase() === b.class_parallel.toUpperCase()
      ) {
        a.issues.push({
          category: "class_cohort_conflict",
          message: `Tabrakan Kelas ${a.class_parallel} (Semester ${a.semester}): mahasiswa juga dijadwalkan ${b.course_name} (${b.course_code}, ${rangeB}).`,
        });
        b.issues.push({
          category: "class_cohort_conflict",
          message: `Tabrakan Kelas ${b.class_parallel} (Semester ${b.semester}): mahasiswa juga dijadwalkan ${a.course_name} (${a.course_code}, ${rangeA}).`,
        });
      }

      // Lecturer collision (supports single & multi-lecturer Team Teaching separated by "/" or ";")
      const sharedLecturers = findOverlappingLecturers(
        a.lecturer_name,
        b.lecturer_name
      );
      if (sharedLecturers.length > 0) {
        const sharedLabel = sharedLecturers.join(", ");
        a.issues.push({
          category: "lecturer_conflict",
          message: `Tabrakan Dosen (${sharedLabel}): juga mengajar ${b.course_code} (${b.class_parallel}) pukul ${rangeB}.`,
        });
        b.issues.push({
          category: "lecturer_conflict",
          message: `Tabrakan Dosen (${sharedLabel}): juga mengajar ${a.course_code} (${a.class_parallel}) pukul ${rangeA}.`,
        });
      }
    }

    // 3. Check against existing active schedules (when merging)
    for (const ex of externalPeers) {
      if (a.day_of_week.toLowerCase() !== ex.day_of_week.toLowerCase()) {
        continue;
      }
      if (
        !isTimeRangeOverlapping(
          a.start_time,
          a.end_time,
          ex.start_time,
          ex.end_time
        )
      ) {
        continue;
      }

      const rangeEx = formatScheduleRange(ex.start_time, ex.end_time);

      if (
        a.room &&
        ex.room &&
        normalizeRoomKey(a.room) === normalizeRoomKey(ex.room)
      ) {
        a.issues.push({
          category: "room_conflict",
          message: `Tabrakan Ruang ${a.room} dgn jadwal aktif: ${ex.course_name} (${ex.course_code} ${ex.class_parallel}, ${rangeEx}).`,
        });
      }

      if (
        a.semester === ex.semester &&
        a.class_parallel.toUpperCase() === ex.class_parallel.toUpperCase()
      ) {
        a.issues.push({
          category: "class_cohort_conflict",
          message: `Tabrakan Kelas ${a.class_parallel} (Sem ${a.semester}) dgn jadwal aktif: ${ex.course_name} (${ex.course_code}, ${rangeEx}).`,
        });
      }

      const sharedActiveLecturers = findOverlappingLecturers(
        a.lecturer_name,
        ex.lecturer_name
      );
      if (sharedActiveLecturers.length > 0) {
        a.issues.push({
          category: "lecturer_conflict",
          message: `Tabrakan Dosen (${sharedActiveLecturers.join(", ")}) dgn jadwal aktif: ${ex.course_code} (${ex.class_parallel}, ${rangeEx}).`,
        });
      }
    }
  }

  let conflictCount = 0;
  for (const row of audited) {
    row.hasConflict = row.issues.length > 0;
    if (row.hasConflict) conflictCount += 1;
  }

  return {
    rows: audited,
    totalCount: audited.length,
    safeCount: audited.length - conflictCount,
    conflictCount,
    isReadyToPublish: audited.length > 0 && conflictCount === 0,
  };
}

/**
 * Mengaudit kumpulan draf Jadwal Ujian UTS / UAS untuk mendeteksi:
 * - Tabrakan Antar Kelas / Angkatan (mis. Kelas RD ujian Ergonomi & Penelitian Operasional di hari & jam yang sama)
 * - Tabrakan Ruang Ujian
 * - Tabrakan Dosen Pengampu
 */
export function auditExamScheduleDrafts(
  draftRows: ParsedExamScheduleExcelRow[],
  prodiSchedules: AcademicScheduleRow[] = [],
  existingActiveExams: ExamScheduleRow[] = []
): ExamScheduleAuditReport {
  const lecturerLookup = new Map<string, string>();
  for (const s of prodiSchedules) {
    lecturerLookup.set(
      `${s.course_code.toUpperCase()}::${s.class_parallel.toUpperCase()}`,
      s.lecturer_name
    );
  }

  const audited: AuditedExamDraftRow[] = draftRows.map((row) => {
    const inferredSemester = inferCourseSemester(
      row.course_code,
      row.semester,
      prodiSchedules
    );
    const resolvedLecturer =
      row.lecturer_name ||
      lecturerLookup.get(
        `${row.course_code.toUpperCase()}::${row.class_parallel.toUpperCase()}`
      ) ||
      "";

    return {
      ...row,
      lecturer_name: resolvedLecturer,
      inferredSemester,
      issues: [],
      hasConflict: false,
    };
  });

  // 1. Format checks
  for (const row of audited) {
    if (!row.course_code || row.course_code.trim().length < 3) {
      row.issues.push({
        category: "format_error",
        message: "Kode MK wajib diisi.",
      });
    }
    if (!row.course_name || row.course_name.trim().length < 3) {
      row.issues.push({
        category: "format_error",
        message: "Nama mata kuliah wajib diisi.",
      });
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(row.exam_date)) {
      row.issues.push({
        category: "format_error",
        message: `Tanggal "${row.exam_date || "-"}" harus berformat YYYY-MM-DD (contoh: 2026-12-14).`,
      });
    }
    const sMin = timeToMinutes(row.start_time);
    const eMin = timeToMinutes(row.end_time);
    if (sMin === null || eMin === null || sMin >= eMin) {
      row.issues.push({
        category: "format_error",
        message: "Jam mulai/selesai ujian tidak valid.",
      });
    }
    if (!row.room || row.room.trim().length < 2) {
      row.issues.push({
        category: "format_error",
        message: "Ruang ujian wajib diisi.",
      });
    }
  }

  const draftExamKeys = new Set(
    audited.map(
      (r) =>
        `${r.exam_type}::${r.course_code.toUpperCase()}::${r.class_parallel.toUpperCase()}`
    )
  );

  const externalExams = existingActiveExams.filter(
    (ex) =>
      !draftExamKeys.has(
        `${ex.exam_type}::${ex.course_code.toUpperCase()}::${ex.class_parallel.toUpperCase()}`
      )
  );

  // 2. Pairwise exam conflict checks
  for (let i = 0; i < audited.length; i++) {
    const a = audited[i];
    if (!a.exam_date || !a.start_time || !a.end_time) continue;

    for (let j = i + 1; j < audited.length; j++) {
      const b = audited[j];

      // Exact duplicate (exam_type + course_code + class_parallel) even on different dates
      if (
        a.exam_type === b.exam_type &&
        a.course_code.toUpperCase() === b.course_code.toUpperCase() &&
        a.class_parallel.toUpperCase() === b.class_parallel.toUpperCase()
      ) {
        a.issues.push({
          category: "duplicate_entry",
          message: `Duplikat ${b.exam_type} ${b.course_code} (${b.class_parallel}) dengan baris #${b.rowNumber}.`,
        });
        b.issues.push({
          category: "duplicate_entry",
          message: `Duplikat ${a.exam_type} ${a.course_code} (${a.class_parallel}) dengan baris #${a.rowNumber}.`,
        });
        continue;
      }

      if (a.exam_date !== b.exam_date) continue;
      if (
        !isTimeRangeOverlapping(
          a.start_time,
          a.end_time,
          b.start_time,
          b.end_time
        )
      ) {
        continue;
      }

      const rangeB = formatScheduleRange(b.start_time, b.end_time);
      const rangeA = formatScheduleRange(a.start_time, a.end_time);

      // Room collision
      if (
        a.room &&
        b.room &&
        normalizeRoomKey(a.room) === normalizeRoomKey(b.room)
      ) {
        a.issues.push({
          category: "room_conflict",
          message: `Tabrakan Ruang ${a.room}: dipakai bersamaan oleh ${b.exam_type} ${b.course_name} (${b.class_parallel}, ${rangeB}).`,
        });
        b.issues.push({
          category: "room_conflict",
          message: `Tabrakan Ruang ${b.room}: dipakai bersamaan oleh ${a.exam_type} ${a.course_name} (${a.class_parallel}, ${rangeA}).`,
        });
      }

      // Same Parallel Class & Same Cohort/Semester collision (e.g. Kelas RD Ergonomi vs Penelitian Operasional at Tuesday 13:00!)
      const sameParallel =
        a.class_parallel.toUpperCase() === b.class_parallel.toUpperCase();
      const sameCohort =
        a.inferredSemester === null ||
        b.inferredSemester === null ||
        a.inferredSemester === b.inferredSemester;

      if (sameParallel && sameCohort) {
        const semLabel = a.inferredSemester
          ? ` Semester ${a.inferredSemester}`
          : "";
        a.issues.push({
          category: "class_cohort_conflict",
          message: `Tabrakan Kelas ${a.class_parallel}${semLabel}: beririsan jam ujian dengan ${b.course_name} (${b.course_code}, ${rangeB}).`,
        });
        b.issues.push({
          category: "class_cohort_conflict",
          message: `Tabrakan Kelas ${b.class_parallel}${semLabel}: beririsan jam ujian dengan ${a.course_name} (${a.course_code}, ${rangeA}).`,
        });
      }

      // Same Lecturer collision (supports Team Teaching multi-lecturer lists)
      const sharedExamLecturers = findOverlappingLecturers(
        a.lecturer_name,
        b.lecturer_name
      );
      if (sharedExamLecturers.length > 0) {
        const sharedLabel = sharedExamLecturers.join(", ");
        a.issues.push({
          category: "lecturer_conflict",
          message: `Tabrakan Dosen (${sharedLabel}): juga terjadwal pada ${b.exam_type} ${b.course_code} (${b.class_parallel}, ${rangeB}).`,
        });
        b.issues.push({
          category: "lecturer_conflict",
          message: `Tabrakan Dosen (${sharedLabel}): juga terjadwal pada ${a.exam_type} ${a.course_code} (${a.class_parallel}, ${rangeA}).`,
        });
      }
    }

    // 3. Check against existing active exams (when merging)
    for (const ex of externalExams) {
      if (a.exam_date !== ex.exam_date) continue;
      if (
        !isTimeRangeOverlapping(
          a.start_time,
          a.end_time,
          ex.start_time,
          ex.end_time
        )
      ) {
        continue;
      }

      const rangeEx = formatScheduleRange(ex.start_time, ex.end_time);
      const exSem = inferCourseSemester(
        ex.course_code,
        ex.semester,
        prodiSchedules
      );
      const exLecturer =
        lecturerLookup.get(
          `${ex.course_code.toUpperCase()}::${ex.class_parallel.toUpperCase()}`
        ) ?? "";

      if (
        a.room &&
        ex.room &&
        normalizeRoomKey(a.room) === normalizeRoomKey(ex.room)
      ) {
        a.issues.push({
          category: "room_conflict",
          message: `Tabrakan Ruang ${a.room} dgn ujian aktif: ${ex.exam_type} ${ex.course_name} (${ex.class_parallel}, ${rangeEx}).`,
        });
      }

      const sameParallel =
        a.class_parallel.toUpperCase() === ex.class_parallel.toUpperCase();
      const sameCohort =
        a.inferredSemester === null ||
        exSem === null ||
        a.inferredSemester === exSem;

      if (sameParallel && sameCohort) {
        a.issues.push({
          category: "class_cohort_conflict",
          message: `Tabrakan Kelas ${a.class_parallel} dgn ujian aktif: ${ex.exam_type} ${ex.course_name} (${ex.course_code}, ${rangeEx}).`,
        });
      }

      const sharedActiveExamLecturers = findOverlappingLecturers(
        a.lecturer_name,
        exLecturer
      );
      if (sharedActiveExamLecturers.length > 0) {
        a.issues.push({
          category: "lecturer_conflict",
          message: `Tabrakan Dosen (${sharedActiveExamLecturers.join(", ")}) dgn ujian aktif: ${ex.exam_type} ${ex.course_code} (${ex.class_parallel}, ${rangeEx}).`,
        });
      }
    }
  }

  let conflictCount = 0;
  for (const row of audited) {
    row.hasConflict = row.issues.length > 0;
    if (row.hasConflict) conflictCount += 1;
  }

  return {
    rows: audited,
    totalCount: audited.length,
    safeCount: audited.length - conflictCount,
    conflictCount,
    isReadyToPublish: audited.length > 0 && conflictCount === 0,
  };
}

// ============================================================================
// Room Availability Finder (1-Click Empty Room Recommender)
// ============================================================================

export interface OccupiedSlotBooking {
  id?: string;
  dayOrDate: string; // e.g. "Senin" or "2026-12-14"
  start_time: string;
  end_time: string;
  room: string;
  label: string; // e.g. "TI2103 (RA)"
}

export interface RoomAvailabilityResult {
  availableRooms: CampusRoomRow[];
  occupiedRooms: {
    room: CampusRoomRow;
    usedByLabels: string[];
  }[];
}

export function recommendRoomsForTimeSlot(params: {
  campusRooms: CampusRoomRow[];
  bookings: OccupiedSlotBooking[];
  dayOrDate: string;
  startTime: string;
  endTime: string;
  excludeBookingId?: string;
}): RoomAvailabilityResult {
  const {
    campusRooms,
    bookings,
    dayOrDate,
    startTime,
    endTime,
    excludeBookingId,
  } = params;

  const targetDayKey = dayOrDate.trim().toLowerCase();
  const normStart = formatScheduleTime(startTime);
  const normEnd = formatScheduleTime(endTime);
  const validRange =
    timeToMinutes(normStart) !== null &&
    timeToMinutes(normEnd) !== null &&
    timeToMinutes(normStart)! < timeToMinutes(normEnd)!;

  const occupiedMap = new Map<string, string[]>();

  if (targetDayKey && validRange) {
    for (const b of bookings) {
      if (excludeBookingId && b.id === excludeBookingId) continue;
      if (b.dayOrDate.trim().toLowerCase() !== targetDayKey) continue;
      if (!isTimeRangeOverlapping(normStart, normEnd, b.start_time, b.end_time)) {
        continue;
      }
      const rKey = normalizeRoomKey(b.room);
      if (!rKey) continue;
      const list = occupiedMap.get(rKey) ?? [];
      list.push(b.label);
      occupiedMap.set(rKey, list);
    }
  }

  const activeRooms = campusRooms.filter((r) => r.is_active);
  const availableRooms: CampusRoomRow[] = [];
  const occupiedRooms: { room: CampusRoomRow; usedByLabels: string[] }[] = [];

  for (const room of activeRooms) {
    const usedBy = occupiedMap.get(normalizeRoomKey(room.room_code));
    if (usedBy && usedBy.length > 0) {
      occupiedRooms.push({ room, usedByLabels: usedBy });
    } else {
      availableRooms.push(room);
    }
  }

  return { availableRooms, occupiedRooms };
}
