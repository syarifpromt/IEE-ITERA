import assert from "node:assert/strict";
import test from "node:test";
import {
  buildClassScheduleTemplateXlsx,
  buildExamScheduleTemplateXlsx,
  buildStyledXlsxWorkbook,
  normalizeExcelDateValue,
  normalizeExcelTimeValue,
  normalizeParallelClassValue,
  parseClassScheduleExcel,
  parseExamScheduleExcel,
} from "./excel-xlsx.ts";
import {
  auditClassScheduleDrafts,
  auditExamScheduleDrafts,
  recommendRoomsForTimeSlot,
} from "./prodi-conflict-engine.ts";
import {
  SEED_ACADEMIC_SCHEDULES,
  SEED_CAMPUS_ROOMS,
  SEED_EXAM_SCHEDULES,
} from "./seed-data.ts";

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

test("buildClassScheduleTemplateXlsx & buildExamScheduleTemplateXlsx menghasilkan file .xlsx valid yang terbaca ulang secara utuh", async () => {
  const classXlsx = buildClassScheduleTemplateXlsx(
    SEED_CAMPUS_ROOMS,
    SEED_ACADEMIC_SCHEDULES.slice(0, 4)
  );
  const parsedClasses = await parseClassScheduleExcel(toArrayBuffer(classXlsx));
  assert.equal(parsedClasses.length, 4);
  assert.equal(parsedClasses[0].course_code, "TI1101");
  assert.equal(parsedClasses[0].room, "GKU1-104");

  const examXlsx = buildExamScheduleTemplateXlsx(
    SEED_CAMPUS_ROOMS,
    SEED_EXAM_SCHEDULES.slice(0, 3),
    SEED_ACADEMIC_SCHEDULES
  );
  const parsedExams = await parseExamScheduleExcel(toArrayBuffer(examXlsx));
  assert.equal(parsedExams.length, 3);
  assert.equal(parsedExams[0].exam_type, "UTS");
  assert.equal(parsedExams[0].course_code, "TI2103");
});

test("Normalisasi format Excel: serial date, jam desimal Excel, jam titik 13.00, serta Kelas D -> RD", () => {
  assert.equal(normalizeExcelDateValue("46366"), "2026-12-10");
  assert.equal(normalizeExcelDateValue("15/12/2026"), "2026-12-15");
  assert.equal(normalizeExcelTimeValue(String(13 / 24)), "13:00");
  assert.equal(normalizeExcelTimeValue("13.30 WIB"), "13:30");
  assert.equal(normalizeParallelClassValue("Kelas D"), "RD");
  assert.equal(normalizeParallelClassValue("d"), "RD");
  assert.equal(normalizeParallelClassValue("RA"), "RA");
});

test("Deteksi skenario nyata: Kelas D (RD) ujian Selasa jam 13:00 Ergonomi & Penelitian Operasional bersamaan + Tabrakan Ruangan", async () => {
  const collisionWorkbook = buildStyledXlsxWorkbook([
    {
      name: "Jadwal_UTS_UAS",
      columnWidths: [12, 12, 32, 10, 12, 16, 12, 12, 14, 24, 16, 20],
      headers: [
        "Jenis Ujian",
        "Kode MK",
        "Nama Mata Kuliah",
        "Semester",
        "Kelas Paralel",
        "Tanggal Ujian",
        "Jam Mulai",
        "Jam Selesai",
        "Ruangan",
        "Dosen Pengampu",
        "Sifat Ujian",
        "Catatan",
      ],
      rows: [
        [
          "UTS",
          "TI2105",
          "Ergonomi & Perancangan Sistem Kerja",
          3,
          "Kelas D", // otomatis dinormalisasi ke RD
          "2026-12-15", // Selasa
          "13.00",
          "15.00",
          "GK2-304",
          "Ir. Ahmad Fauzi, M.Sc.",
          "Close Book",
          "",
        ],
        [
          "UTS",
          "TI2103",
          "Penelitian Operasional I",
          3,
          "D", // otomatis dinormalisasi ke RD (Kelas yang sama!)
          "2026-12-15", // Selasa yang sama
          "13:00",
          "15:00",
          "GKU1-104", // meski beda ruangan, tetap tabrakan kelas/angkatan!
          "Dr. Eng. Ratna Dewi, S.T., M.T.",
          "Close Book",
          "",
        ],
        [
          "UTS",
          "TI1101",
          "Pengantar Teknik Industri",
          1,
          "RA",
          "2026-12-15",
          "13:30",
          "15:10",
          "GK2-304", // Tabrakan ruangan GK2-304 dengan Ergonomi!
          "Dr. Ir. Bambang Kurniawan, M.T.",
          "Close Book",
          "",
        ],
      ],
    },
  ]);

  const parsed = await parseExamScheduleExcel(toArrayBuffer(collisionWorkbook));
  const report = auditExamScheduleDrafts(parsed, SEED_ACADEMIC_SCHEDULES, []);

  assert.equal(report.totalCount, 3);
  assert.equal(report.conflictCount, 3);
  assert.equal(report.isReadyToPublish, false);

  // Row 1 (Ergonomi RD) has BOTH class_cohort_conflict (with TI2103 RD) AND room_conflict (with TI1101 RA in GK2-304)
  const ergonomiRow = report.rows[0];
  assert.equal(ergonomiRow.class_parallel, "RD");
  assert.ok(
    ergonomiRow.issues.some((i) => i.category === "class_cohort_conflict")
  );
  assert.ok(ergonomiRow.issues.some((i) => i.category === "room_conflict"));

  // Row 2 (Penelitian Operasional RD) has class_cohort_conflict
  const orRow = report.rows[1];
  assert.ok(orRow.issues.some((i) => i.category === "class_cohort_conflict"));
});

