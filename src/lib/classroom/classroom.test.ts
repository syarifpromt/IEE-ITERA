import assert from "node:assert/strict";
import test from "node:test";
import {
  generateJoinCode,
  isValidJoinCodeFormat,
  JOIN_CODE_LENGTH,
  normalizeJoinCode,
} from "./join-code.ts";
import {
  calculateTotalMaxScore,
  QuestionWeightsArraySchema,
} from "../ai/schema.ts";

test("generateJoinCode menghasilkan 1000 kode 6 karakter tanpa 0, O, 1, atau I", () => {
  for (let i = 0; i < 1000; i++) {
    const code = generateJoinCode();
    assert.equal(code.length, JOIN_CODE_LENGTH);
    assert.equal(/[0O1I]/.test(code), false, `Kode mengandung karakter ambigu: ${code}`);
    assert.equal(isValidJoinCodeFormat(code), true);
  }
});

test("normalizeJoinCode & isValidJoinCodeFormat menolak karakter ambigu", () => {
  assert.equal(normalizeJoinCode(" ti84-k2 "), "TI84K2");
  assert.equal(isValidJoinCodeFormat("TI84K2"), false); // contains 'I'
  assert.equal(isValidJoinCodeFormat("TX84K2"), true);
  assert.equal(isValidJoinCodeFormat("TX84O2"), false); // contains 'O'
  assert.equal(isValidJoinCodeFormat("TX8402"), false); // contains '0'
  assert.equal(isValidJoinCodeFormat("TX8412"), false); // contains '1'
});

test("QuestionWeightsArraySchema & calculateTotalMaxScore memvalidasi bobot dan duplikasi soal", () => {
  const valid = QuestionWeightsArraySchema.safeParse([
    { number: "1", topic: "Formulasi LP", max_points: 30 },
    { number: "2a", topic: "Simpleks", max_points: 40 },
    { number: "2b", topic: "Sensitivitas", max_points: 30 },
  ]);
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(calculateTotalMaxScore(valid.data), 100);
  }

  const duplicate = QuestionWeightsArraySchema.safeParse([
    { number: "1", topic: "A", max_points: 50 },
    { number: "1", topic: "B", max_points: 50 },
  ]);
  assert.equal(duplicate.success, false);

  const nonPositive = QuestionWeightsArraySchema.safeParse([
    { number: "1", topic: "A", max_points: 0 },
  ]);
  assert.equal(nonPositive.success, false);
});
