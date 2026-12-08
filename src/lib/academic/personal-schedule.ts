import { z } from "zod";
import type {
  AcademicScheduleRow,
  ClassRow,
  ExamMode,
  ExamScheduleRow,
  ExamType,
} from "@/types/database";
import { formatScheduleTime } from "./filter.ts";
import { ACADEMIC_DAYS, EXAM_MODES, EXAM_TYPES } from "./seed-data.ts";

export interface PersonalClassContext extends ClassRow {
  lecturerName?: string;
  studentCount?: number;
  materialCount?: number;
  assignmentCount?: number;
}

export type ScheduleSourceType = "class_override" | "prodi_sync" | "unscheduled";

export interface ResolvedPersonalClassSchedule {
  classId: string;
  course_code: string;
  course_name: string;
  class_parallel: string;
  academic_year: string;
  join_code: string;
  lecturerName: string;
  studentCount: number;
  materialCount: number;
  assignmentCount: number;
  isScheduled: boolean;
  source: ScheduleSourceType;
  sks: number | null;
  semester: number | null;
  day_of_week: string | null;
  start_time: string | null;
  end_time: string | null;
  room: string | null;
  hasConflict: boolean;
  conflictCourseLabels: string[];
}

export interface PersonalClassScheduleSummary {
  items: ResolvedPersonalClassSchedule[];
  scheduledItems: ResolvedPersonalClassSchedule[];
  unscheduledItems: ResolvedPersonalClassSchedule[];
  byDay: Record<string, ResolvedPersonalClassSchedule[]>;
  totalClasses: number;
  totalSks: number;
  conflictCount: number;
}

export type ExamCountdownState = "today" | "tomorrow" | "upcoming" | "completed";

export interface ResolvedPersonalExamItem extends ExamScheduleRow {
  classId: string | null;
  lecturerName: string | null;
  sks: number | null;
  countdownState: ExamCountdownState;
  daysDelta: number;
  countdownLabel: string;
  formattedLongDate: string;
  hasConflict: boolean;
  conflictExamLabels: string[];
}

export interface TodayScheduleHighlight {
  wibDayName: string;
  isSunday: boolean;
  displayDayName: string;
  isShowingToday: boolean;
  sessions: (ResolvedPersonalClassSchedule & {
    liveState: "ongoing" | "upcoming" | "finished";
  })[];
  nextExam: ResolvedPersonalExamItem | null;
}

const DAY_INDEX_MAP: Record<string, number> = ACADEMIC_DAYS.reduce(
  (acc, day, idx) => {
    acc[day.toLowerCase()] = idx;
    return acc;
  },
  {} as Record<string, number>
);

const JS_DAY_TO_INDONESIAN = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

export function makeCourseParallelKey(
  courseCode: string,
  classParallel: string
): string {
  return `${courseCode.trim().toUpperCase()}::${classParallel.trim().toUpperCase()}`;
}

export function timeToMinutes(timeValue: string | null | undefined): number | null {
  if (!timeValue) return null;
  const parts = timeValue.trim().split(":");
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export function isTimeRangeOverlapping(
  startA: string | null | undefined,
  endA: string | null | undefined,
  startB: string | null | undefined,
  endB: string | null | undefined
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  if (sA === null || eA === null || sB === null || eB === null) return false;
  return sA < eB && sB < eA;
}

export function formatIndonesianExamLongDate(isoDateStr: string): string {
  const parts = isoDateStr.trim().split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDateStr;
  }
  const utcNoon = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  if (Number.isNaN(utcNoon.getTime())) return isoDateStr;
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(utcNoon);
}

function getWibCalendarParts(refDate: Date): {
  year: number;
  month: number;
  day: number;
  isoDate: string;
  dayName: string;
  minutesNow: number;
} {
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const shifted = new Date(refDate.getTime() + wibOffsetMs);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const jsDay = shifted.getUTCDay();
  const hours = shifted.getUTCHours();
  const mins = shifted.getUTCMinutes();
  const isoDate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  return {
    year,
    month,
    day,
    isoDate,
    dayName: JS_DAY_TO_INDONESIAN[jsDay] ?? "Senin",
    minutesNow: hours * 60 + mins,
  };
}

