import { z } from "zod";
import type { AcademicScheduleRow, BeritaAcaraRow } from "@/types/database";
import {
  isSafeDocumentUrl,
  isSafePdfStoragePath,
} from "../security/validation.ts";
import { ACADEMIC_DAYS, DEFAULT_PARALLEL_CLASSES } from "./seed-data.ts";

export interface ScheduleFilterCriteria {
  searchQuery: string;
  semester: string; // "all" or "1".."8"
  classParallel: string; // "all" or "RA".."RD" etc.
  dayOfWeek: string; // "all" or "Senin".."Sabtu"
}

const DAY_ORDER: Record<string, number> = ACADEMIC_DAYS.reduce(
  (acc, day, index) => {
    acc[day.toLowerCase()] = index;
    return acc;
  },
  {} as Record<string, number>
);

export function formatScheduleTime(timeValue: string): string {
  if (!timeValue) return "--:--";
  const parts = timeValue.split(":");
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
  }
  return timeValue;
}

export function formatScheduleRange(startTime: string, endTime: string): string {
  return `${formatScheduleTime(startTime)}–${formatScheduleTime(endTime)}`;
}

export function formatIndonesianDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function normalizeCategoryLabel(category: string): string {
  switch (category.toLowerCase()) {
    case "berita_acara":
      return "Berita Acara";
    case "pengumuman":
      return "Pengumuman Akademik";
    case "edaran":
      return "Edaran";
    default:
      return category;
  }
}

export function sortSchedules(
  schedules: AcademicScheduleRow[]
): AcademicScheduleRow[] {
  return [...schedules].sort((a, b) => {
    if (a.semester !== b.semester) return a.semester - b.semester;
    const dayA = DAY_ORDER[a.day_of_week.toLowerCase()] ?? 99;
    const dayB = DAY_ORDER[b.day_of_week.toLowerCase()] ?? 99;
    if (dayA !== dayB) return dayA - dayB;
    const timeDiff = formatScheduleTime(a.start_time).localeCompare(
      formatScheduleTime(b.start_time)
    );
    if (timeDiff !== 0) return timeDiff;
    const codeDiff = a.course_code.localeCompare(b.course_code);
    if (codeDiff !== 0) return codeDiff;
    return a.class_parallel.localeCompare(b.class_parallel);
  });
}

