import assert from "node:assert/strict";
import test from "node:test";
import {
  extractCoreLecturerName,
  findOverlappingLecturers,
  formatTeachingTeamSummary,
  getAcademicAvatarInitials,
  isSameLecturerIdentity,
  splitLecturerTeamNames,
} from "./team-teaching.ts";

test("splitLecturerTeamNames memecah multi-dosen tanpa merusak koma gelar akademik", () => {
  const parsed = splitLecturerTeamNames(
    "Dr. Eng. Ratna Dewi, S.T., M.T. / Ir. Ahmad Fauzi, M.Sc.; Nadia Putri, S.T., M.T."
  );
  assert.deepEqual(parsed, [
    "Dr. Eng. Ratna Dewi, S.T., M.T.",
    "Ir. Ahmad Fauzi, M.Sc.",
    "Nadia Putri, S.T., M.T.",
  ]);
});

test("extractCoreLecturerName & isSameLecturerIdentity mencocokkan nama dosen lintas variasi gelar", () => {
  assert.equal(
    extractCoreLecturerName("Dr. Eng. Ratna Dewi, S.T., M.T."),
    "ratna dewi"
  );
  assert.equal(
    isSameLecturerIdentity("Ir. Ahmad Fauzi, M.Sc.", "Ahmad Fauzi"),
    true
  );
  assert.equal(
    isSameLecturerIdentity("Ir. Ahmad Fauzi, M.Sc.", "Ir. Ahmad Yani, M.Sc."),
    false
  );
  assert.equal(
    getAcademicAvatarInitials("Dr. Eng. Ratna Dewi, S.T., M.T."),
    "RD"
  );
});

test("findOverlappingLecturers & formatTeachingTeamSummary mendeteksi irisan tim dosen dan mendeduplikasi nama", () => {
  const overlap = findOverlappingLecturers(
    "Dr. Eng. Ratna Dewi, S.T., M.T. / Ir. Ahmad Fauzi, M.Sc.",
    "Ahmad Fauzi / Hendra Wijaya, S.T., M.Eng."
  );
  assert.deepEqual(overlap, ["Ir. Ahmad Fauzi, M.Sc."]);

  const summary = formatTeachingTeamSummary([
    "Dr. Eng. Ratna Dewi, S.T., M.T.",
    "Ratna Dewi / Ir. Ahmad Fauzi, M.Sc.",
  ]);
  assert.equal(
    summary,
    "Dr. Eng. Ratna Dewi, S.T., M.T. • Ir. Ahmad Fauzi, M.Sc."
  );
});
