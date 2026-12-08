import assert from "node:assert/strict";
import test from "node:test";
import type { ClassRow, ExamScheduleRow } from "@/types/database";
import {
  ClassScheduleOverrideSchema,
  ExamScheduleMutationSchema,
  resolvePersonalClassSchedules,
  resolvePersonalExamSchedules,
  resolveTodayHighlight,
} from "./personal-schedule.ts";
import { SEED_ACADEMIC_SCHEDULES, SEED_EXAM_SCHEDULES } from "./seed-data.ts";

const SAMPLE_CLASSES: ClassRow[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    course_code: "ti2103",
    course_name: "Penelitian Operasional I",
    class_parallel: "ra",
    academic_year: "2026/2027 Ganjil",
    join_code: "TI84K2",
    lecturer_id: "lec-1",
    created_at: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    course_code: "TI2105",
    course_name: "Ergonomi & Perancangan Sistem Kerja",
    class_parallel: "RA",
    academic_year: "2026/2027 Ganjil",
    join_code: "ER72M4",
    lecturer_id: "lec-2",
    created_at: "2026-11-01T00:00:00.000Z",
    sks: 4,
    day_of_week: "Senin",
    start_time: "09:00:00",
    end_time: "11:00:00",
    room: "GKU2-201",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    course_code: "TI9999",
    course_name: "Topik Khusus Industri Cerdas",
    class_parallel: "RA",
    academic_year: "2026/2027 Ganjil",
    join_code: "TK99M9",
    lecturer_id: "lec-1",
    created_at: "2026-11-01T00:00:00.000Z",
  },
];

test("resolvePersonalClassSchedules menggabungkan sinkronisasi Prodi, override Dosen, total SKS, dan deteksi bentrok", () => {
  const summary = resolvePersonalClassSchedules(
    SAMPLE_CLASSES,
    SEED_ACADEMIC_SCHEDULES
  );

  assert.equal(summary.totalClasses, 3);
  // TI2103 RA = 3 SKS (prodi), TI2105 RA = 4 SKS (override), TI9999 = null
  assert.equal(summary.totalSks, 7);
  assert.equal(summary.scheduledItems.length, 2);
  assert.equal(summary.unscheduledItems.length, 1);

  const ti2103 = summary.items.find((i) => i.course_code === "TI2103");
  const ti2105 = summary.items.find((i) => i.course_code === "TI2105");
  assert.ok(ti2103);
  assert.ok(ti2105);
  assert.equal(ti2103.source, "prodi_sync");
  assert.equal(ti2103.room, "GK2-304");
  assert.equal(ti2105.source, "class_override");
  assert.equal(ti2105.room, "GKU2-201");

  // TI2103 Senin 07:30-10:00 overlaps with overridden TI2105 Senin 09:00-11:00
  assert.equal(ti2103.hasConflict, true);
  assert.equal(ti2105.hasConflict, true);
  assert.equal(summary.conflictCount, 2);
  assert.equal(summary.byDay.Senin.length, 2);
});

test("resolvePersonalExamSchedules menyaring UTS/UAS kelas pribadi, menghitung H-hari, dan mendeteksi bentrok ujian", () => {
  const refDate = new Date("2026-12-09T02:00:00.000Z"); // Rabu, 09 Des 2026 09:00 WIB
  const conflictExam: ExamScheduleRow = {
    id: "conflict-1",
    exam_type: "UTS",
    course_code: "TI2105",
    course_name: "Ergonomi & Perancangan Sistem Kerja",
    class_parallel: "RA",
    academic_year: "2026/2027 Ganjil",
    exam_date: "2026-12-10",
    start_time: "09:00:00",
    end_time: "11:00:00",
    room: "LAB-ERG-01",
    exam_mode: "Close Book",
    notes: null,
    updated_by: null,
    created_at: "2026-11-20T00:00:00.000Z",
  };

  const exams = resolvePersonalExamSchedules(
    SAMPLE_CLASSES,
    [
      ...SEED_EXAM_SCHEDULES.filter(
        (e) => !(e.course_code === "TI2105" && e.exam_type === "UTS")
      ),
      conflictExam,
    ],
    SEED_ACADEMIC_SCHEDULES,
    refDate
  );

  // Only TI2103 RA (UTS + UAS) and TI2105 RA (UTS + UAS) = 4 items
  assert.equal(exams.length, 4);
  assert.equal(exams[0].course_code, "TI2103");
  assert.equal(exams[0].countdownState, "tomorrow");
  assert.equal(exams[0].countdownLabel, "Besok (H-1)");
  assert.equal(exams[0].hasConflict, true);
  assert.equal(exams[1].hasConflict, true);
});

test("resolveTodayHighlight menyoroti sesi berlangsung di hari aktif atau mencari hari berikutnya", () => {
  const summary = resolvePersonalClassSchedules(
    [SAMPLE_CLASSES[0]],
    SEED_ACADEMIC_SCHEDULES
  );
  // Senin, 07 Des 2026 pukul 08:30 WIB (01:30 UTC) -> TI2103 RA 07:30-10:00 sedang berlangsung
  const mondayMorning = new Date("2026-12-07T01:30:00.000Z");
  const highlightToday = resolveTodayHighlight(summary, [], mondayMorning);
  assert.equal(highlightToday.isShowingToday, true);
  assert.equal(highlightToday.displayDayName, "Senin");
  assert.equal(highlightToday.sessions[0]?.liveState, "ongoing");

  // Selasa, 08 Des 2026 -> tidak ada jadwal Selasa, maka fallback ke Senin berikutnya
  const tuesday = new Date("2026-12-08T03:00:00.000Z");
  const highlightNext = resolveTodayHighlight(summary, [], tuesday);
  assert.equal(highlightNext.isShowingToday, false);
  assert.equal(highlightNext.displayDayName, "Senin");
});

test("ExamScheduleMutationSchema & ClassScheduleOverrideSchema memvalidasi jam mulai < jam selesai", () => {
  const validExam = ExamScheduleMutationSchema.safeParse({
    exam_type: "UTS",
    course_code: "ti2103",
    course_name: "Penelitian Operasional I",
    class_parallel: "ra",
    exam_date: "2026-12-15",
    start_time: "08:00",
    end_time: "10:00",
    room: "GK2-304",
    exam_mode: "Close Book",
  });
  assert.equal(validExam.success, true);

  const invalidExam = ExamScheduleMutationSchema.safeParse({
    exam_type: "UAS",
    course_code: "TI2103",
    course_name: "Penelitian Operasional I",
    class_parallel: "RA",
    exam_date: "2026-12-15",
    start_time: "11:00",
    end_time: "09:00",
    room: "GK2-304",
    exam_mode: "Open Book",
  });
  assert.equal(invalidExam.success, false);

  const partialOverride = ClassScheduleOverrideSchema.safeParse({
    class_id: "11111111-1111-4111-8111-111111111111",
    day_of_week: "Senin",
    start_time: "08:00",
    end_time: null,
    room: null,
  });
  assert.equal(partialOverride.success, false);
});