export function filterSchedules(
  schedules: AcademicScheduleRow[],
  criteria: ScheduleFilterCriteria
): AcademicScheduleRow[] {
  const query = criteria.searchQuery.trim().toLowerCase();
  const semFilter = criteria.semester.trim().toLowerCase();
  const classFilter = criteria.classParallel.trim().toUpperCase();
  const dayFilter = criteria.dayOfWeek.trim().toLowerCase();

  const filtered = schedules.filter((item) => {
    if (semFilter !== "all" && String(item.semester) !== semFilter) {
      return false;
    }

    if (
      classFilter !== "ALL" &&
      item.class_parallel.trim().toUpperCase() !== classFilter
    ) {
      return false;
    }

    if (
      dayFilter !== "all" &&
      item.day_of_week.trim().toLowerCase() !== dayFilter
    ) {
      return false;
    }

    if (query.length > 0) {
      const haystack = [
        item.course_code,
        item.course_name,
        item.lecturer_name,
        item.room,
        item.class_parallel,
        item.day_of_week,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }

    return true;
  });

  return sortSchedules(filtered);
}

export function filterBeritaAcara(
  items: BeritaAcaraRow[],
  category: string
): BeritaAcaraRow[] {
  const cat = category.trim().toLowerCase();
  const filtered =
    cat === "all"
      ? items
      : items.filter((item) => item.category.trim().toLowerCase() === cat);

  return [...filtered].sort(
    (a, b) =>
      new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
  );
}

export function getAvailableParallelClasses(
  schedules: AcademicScheduleRow[]
): string[] {
  const set = new Set<string>(DEFAULT_PARALLEL_CLASSES);
  for (const item of schedules) {
    const normalized = item.class_parallel.trim().toUpperCase();
    if (normalized) set.add(normalized);
  }
  return Array.from(set).sort();
}

export function suggestNextParallelClass(
  currentClass: string,
  existingSchedulesForCourse: AcademicScheduleRow[]
): string {
  const used = new Set(
    existingSchedulesForCourse.map((item) =>
      item.class_parallel.trim().toUpperCase()
    )
  );
  const candidates = ["RA", "RB", "RC", "RD", "RE", "RF"];
  const normalizedCurrent = currentClass.trim().toUpperCase();
  const startIdx = Math.max(0, candidates.indexOf(normalizedCurrent) + 1);

  for (let i = startIdx; i < candidates.length; i++) {
    if (!used.has(candidates[i])) return candidates[i];
  }
  for (const candidate of candidates) {
    if (!used.has(candidate)) return candidate;
  }
  return `${normalizedCurrent}2`;
}

export const ScheduleMutationSchema = z
  .object({
    id: z.string().uuid().optional(),
    course_code: z
      .string()
      .trim()
      .min(3, "Kode MK minimal 3 karakter (contoh: TI2103).")
      .max(20, "Kode MK maksimal 20 karakter.")
      .transform((val) => val.toUpperCase()),
    course_name: z
      .string()
      .trim()
      .min(3, "Nama mata kuliah minimal 3 karakter.")
      .max(140, "Nama mata kuliah maksimal 140 karakter."),
    sks: z.coerce
      .number()
      .int()
      .min(1, "SKS minimal 1.")
      .max(6, "SKS maksimal 6."),
    semester: z.coerce
      .number()
      .int()
      .min(1, "Semester harus antara 1 dan 8.")
      .max(8, "Semester harus antara 1 dan 8."),
    class_parallel: z
      .string()
      .trim()
      .min(1, "Kelas paralel wajib diisi (contoh: RA).")
      .max(10, "Kelas paralel maksimal 10 karakter.")
      .transform((val) => val.toUpperCase()),
    day_of_week: z.enum(ACADEMIC_DAYS, {
      message: "Pilih hari kuliah antara Senin s/d Sabtu.",
    }),
    start_time: z
      .string()
      .trim()
      .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam mulai harus HH:MM."),
    end_time: z
      .string()
      .trim()
      .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Format jam selesai harus HH:MM."),
    room: z
      .string()
      .trim()
      .min(2, "Ruangan wajib diisi (contoh: GK2-304).")
      .max(60, "Nama ruangan maksimal 60 karakter."),
    lecturer_name: z
      .string()
      .trim()
      .min(3, "Nama dosen pengampu minimal 3 karakter.")
      .max(120, "Nama dosen pengampu maksimal 120 karakter."),
  })
  .refine(
    (data) =>
      formatScheduleTime(data.end_time) > formatScheduleTime(data.start_time),
    {
      message: "Jam selesai harus lebih akhir daripada jam mulai.",
      path: ["end_time"],
    }
  );

export const BeritaAcaraMutationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Judul dokumen minimal 5 karakter.")
    .max(180, "Judul dokumen maksimal 180 karakter."),
  category: z.enum(["berita_acara", "pengumuman", "edaran"]),
  summary: z
    .string()
    .trim()
    .max(400, "Ringkasan maksimal 400 karakter.")
    .optional()
    .transform((val) => val || null),
  pdf_url: z
    .string()
    .trim()
    .min(1, "URL file tidak valid.")
    .refine(
      (val) => isSafeDocumentUrl(val),
      "URL file harus menggunakan skema https://, http://, atau jalur /samples/ yang valid."
    ),
  pdf_storage_path: z
    .string()
    .trim()
    .min(1, "Path penyimpanan file tidak valid.")
    .refine(
      (val) => isSafePdfStoragePath(val),
      "Path penyimpanan file tidak valid atau bukan berkas .pdf yang aman."
    ),
});