function computeCalendarDaysDiff(fromIsoDate: string, toIsoDate: string): number {
  const [fy, fm, fd] = fromIsoDate.split("-").map(Number);
  const [ty, tm, td] = toIsoDate.split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (24 * 60 * 60 * 1000));
}

export function resolvePersonalClassSchedules(
  classes: PersonalClassContext[],
  prodiSchedules: AcademicScheduleRow[]
): PersonalClassScheduleSummary {
  const prodiMap = new Map<string, AcademicScheduleRow>();
  for (const row of prodiSchedules) {
    const key = makeCourseParallelKey(row.course_code, row.class_parallel);
    if (!prodiMap.has(key)) {
      prodiMap.set(key, row);
    }
  }

  const rawItems: ResolvedPersonalClassSchedule[] = classes.map((cls) => {
    const key = makeCourseParallelKey(cls.course_code, cls.class_parallel);
    const matchedProdi = prodiMap.get(key);

    const hasExplicitOverride = Boolean(
      cls.day_of_week &&
        cls.day_of_week.trim().length > 0 &&
        cls.start_time &&
        cls.end_time &&
        cls.room &&
        cls.room.trim().length > 0
    );

    const day_of_week = hasExplicitOverride
      ? cls.day_of_week!.trim()
      : (matchedProdi?.day_of_week ?? null);
    const start_time = hasExplicitOverride
      ? cls.start_time!
      : (matchedProdi?.start_time ?? null);
    const end_time = hasExplicitOverride
      ? cls.end_time!
      : (matchedProdi?.end_time ?? null);
    const room = hasExplicitOverride
      ? cls.room!.trim()
      : (matchedProdi?.room ?? null);
    const sks =
      typeof cls.sks === "number" && cls.sks > 0
        ? cls.sks
        : (matchedProdi?.sks ?? null);
    const semester = matchedProdi?.semester ?? null;

    const isScheduled = Boolean(day_of_week && start_time && end_time && room);
    const source: ScheduleSourceType = hasExplicitOverride
      ? "class_override"
      : matchedProdi && isScheduled
        ? "prodi_sync"
        : "unscheduled";

    return {
      classId: cls.id,
      course_code: cls.course_code.trim().toUpperCase(),
      course_name: cls.course_name,
      class_parallel: cls.class_parallel.trim().toUpperCase(),
      academic_year: cls.academic_year,
      join_code: cls.join_code,
      lecturerName:
        cls.lecturerName ?? matchedProdi?.lecturer_name ?? "Dosen Pengampu",
      studentCount: cls.studentCount ?? 0,
      materialCount: cls.materialCount ?? 0,
      assignmentCount: cls.assignmentCount ?? 0,
      isScheduled,
      source,
      sks,
      semester,
      day_of_week,
      start_time,
      end_time,
      room,
      hasConflict: false,
      conflictCourseLabels: [],
    };
  });

  // Sort scheduled items by Day (Senin..Sabtu), then Start Time, then Course Code
  rawItems.sort((a, b) => {
    if (a.isScheduled !== b.isScheduled) return a.isScheduled ? -1 : 1;
    const dayA = a.day_of_week
      ? (DAY_INDEX_MAP[a.day_of_week.toLowerCase()] ?? 98)
      : 99;
    const dayB = b.day_of_week
      ? (DAY_INDEX_MAP[b.day_of_week.toLowerCase()] ?? 98)
      : 99;
    if (dayA !== dayB) return dayA - dayB;
    const timeDiff = formatScheduleTime(a.start_time ?? "").localeCompare(
      formatScheduleTime(b.start_time ?? "")
    );
    if (timeDiff !== 0) return timeDiff;
    return a.course_code.localeCompare(b.course_code);
  });

  // Detect same-day overlapping sessions
  for (let i = 0; i < rawItems.length; i++) {
    const itemA = rawItems[i];
    if (!itemA.isScheduled || !itemA.day_of_week) continue;

    for (let j = i + 1; j < rawItems.length; j++) {
      const itemB = rawItems[j];
      if (!itemB.isScheduled || !itemB.day_of_week) continue;
      if (itemA.day_of_week.toLowerCase() !== itemB.day_of_week.toLowerCase()) {
        continue;
      }

      if (
        isTimeRangeOverlapping(
          itemA.start_time,
          itemA.end_time,
          itemB.start_time,
          itemB.end_time
        )
      ) {
        itemA.hasConflict = true;
        itemB.hasConflict = true;
        itemA.conflictCourseLabels.push(
          `${itemB.course_code} (${itemB.class_parallel})`
        );
        itemB.conflictCourseLabels.push(
          `${itemA.course_code} (${itemA.class_parallel})`
        );
      }
    }
  }

  const byDay: Record<string, ResolvedPersonalClassSchedule[]> = {};
  for (const day of ACADEMIC_DAYS) {
    byDay[day] = [];
  }
  const scheduledItems: ResolvedPersonalClassSchedule[] = [];
  const unscheduledItems: ResolvedPersonalClassSchedule[] = [];
  let totalSks = 0;
  let conflictCount = 0;

  for (const item of rawItems) {
    if (typeof item.sks === "number") {
      totalSks += item.sks;
    }
    if (item.hasConflict) {
      conflictCount += 1;
    }
    if (item.isScheduled && item.day_of_week) {
      scheduledItems.push(item);
      const canonicalDay =
        ACADEMIC_DAYS.find(
          (d) => d.toLowerCase() === item.day_of_week!.toLowerCase()
        ) ?? item.day_of_week;
      if (!byDay[canonicalDay]) {
        byDay[canonicalDay] = [];
      }
      byDay[canonicalDay].push(item);
    } else {
      unscheduledItems.push(item);
    }
  }

  return {
    items: rawItems,
    scheduledItems,
    unscheduledItems,
    byDay,
    totalClasses: rawItems.length,
    totalSks,
    conflictCount,
  };
}

