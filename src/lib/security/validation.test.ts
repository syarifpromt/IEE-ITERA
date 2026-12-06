import assert from "node:assert/strict";
import test from "node:test";
import { BeritaAcaraMutationSchema } from "../academic/filter.ts";
import {
  isSafeDocumentUrl,
  isSafePdfStoragePath,
  sanitizeDocumentUrl,
} from "./validation.ts";

test("isSafePdfStoragePath menerima path PDF sah dan menolak path traversal", () => {
  const classId = "11111111-1111-4111-8111-111111111111";
  const studentId = "22222222-2222-4222-8222-222222222222";

  assert.equal(
    isSafePdfStoragePath(`${classId}/pertemuan-01.pdf`, `${classId}/`),
    true
  );
  assert.equal(
    isSafePdfStoragePath(
      `${classId}/${studentId}/1700000-jawaban.pdf`,
      `${classId}/${studentId}/`
    ),
    true
  );

  // Path traversal & encoded traversal wajib ditolak
  assert.equal(isSafePdfStoragePath("../secret.pdf"), false);
  assert.equal(
    isSafePdfStoragePath(`${classId}/../other-class/key.pdf`, `${classId}/`),
    false
  );
  assert.equal(
    isSafePdfStoragePath(`${classId}/%2e%2e/key.pdf`, `${classId}/`),
    false
  );
  assert.equal(
    isSafePdfStoragePath(`${classId}\\file.pdf`, `${classId}/`),
    false
  );
  assert.equal(isSafePdfStoragePath(`/leading-slash.pdf`), false);
  assert.equal(isSafePdfStoragePath(`${classId}/file.pdf\0.png`), false);
  assert.equal(isSafePdfStoragePath(`${classId}/shell.html`, `${classId}/`), false);
  assert.equal(
    isSafePdfStoragePath(`other-class/file.pdf`, `${classId}/`),
    false
  );
});

test("isSafeDocumentUrl & sanitizeDocumentUrl menolak skema XSS (javascript:, data:, vbscript:)", () => {
  assert.equal(
    isSafeDocumentUrl(
      "https://proj.supabase.co/storage/v1/object/public/academic-public/doc.pdf"
    ),
    true
  );
  assert.equal(isSafeDocumentUrl("/samples/berita-acara-yudisium-2026.pdf"), true);

  // Skema berbahaya wajib ditolak
  assert.equal(isSafeDocumentUrl("javascript:alert(1)"), false);
  assert.equal(isSafeDocumentUrl("JAVASCRIPT:alert(document.cookie)"), false);
  assert.equal(isSafeDocumentUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isSafeDocumentUrl("vbscript:msgbox(1)"), false);
  assert.equal(isSafeDocumentUrl("file:///etc/passwd"), false);
  assert.equal(isSafeDocumentUrl("/samples/../secret.pdf"), false);
  assert.equal(isSafeDocumentUrl("/samples/not-a-pdf.html"), false);

  assert.equal(sanitizeDocumentUrl("javascript:alert(1)"), "#");
  assert.equal(
    sanitizeDocumentUrl("/samples/jadwal-uts-ganjil-2026.pdf"),
    "/samples/jadwal-uts-ganjil-2026.pdf"
  );
});

test("BeritaAcaraMutationSchema memblokir payload XSS URL dan path traversal", () => {
  const xssAttempt = BeritaAcaraMutationSchema.safeParse({
    title: "Pengumuman Penting TI ITERA",
    category: "pengumuman",
    summary: "Ringkasan.",
    pdf_url: "javascript:alert(1)",
    pdf_storage_path: "berita-acara/2026/pengumuman.pdf",
  });
  assert.equal(xssAttempt.success, false);

  const traversalAttempt = BeritaAcaraMutationSchema.safeParse({
    title: "Pengumuman Penting TI ITERA",
    category: "pengumuman",
    summary: "Ringkasan.",
    pdf_url: "https://example.supabase.co/storage/v1/object/public/academic-public/doc.pdf",
    pdf_storage_path: "../../answer-keys/secret.pdf",
  });
  assert.equal(traversalAttempt.success, false);
});