test("auditClassScheduleDrafts & recommendRoomsForTimeSlot menyarankan ruangan kosong secara akurat", () => {
  const cleanAudit = auditClassScheduleDrafts([
    {
      draftId: "c1",
      rowNumber: 2,
      course_code: "TI2103",
      course_name: "Penelitian Operasional I",
      sks: 3,
      semester: 3,
      class_parallel: "RA",
      day_of_week: "Senin",
      start_time: "08:00",
      end_time: "10:00",
      room: "GK2-304",
      lecturer_name: "Dr. Eng. Ratna Dewi, S.T., M.T.",
    },
  ]);
  assert.equal(cleanAudit.isReadyToPublish, true);

  const rec = recommendRoomsForTimeSlot({
    campusRooms: SEED_CAMPUS_ROOMS,
    bookings: [
      {
        id: "b1",
        dayOrDate: "2026-12-15",
        start_time: "13:00",
        end_time: "15:00",
        room: "GK2-304",
        label: "UTS TI2105 (RD)",
      },
    ],
    dayOrDate: "2026-12-15",
    startTime: "13:30",
    endTime: "15:00",
  });

  assert.equal(rec.occupiedRooms.length, 1);
  assert.equal(rec.occupiedRooms[0].room.room_code, "GK2-304");
  assert.ok(rec.availableRooms.every((r) => r.room_code !== "GK2-304"));
  assert.equal(rec.availableRooms.length, SEED_CAMPUS_ROOMS.length - 1);
});

test("Deteksi anti-tabrakan Team Teaching (Multi-Dosen dipisah '/' atau ';')", () => {
  const teamAudit = auditClassScheduleDrafts([
    {
      draftId: "tt-1",
      rowNumber: 2,
      course_code: "TI2103",
      course_name: "Penelitian Operasional I",
      sks: 3,
      semester: 3,
      class_parallel: "RA",
      day_of_week: "Senin",
      start_time: "08:00",
      end_time: "10:00",
      room: "GK2-304",
      lecturer_name: "Dr. Eng. Ratna Dewi, S.T., M.T. / Ir. Ahmad Fauzi, M.Sc.",
    },
    {
      draftId: "tt-2",
      rowNumber: 3,
      course_code: "TI3104",
      course_name: "Perancangan Tata Letak Fasilitas",
      sks: 3,
      semester: 5,
      class_parallel: "RB",
      day_of_week: "Senin",
      start_time: "09:00",
      end_time: "11:00",
      room: "GK2-305",
      lecturer_name: "Ir. Ahmad Fauzi, M.Sc.",
    },
  ]);

  assert.equal(teamAudit.isReadyToPublish, false);
  assert.equal(teamAudit.conflictCount, 2);
  assert.ok(
    teamAudit.rows[0].issues.some(
      (i) =>
        i.category === "lecturer_conflict" &&
        i.message.includes("Ahmad Fauzi")
    )
  );
});
