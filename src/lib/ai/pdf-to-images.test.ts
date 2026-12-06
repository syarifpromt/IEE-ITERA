import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { renderPdfBufferToJpegImages } from "./pdf-to-images.ts";

test("renderPdfBufferToJpegImages merender PDF sampel lokal ke JPEG base64 tajam dengan MuPDF WASM", async () => {
  const samplePath = path.join(
    process.cwd(),
    "public",
    "samples",
    "berita-acara-yudisium-2026.pdf"
  );
  const pdfBuffer = await fs.readFile(samplePath);

  const rendered = await renderPdfBufferToJpegImages(pdfBuffer, {
    maxPages: 15,
    targetWidthPx: 1400,
    jpegQuality: 82,
  });

  assert.ok(rendered.totalPagesInPdf >= 1);
  assert.equal(rendered.renderedPageCount, rendered.pages.length);
  assert.equal(rendered.truncated, false);

  const first = rendered.pages[0];
  assert.equal(first.pageNumber, 1);
  assert.equal(first.mimeType, "image/jpeg");
  assert.ok(first.base64.startsWith("/9j/"), "Header base64 JPEG wajib diawali /9j/");
  assert.ok(first.dataUrl.startsWith("data:image/jpeg;base64,/9j/"));
  assert.ok(first.width >= 1000 && first.width <= 1450, `Lebar halaman (${first.width}px) harus mendekati 1400px`);
  assert.ok(first.height > 0);
  assert.ok(first.byteLength > 1000);
});

test("renderPdfBufferToJpegImages membatasi maksimal 15 halaman untuk efisiensi memori", async () => {
  const doc = await PDFDocument.create();
  for (let i = 0; i < 18; i++) {
    doc.addPage([595, 842]);
  }
  const bytes = await doc.save();

  const rendered = await renderPdfBufferToJpegImages(bytes, {
    maxPages: 15,
    targetWidthPx: 1200,
    jpegQuality: 80,
  });

  assert.equal(rendered.totalPagesInPdf, 18);
  assert.equal(rendered.renderedPageCount, 15);
  assert.equal(rendered.truncated, true);
  assert.equal(rendered.pages[14].pageNumber, 15);
});
