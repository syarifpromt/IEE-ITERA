import assert from "node:assert/strict";
import test from "node:test";
import {
  buildClassJoinUrl,
  computeFormatBitsLevelM,
  computeReedSolomonEcc,
  encodeQrCode,
  gfMultiply,
} from "./qr-code.ts";

test("Reed-Solomon ECC menghasilkan sindrom nol (C(alpha^i) === 0) untuk seluruh akar generator", () => {
  const data = new TextEncoder().encode("https://iee-itera.ac.id/mahasiswa?join=TI84K2");
  const degree = 18;
  const ecc = computeReedSolomonEcc(data, degree);
  assert.equal(ecc.length, degree);

  const codeword = new Uint8Array(data.length + ecc.length);
  codeword.set(data, 0);
  codeword.set(ecc, data.length);

  // Evaluasi polinomial codeword pada alpha^0 .. alpha^(degree-1) di GF(256)
  let root = 1;
  for (let i = 0; i < degree; i++) {
    let evalSum = 0;
    for (let j = 0; j < codeword.length; j++) {
      evalSum = gfMultiply(evalSum, root) ^ codeword[j];
    }
    assert.equal(
      evalSum,
      0,
      `Sindrom Reed-Solomon pada akar alpha^${i} harus bernilai 0`
    );
    root = gfMultiply(root, 0x02);
  }
});

test("computeFormatBitsLevelM sesuai tabel resmi ISO/IEC 18004 Annex C", () => {
  // ISO/IEC 18004 Annex C Table C.1: EC Level M (00), Mask 000 -> 101010000010010 (0x5412)
  assert.equal(computeFormatBitsLevelM(0), 0x5412);
  // EC Level M (00), Mask 001 -> 101000100100101 (0x5125)
  assert.equal(computeFormatBitsLevelM(1), 0x5125);
});

test("encodeQrCode menghasilkan matriks finder, timing, dark module, dan kapasitas URL undangan kelas", () => {
  const joinUrl = buildClassJoinUrl("https://iee.itera.ac.id", "ti84k2");
  assert.equal(joinUrl, "https://iee.itera.ac.id/mahasiswa?join=TI84K2");

  const qr = encodeQrCode(joinUrl);
  assert.equal(qr.size, 17 + qr.version * 4);
  assert.ok(qr.mask >= 0 && qr.mask <= 7);

  // 3 sudut Finder Pattern 7x7 harus memiliki sudut luar gelap & pusat 3x3 gelap
  const corners = [
    [0, 0],
    [0, qr.size - 7],
    [qr.size - 7, 0],
  ] as const;

  for (const [r0, c0] of corners) {
    assert.equal(qr.modules[r0][c0], true);
    assert.equal(qr.modules[r0 + 6][c0 + 6], true);
    assert.equal(qr.modules[r0 + 1][c0 + 1], false);
    assert.equal(qr.modules[r0 + 3][c0 + 3], true);
  }

  // Always-dark module pada (size - 8, 8)
  assert.equal(qr.modules[qr.size - 8][8], true);

  // Uji URL panjang (>= Versi 7 yang menyertakan 18-bit Golay Version Info)
  const longUrl = buildClassJoinUrl(
    "https://industrial-engineering-elearning-preview-deployment.itera.ac.id/portal/v2/akademik/semester-ganjil-2026-2027",
    "RD94K7"
  );
  const qrLong = encodeQrCode(longUrl);
  assert.ok(qrLong.version >= 7);
  assert.equal(qrLong.modules.length, 17 + qrLong.version * 4);
});
