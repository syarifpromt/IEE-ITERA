import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { validatePdfBuffer } from "./validate-pdf-client.ts";

async function createSamplePdfBytes(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) {
    doc.addPage([400, 600]);
  }
  return doc.save();
}

test("validatePdfBuffer menerima PDF valid 4 halaman <= 10 MB & <= 15 halaman", async () => {
  const bytes = await createSamplePdfBytes(4);
  const res = await validatePdfBuffer(bytes, "jawaban_budi.pdf", "application/pdf", {
    maxSizeMb: 10,
    maxPages: 15,
  });
  assert.equal(res.valid, true);
  if (res.valid) {
    assert.equal(res.pageCount, 4);
    assert.ok(res.fileSizeBytes > 0);
  }
});

test("validatePdfBuffer menolak PDF > 15 halaman untuk tugas, tetapi menerima untuk modul tanpa batas halaman", async () => {
  const bytes = await createSamplePdfBytes(16);

  const forAssignment = await validatePdfBuffer(
    bytes,
    "jawaban_panjang.pdf",
    "application/pdf",
    { maxSizeMb: 10, maxPages: 15 }
  );
  assert.equal(forAssignment.valid, false);
  if (!forAssignment.valid) {
    assert.equal(forAssignment.code, "TOO_MANY_PAGES");
    assert.equal(forAssignment.pageCount, 16);
  }

  const forMaterial = await validatePdfBuffer(
    bytes,
    "slide_pertemuan_4.pdf",
    "application/pdf",
    { maxSizeMb: 10, maxPages: null }
  );
  assert.equal(forMaterial.valid, true);
});

test("validatePdfBuffer menolak berkas > 10 MB, non-PDF, dan PDF rusak/terenkripsi", async () => {
  const huge = new Uint8Array(10 * 1024 * 1024 + 16);
  const resHuge = await validatePdfBuffer(huge, "besar.pdf", "application/pdf", {
    maxSizeMb: 10,
    maxPages: 15,
  });
  assert.equal(resHuge.valid, false);
  if (!resHuge.valid) {
    assert.equal(resHuge.code, "FILE_TOO_LARGE");
  }

  const notPdf = await validatePdfBuffer(
    new Uint8Array([1, 2, 3]),
    "dokumen.docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
  assert.equal(notPdf.valid, false);
  if (!notPdf.valid) {
    assert.equal(notPdf.code, "INVALID_EXTENSION");
  }

  const corrupt = await validatePdfBuffer(
    new TextEncoder().encode("bukan-file-pdf-asli"),
    "rusak.pdf",
    "application/pdf"
  );
  assert.equal(corrupt.valid, false);
  if (!corrupt.valid) {
    assert.equal(corrupt.code, "CORRUPT_PDF");
  }
});