export function resolvePersonalExamSchedules(
  classes: PersonalClassContext[],
  examSchedules: ExamScheduleRow[],
  prodiSchedules: AcademicScheduleRow[] = [],
  referenceDate: Date = new Date()
): ResolvedPersonalExamItem[] {
  const classByKey = new Map<string, PersonalClassContext>();
  for (const cls of classes) {
    classByKey.set(
      makeCourseParallelKey(cls.course_code, cls.class_parallel),
      cls
    );
  }

  const prodiByKey = new Map<string, AcademicScheduleRow>();
  for (const sch of prodiSchedules) {
    const k = makeCourseParallelKey(sch.course_code, sch.class_parallel);
    if (!prodiByKey.has(k)) prodiByKey.set(k, sch);
  }

  const wibNow = getWibCalendarParts(referenceDate);

  const matched = examSchedules
    .filter((exam) =>
      classByKey.has(
        makeCourseParallelKey(exam.course_code, exam.class_parallel)
      )
    )
    .map((exam): ResolvedPersonalExamItem => {
      const key = makeCourseParallelKey(exam.course_code, exam.class_parallel);
      const cls = classByKey.get(key) ?? null;
      const prodi = prodiByKey.get(key) ?? null;
      const daysDelta = computeCalendarDaysDiff(wibNow.isoDate, exam.exam_date);
      const endMins = timeToMinutes(exam.end_time) ?? 23 * 60 + 59;

      let countdownState: ExamCountdownState;
      let countdownLabel: string;

      if (daysDelta < 0 || (daysDelta === 0 && wibNow.minutesNow > endMins)) {
        countdownState = "completed";
        countdownLabel = "Selesai";
      } else if (daysDelta === 0) {
        countdownState = "today";
        countdownLabel = "Hari Ini";
      } else if (daysDelta === 1) {
        countdownState = "tomorrow";
        countdownLabel = "Besok (H-1)";
      } else {
        countdownState = "upcoming";
        countdownLabel = `H-${daysDelta}`;
      }

      return {
        ...exam,
        course_code: exam.course_code.trim().toUpperCase(),
        course_name: cls?.course_name ?? exam.course_name,
        class_parallel: exam.class_parallel.trim().toUpperCase(),
        classId: cls?.id ?? null,
        lecturerName:
          cls?.lecturerName ?? prodi?.lecturer_name ?? null,
        sks:
          typeof cls?.sks === "number" && cls.sks > 0
            ? cls.sks
            : (prodi?.sks ?? null),
        countdownState,
        daysDelta,
        countdownLabel,
        formattedLongDate: formatIndonesianExamLongDate(exam.exam_date),
        hasConflict: false,
        conflictExamLabels: [],
      };
    });

  matched.sort((a, b) => {
    const dateDiff = a.exam_date.localeCompare(b.exam_date);
    if (dateDiff !== 0) return dateDiff;
    const timeDiff = formatScheduleTime(a.start_time).localeCompare(
      formatScheduleTime(b.start_time)
    );
    if (timeDiff !== 0) return timeDiff;
    return a.course_code.localeCompare(b.course_code);
  });

  // Detect overlapping exams on the same date
  for (let i = 0; i < matched.length; i++) {
    for (let j = i + 1; j < matched.length; j++) {
      if (matched[i].exam_date !== matched[j].exam_date) continue;
      if (
        isTimeRangeOverlapping(
          matched[i].start_time,
          matched[i].end_time,
          matched[j].start_time,
          matched[j].end_time
        )
      ) {
        matched[i].hasConflict = true;
        matched[j].hasConflict = true;
        matched[i].conflictExamLabels.push(
          `${matched[j].exam_type} ${matched[j].course_code}`
        );
        matched[j].conflictExamLabels.push(
          `${matched[i].exam_type} ${matched[i].course_code}`
        );
      }
    }
  }

  return matched;
}

