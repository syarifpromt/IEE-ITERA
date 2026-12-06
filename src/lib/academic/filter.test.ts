import assert from "node:assert/strict";
import test from "node:test";
import {
  BeritaAcaraMutationSchema,
  filterBeritaAcara,
  filterSchedules,
  formatScheduleRange,
  ScheduleMutationSchema,
  suggestNextParallelClass,
} from "./filter.ts";
import { SEED_ACADEMIC_SCHEDULES, SEED_BERITA_ACARA } from "./seed-data.ts";

test("filterSchedules menyaring Semester, Kelas Paralel, Hari Senin-Sabtu, dan kata kunci", () => {
  const sem3Ra = filterSchedules(SEED_ACADEMIC_SCHEDULES, {
    searchQuery: "",
    semester: "3",
    classParallel: "RA",
    dayOfWeek: "all",
  });
  assert.ok(sem3Ra.length >= 3);
  assert.ok(sem3Ra.every((item) => item.semester === 3 && item.class_parallel === "RA"));

  const sabtuOnly = filterSchedules(SEED_ACADEMIC_SCHEDULES, {
    searchQuery: "",
    semester: "all",
    classParallel: "all",
    dayOfWeek: "Sabtu",
  });
  assert.ok(sabtuOnly.length >= 2);
  assert.ok(sabtuOnly.every((item) => item.day_of_week === "Sabtu"));

  const byLecturerOrCode = filterSchedules(SEED_ACADEMIC_SCHEDULES, {
    searchQuery: "ratna dewi",
    semester: "all",
    classParallel: "all",
    dayOfWeek: "all",
  });
  assert.ok(byLecturerOrCode.length >= 2);
  assert.ok(
    byLecturerOrCode.every((item) =>
      item.lecturer_name.toLowerCase().includes("ratna dewi")
    )
  );

  const byCode = filterSchedules(SEED_ACADEMIC_SCHEDULES, {
    searchQuery: "TI2105",
    semester: "all",
    classParallel: "all",
    dayOfWeek: "all",
  });
  assert.equal(byCode.length, 2);
});

test("filterBeritaAcara menyaring kategori dan mengurutkan terbaru terlebih dahulu", () => {
  const allDocs = filterBeritaAcara(SEED_BERITA_ACARA, "all");
  assert.equal(allDocs.length, 3);
  assert.equal(allDocs[0].id, "seed-ba-01");

  const pengumuman = filterBeritaAcara(SEED_BERITA_ACARA, "pengumuman");
  assert.equal(pengumuman.length, 1);
  assert.equal(pengumuman[0].category, "pengumuman");
});

test("suggestNextParallelClass menyarankan kelas paralel berikutnya yang belum dipakai", () => {
  const ti2103Rows = SEED_ACADEMIC_SCHEDULES.filter(
    (s) => s.course_code === "TI2103"
  );
  // Seed TI2103 sudah punya RA, RB, RC -> harus menyarankan RD
  assert.equal(suggestNextParallelClass("RA", ti2103Rows), "RD");

  const ti1101Rows = SEED_ACADEMIC_SCHEDULES.filter(
    (s) => s.course_code === "TI1101"
  );
  // Seed TI1101 punya RA dan RB -> dari RA harus melompat ke RC
  assert.equal(suggestNextParallelClass("RA", ti1101Rows), "RC");
});

test("ScheduleMutationSchema & BeritaAcaraMutationSchema memvalidasi batas data dan jam kuliah", () => {
  const valid = ScheduleMutationSchema.safeParse({
    course_code: "ti2103",
    course_name: "Penelitian Operasional I",
    sks: 3,
    semester: 3,
    class_parallel: "rb",
    day_of_week: "Senin",
    start_time: "07:30",
    end_time: "10:00",
    room: "GK2-304",
    lecturer_name: "Dr. Eng. Ratna Dewi, S.T., M.T.",
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.course_code, "TI2103");
    assert.equal(valid.data.class_parallel, "RB");
  }

  const invalidTime = ScheduleMutationSchema.safeParse({
    course_code: "TI2103",
    course_name: "Penelitian Operasional I",
    sks: 3,
    semester: 3,
    class_parallel: "RA",
    day_of_week: "Senin",
    start_time: "10:00",
    end_time: "09:00",
    room: "GK2-304",
    lecturer_name: "Dr. Eng. Ratna Dewi, S.T., M.T.",
  });
  assert.equal(invalidTime.success, false);

  assert.equal(formatScheduleRange("07:30:00", "10:00:00"), "07:30–10:00");

  assert.equal(
    BeritaAcaraMutationSchema.safeParse({
      title: "Berita Acara Yudisium Periode III",
      category: "berita_acara",
      summary: "Penetapan kelulusan mahasiswa.",
      pdf_url: "https://example.supabase.co/storage/v1/object/public/academic-public/doc.pdf",
      pdf_storage_path: "berita-acara/2026/doc.pdf",
    }).success,
    true
  );
});