export function resolveTodayHighlight(
  scheduleSummary: PersonalClassScheduleSummary,
  exams: ResolvedPersonalExamItem[] = [],
  referenceDate: Date = new Date()
): TodayScheduleHighlight {
  const wib = getWibCalendarParts(referenceDate);
  const isSunday = wib.dayName === "Minggu";
  const todayList = isSunday ? [] : (scheduleSummary.byDay[wib.dayName] ?? []);

  let displayDayName: string = wib.dayName;
  let isShowingToday = false;
  let chosenList: ResolvedPersonalClassSchedule[] = [];

  if (todayList.length > 0) {
    displayDayName = wib.dayName;
    isShowingToday = true;
    chosenList = todayList;
  } else {
    // Find the next available day in the weekly cycle
    const startIdx = isSunday
      ? 0
      : ((DAY_INDEX_MAP[wib.dayName.toLowerCase()] ?? 0) + 1) %
        ACADEMIC_DAYS.length;

    for (let offset = 0; offset < ACADEMIC_DAYS.length; offset++) {
      const candidateDay =
        ACADEMIC_DAYS[(startIdx + offset) % ACADEMIC_DAYS.length];
      const list = scheduleSummary.byDay[candidateDay] ?? [];
      if (list.length > 0) {
        displayDayName = candidateDay;
        isShowingToday = false;
        chosenList = list;
        break;
      }
    }
  }

  const sessions = chosenList.map((item) => {
    if (!isShowingToday) {
      return { ...item, liveState: "upcoming" as const };
    }
    const s = timeToMinutes(item.start_time) ?? 0;
    const e = timeToMinutes(item.end_time) ?? 0;
    if (wib.minutesNow >= s && wib.minutesNow <= e) {
      return { ...item, liveState: "ongoing" as const };
    }
    if (wib.minutesNow < s) {
      return { ...item, liveState: "upcoming" as const };
    }
    return { ...item, liveState: "finished" as const };
  });

  const nextExam =
    exams.find((ex) => ex.countdownState !== "completed") ?? null;

  return {
    wibDayName: wib.dayName,
    isSunday,
    displayDayName,
    isShowingToday,
    sessions,
    nextExam,
  };
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
const ISO_DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const ClassScheduleOverrideSchema = z
  .object({
    class_id: z.string().uuid("ID kelas tidak valid."),
    sks: z.coerce
      .number()
      .int("SKS harus bilangan bulat.")
      .min(1, "SKS minimal 1.")
      .max(6, "SKS maksimal 6.")
      .nullable()
      .optional(),
    day_of_week: z
      .enum(ACADEMIC_DAYS, {
        message: "Pilih hari kuliah yang valid (Senin–Sabtu).",
      })
      .nullable()
      .optional(),
    start_time: z
      .string()
      .trim()
      .regex(TIME_PATTERN, "Format jam mulai harus HH:MM.")
      .nullable()
      .optional(),
    end_time: z
      .string()
      .trim()
      .regex(TIME_PATTERN, "Format jam selesai harus HH:MM.")
      .nullable()
      .optional(),
    room: z
      .string()
      .trim()
      .min(2, "Ruangan minimal 2 karakter (contoh: GK2-304).")
      .max(40, "Ruangan maksimal 40 karakter.")
      .nullable()
      .optional(),
  })
  .refine(
    (data) => {
      const fields = [
        data.day_of_week,
        data.start_time,
        data.end_time,
        data.room,
      ];
      const filled = fields.filter((v) => v !== null && v !== undefined && String(v).length > 0);
      return filled.length === 0 || filled.length === 4;
    },
    {
      message:
        "Lengkapi Hari, Jam Mulai, Jam Selesai, dan Ruangan sekaligus, atau kosongkan semuanya untuk mengikuti jadwal Prodi.",
      path: ["day_of_week"],
    }
  )
  .refine(
    (data) => {
      if (!data.start_time || !data.end_time) return true;
      return (
        formatScheduleTime(data.start_time) < formatScheduleTime(data.end_time)
      );
    },
    {
      message: "Jam selesai harus lebih besar dari jam mulai.",
      path: ["end_time"],
    }
  );

export const ExamScheduleMutationSchema = z
  .object({
    id: z.string().uuid().optional(),
    exam_type: z.enum(EXAM_TYPES as [ExamType, ...ExamType[]], {
      message: "Tipe ujian harus UTS atau UAS.",
    }),
    course_code: z
      .string()
      .trim()
      .min(3, "Kode MK minimal 3 karakter (contoh: TI2103).")
      .max(20, "Kode MK maksimal 20 karakter.")
      .transform((v) => v.toUpperCase()),
    course_name: z
      .string()
      .trim()
      .min(3, "Nama mata kuliah minimal 3 karakter.")
      .max(140, "Nama mata kuliah maksimal 140 karakter."),
    class_parallel: z
      .string()
      .trim()
      .min(1, "Kelas paralel wajib diisi (contoh: RA).")
      .max(10, "Kelas paralel maksimal 10 karakter.")
      .transform((v) => v.toUpperCase()),
    academic_year: z
      .string()
      .trim()
      .min(4, "Tahun akademik wajib diisi.")
      .max(40, "Tahun akademik maksimal 40 karakter.")
      .default("2026/2027 Ganjil"),
    exam_date: z
      .string()
      .trim()
      .regex(ISO_DATE_PATTERN, "Tanggal ujian harus berformat YYYY-MM-DD."),
    start_time: z
      .string()
      .trim()
      .regex(TIME_PATTERN, "Format jam mulai harus HH:MM."),
    end_time: z
      .string()
      .trim()
      .regex(TIME_PATTERN, "Format jam selesai harus HH:MM."),
    room: z
      .string()
      .trim()
      .min(2, "Ruang ujian minimal 2 karakter (contoh: GK2-304).")
      .max(40, "Ruang ujian maksimal 40 karakter."),
    exam_mode: z.enum(EXAM_MODES as [ExamMode, ...ExamMode[]], {
      message: "Pilih sifat ujian yang valid.",
    }),
    notes: z
      .string()
      .trim()
      .max(400, "Catatan ujian maksimal 400 karakter.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (data) =>
      formatScheduleTime(data.start_time) < formatScheduleTime(data.end_time),
    {
      message: "Jam selesai ujian harus lebih besar dari jam mulai.",
      path: ["end_time"],
    }
  );
