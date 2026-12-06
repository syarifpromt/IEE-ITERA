/**
 * IEE ITERA — Simulasi Live End-to-End Koreksi Otomatis Jawaban Mahasiswa
 * Jalankan: npm run simulate:grading
 *
 * Alur produksi nyata yang disimulasikan:
 * 1. Membuat 3 berkas PDF akademik Teknik Industri ITERA (TI2103 Penelitian Operasional I):
 *    - File Soal Tugas 2 (Metode Simpleks & Analisis Sensitivitas)
 *    - File Kunci Jawaban & Rubrik Dosen (Privat -> bucket `answer-keys`)
 *    - File Jawaban Mahasiswa Siti Rahmawati (NIM 122190088 -> bucket `student-submissions`)
 *      * Soal 1 (30 poin): Benar sempurna
 *      * Soal 2a (40 poin): Iterasi 1 & 2 benar, tetapi berhenti sebelum Iterasi 3 (koefisien s3 = -20 terlewat)
 *      * Soal 2b (30 poin): Interpretasi mengikuti hasil Iterasi 2 & shadow price belum lengkap
 * 2. Memperbarui File Soal & Kunci Jawaban Tugas 2 di Supabase Storage.
 * 3. Login Auth sungguhan sebagai Mahasiswa Siti -> mengunggah file jawaban langsung via JWT Mahasiswa
 *    (menguji Storage RLS `student-submissions`).
 * 4. Menyimpan baris pengumpulan (`status = 'submitted'`), memverifikasi `student_submissions_safe_view`
 *    tidak membocorkan nilai/draf AI sebelum validasi dosen.
 * 5. Menjalankan pipeline AI produksi persis seperti `runAutoGrading()`:
 *    Download privat `answer-keys` + `student-submissions` -> MuPDF WASM JPEG 1400px ->
 *    `buildGradingMessages()` (anti-bocor kunci) -> `gradeWithNineRouter()` (combo `IEE-ITERA`) ->
 *    `normalizeAndClampAIGradingResult()` -> simpan `status = 'ai_graded'` ke `public.submissions`.
 * 6. Memverifikasi 2 perspektif live setelah koreksi AI:
 *    - Perspektif Mahasiswa Siti (Safe View): skor & catatan internal tetap TERKUNCI (`final_score: null`).
 *    - Perspektif Dosen Pengampu: draf skor AI, breakdown per nomor soal, & catatan internal SIAP divalidasi
 *      di Workspace Split-Screen `/dosen/kelas/{classId}/tugas/{assignmentId}`.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { renderPdfBufferToJpegImages } from "../src/lib/ai/pdf-to-images.ts";
import { buildGradingMessages } from "../src/lib/ai/prompts.ts";
import { gradeWithNineRouter } from "../src/lib/ai/ninerouter.ts";
import { calculateTotalMaxScore } from "../src/lib/ai/schema.ts";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const idx = line.indexOf("=");
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const SUPABASE_URL = (
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  ""
).trim();
const SUPABASE_ANON_KEY = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  ""
).trim();
const SUPABASE_SECRET_KEY = (
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  ""
).trim();

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SECRET_KEY) {
  console.error("[simulate:grading] Kredensial Supabase di .env.local belum lengkap.");
  process.exit(1);
}

/**
 * Helper pembuat PDF akademik tajam dengan tata letak bersih & tabel monospace.
 */
async function buildAcademicPdf({ headerBadge, title, subtitle, metaLines, sections }) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const marginX = 46;
  const maxY = 795;
  const minY = 54;
  let y = maxY;

  const ensureSpace = (needed) => {
    if (y - needed < minY) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = maxY;
    }
  };

  // Header bar cobalt ITERA
  page.drawRectangle({
    x: 0,
    y: 778,
    width: 595.28,
    height: 64,
    color: rgb(0.043, 0.353, 0.635), // #0B5AA2
  });
  page.drawText(headerBadge, {
    x: marginX,
    y: 820,
    size: 8.5,
    font: fontBold,
    color: rgb(0.82, 0.91, 1),
  });
  page.drawText(title, {
    x: marginX,
    y: 801,
    size: 14,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(subtitle, {
    x: marginX,
    y: 786,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.9, 0.95, 1),
  });

  y = 758;
  for (const line of metaLines) {
    page.drawText(line, {
      x: marginX,
      y,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.22, 0.28, 0.36),
    });
    y -= 14;
  }

  page.drawLine({
    start: { x: marginX, y: y + 4 },
    end: { x: 595.28 - marginX, y: y + 4 },
    thickness: 0.8,
    color: rgb(0.84, 0.88, 0.92),
  });
  y -= 14;

  for (const section of sections) {
    ensureSpace(44);
    page.drawText(section.heading, {
      x: marginX,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.06, 0.14, 0.28),
    });
    y -= 16;

    for (const block of section.lines) {
      const isMono = typeof block === "object" && block.mono;
      const isBold = typeof block === "object" && block.bold;
      const text = typeof block === "object" ? block.text : block;
      const font = isMono ? fontMono : isBold ? fontBold : fontRegular;
      const size = isMono ? 8.8 : 9.8;
      const lineHeight = isMono ? 12.5 : 14;

      ensureSpace(lineHeight + 4);
      page.drawText(text, {
        x: isMono ? marginX + 6 : marginX,
        y,
        size,
        font,
        color: isMono ? rgb(0.08, 0.12, 0.18) : rgb(0.15, 0.2, 0.28),
      });
      y -= lineHeight;
    }
    y -= 10;
  }

  // Footer halaman
  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(
      `IEE ITERA — Program Studi Teknik Industri, Institut Teknologi Sumatera | Halaman ${idx + 1}/${pages.length}`,
      {
        x: marginX,
        y: 26,
        size: 8,
        font: fontRegular,
        color: rgb(0.45, 0.52, 0.6),
      }
    );
  });

  return Buffer.from(await pdfDoc.save());
}

async function generateSimulationPdfs() {
  const outDir = path.join(process.cwd(), "public", "samples", "simulasi");
  fs.mkdirSync(outDir, { recursive: true });

  // 1. FILE SOAL TUGAS 2
  const questionBytes = await buildAcademicPdf({
    headerBadge: "INSTITUT TEKNOLOGI SUMATERA • PROGRAM STUDI TEKNIK INDUSTRI",
    title: "TUGAS 2: METODE SIMPLEKS & ANALISIS SENSITIVITAS",
    subtitle: "TI2103 Penelitian Operasional I — Kelas Paralel RA (Semester Ganjil 2026/2027)",
    metaLines: [
      "Dosen Pengampu : Dr. Eng. Ratna Dewi, S.T., M.T.",
      "Total Skor     : 100 Poin (Soal 1: 30 poin | Soal 2a: 40 poin | Soal 2b: 30 poin)",
    ],
    sections: [
      {
        heading: "Studi Kasus Optimasi Produksi — PT Lampung Manufaktur",
        lines: [
          "PT Lampung Manufaktur memproduksi dua produk furnitur kerja setiap minggu:",
          "- x1 = jumlah unit Meja Kerja (keuntungan bersih Rp 40 ribu per unit)",
          "- x2 = jumlah unit Kursi Ergonomis (keuntungan bersih Rp 30 ribu per unit)",
          "",
          "Model Programa Linier:",
          { mono: true, text: "Maksimasi  Z = 40 x1 + 30 x2  (dalam ribu rupiah)" },
          { mono: true, text: "Kendala 1 (Jam Perakitan)   : 2 x1 +   x2 <= 100" },
          { mono: true, text: "Kendala 2 (Jam Finishing)   :   x1 +   x2 <=  80" },
          { mono: true, text: "Kendala 3 (Batas Permintaan):   x1        <=  40" },
          { mono: true, text: "Syarat Non-Negatif          : x1, x2 >= 0" },
        ],
      },
      {
        heading: "Pertanyaan Tugas",
        lines: [
          { bold: true, text: "Soal 1 (30 Poin) — Bentuk Standar & Tabel Awal:" },
          "Ubahlah model di atas ke dalam bentuk standar dengan menambahkan variabel slack s1, s2, s3,",
          "lalu susun Tabel Simpleks Awal secara lengkap.",
          "",
          { bold: true, text: "Soal 2a (40 Poin) — Iterasi Pivot Simpleks:" },
          "Selesaikan persoalan tersebut menggunakan metode Simpleks tabular langkah demi langkah",
          "hingga seluruh koefisien pada baris Z bernilai non-negatif (optimal). Tunjukkan kolom pivot,",
          "uji rasio minimum, baris pivot, dan operasi baris elementer pada setiap iterasi.",
          "",
          { bold: true, text: "Soal 2b (30 Poin) — Interpretasi Solusi Optimal & Shadow Price:" },
          "Tuliskan rekomendasi jumlah produksi optimal, total keuntungan maksimum, serta interpretasi",
          "nilai shadow price (dual price) untuk ketiga kendala sumber daya.",
        ],
      },
    ],
  });

  // 2. FILE KUNCI JAWABAN & RUBRIK DOSEN (RAHASIA -> bucket answer-keys)
  const answerKeyBytes = await buildAcademicPdf({
    headerBadge: "DOKUMEN RAHASIA DOSEN — KUNCI JAWABAN & RUBRIK PENILAIAN",
    title: "KUNCI JAWABAN TUGAS 2: METODE SIMPLEKS (TI2103)",
    subtitle: "Hanya untuk Dosen Pengampu & Evaluasi Sistem IEE ITERA",
    metaLines: [
      "Mata Kuliah : TI2103 Penelitian Operasional I — Dr. Eng. Ratna Dewi, S.T., M.T.",
      "Rubrik Poin : Soal 1 = 30 poin | Soal 2a = 40 poin | Soal 2b = 30 poin (Total = 100)",
    ],
    sections: [
      {
        heading: "Kunci Soal 1 (Bobot 30 Poin): Bentuk Standar & Tabel Simpleks Awal",
        lines: [
          { mono: true, text: "Bentuk Standar:" },
          { mono: true, text: "Z - 40 x1 - 30 x2 + 0 s1 + 0 s2 + 0 s3 = 0" },
          { mono: true, text: "2 x1 +   x2 + s1              = 100" },
          { mono: true, text: "  x1 +   x2      + s2         =  80" },
          { mono: true, text: "  x1                  + s3    =  40   ;  x1, x2, s1, s2, s3 >= 0" },
          "",
          { mono: true, text: "Tabel Awal (Iterasi 0):" },
          { mono: true, text: "Basis |   x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio (Pivot x1)" },
          { mono: true, text: "------+------+------+-----+-----+-----+------+------------------" },
          { mono: true, text: "  s1  |    2 |    1 |   1 |   0 |   0 |  100 | 100 / 2 = 50" },
          { mono: true, text: "  s2  |    1 |    1 |   0 |   1 |   0 |   80 |  80 / 1 = 80" },
          { mono: true, text: "  s3  |   [1]|    0 |   0 |   0 |   1 |   40 |  40 / 1 = 40 (MIN -> keluar)" },
          { mono: true, text: "   Z  |  -40 |  -30 |   0 |   0 |   0 |    0 | Masuk: x1" },
          "Rubrik Soal 1: Persamaan standar benar (15 poin) + Tabel awal akurat (15 poin).",
        ],
      },
      {
        heading: "Kunci Soal 2a (Bobot 40 Poin): Iterasi Pivot Simpleks Lengkap (3 Iterasi)",
        lines: [
          { mono: true, text: "Iterasi 1 (x1 masuk, s3 keluar | OBE: R_s1 - 2*R_x1, R_s2 - R_x1, R_Z + 40*R_x1):" },
          { mono: true, text: "Basis |  x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio (Pivot x2)" },
          { mono: true, text: "  s1  |   0 |   [1]|   1 |   0 |  -2 |   20 | 20 / 1 = 20 (MIN -> keluar)" },
          { mono: true, text: "  s2  |   0 |    1 |   0 |   1 |  -1 |   40 | 40 / 1 = 40" },
          { mono: true, text: "  x1  |   1 |    0 |   0 |   0 |   1 |   40 | -" },
          { mono: true, text: "   Z  |   0 |  -30 |   0 |   0 |  40 | 1600 | Belum optimal (x2 = -30)" },
          "",
          { mono: true, text: "Iterasi 2 (x2 masuk, s1 keluar | OBE: R_s2 - R_x2, R_Z + 30*R_x2):" },
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |   s3 |  RHS | Rasio (Pivot s3)" },
          { mono: true, text: "  x2  |   0 |   1 |   1 |   0 |   -2 |   20 | (negatif, abaikan)" },
          { mono: true, text: "  s2  |   0 |   0 |  -1 |   1 |   [1]|   20 | 20 / 1 = 20 (MIN -> keluar)" },
          { mono: true, text: "  x1  |   1 |   0 |   0 |   0 |    1 |   40 | 40 / 1 = 40" },
          { mono: true, text: "   Z  |   0 |   0 |  30 |   0 |  -20 | 2200 | BELUM OPTIMAL! s3 = -20" },
          "",
          { mono: true, text: "Iterasi 3 — OPTIMAL (s3 masuk, s2 keluar | OBE: R_x2 + 2*R_s3, R_x1 - R_s3, R_Z + 20*R_s3):" },
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |  s3 |  RHS" },
          { mono: true, text: "  x2  |   0 |   1 |  -1 |   2 |   0 |   60" },
          { mono: true, text: "  s3  |   0 |   0 |  -1 |   1 |   1 |   20" },
          { mono: true, text: "  x1  |   1 |   0 |   1 |  -1 |   0 |   20" },
          { mono: true, text: "   Z  |   0 |   0 |  10 |  20 |   0 | 2600  (Semua koefisien baris Z >= 0)" },
          "Rubrik Soal 2a: Iterasi 1 benar (12 poin), Iterasi 2 benar (13 poin), Iterasi 3 optimal benar (15 poin).",
        ],
      },
      {
        heading: "Kunci Soal 2b (Bobot 30 Poin): Interpretasi Solusi Optimal & Shadow Price",
        lines: [
          "1. Solusi Optimal (12 poin): Produksi x1 = 20 unit Meja Kerja dan x2 = 60 unit Kursi Ergonomis",
          "   per minggu dengan keuntungan maksimum Z* = Rp 2.600 ribu (Rp 2.600.000).",
          "2. Shadow Price (18 poin, 6 poin per kendala):",
          "   - Kendala 1 (Jam Perakitan, s1): y1 = Rp 10 ribu/jam (kendala aktif/binding, s1 = 0).",
          "   - Kendala 2 (Jam Finishing, s2): y2 = Rp 20 ribu/jam (kendala aktif/binding, s2 = 0).",
          "   - Kendala 3 (Batas Permintaan Meja, s3): y3 = Rp 0 (kendala non-binding, masih ada sisa s3 = 20 unit).",
        ],
      },
    ],
  });

  // 3. FILE JAWABAN MAHASISWA SITI RAHMAWATI (122190088)
  // Sengaja memiliki profil pengerjaan realistis mahasiswa:
  // - Nomor 1: Benar penuh (30/30)
  // - Nomor 2a: Iterasi 1 & 2 tepat, namun keliru berhenti di Iterasi 2 (mengabaikan koefisien s3 = -20)
  // - Nomor 2b: Interpretasi konsisten dengan hasil Iterasi 2 miliknya, shadow price kendala 2 & 3 belum lengkap
  const studentBytes = await buildAcademicPdf({
    headerBadge: "LEMBAR JAWABAN MAHASISWA — IEE ITERA",
    title: "JAWABAN TUGAS 2: METODE SIMPLEKS & ANALISIS SENSITIVITAS",
    subtitle: "TI2103 Penelitian Operasional I — Kelas RA",
    metaLines: [
      "Nama Mahasiswa : Siti Rahmawati",
      "NIM            : 122190088",
      "Tanggal        : Desember 2026",
    ],
    sections: [
      {
        heading: "Jawaban Nomor 1 — Bentuk Standar & Tabel Simpleks Awal",
        lines: [
          "Menambahkan variabel slack s1 (perakitan), s2 (finishing), dan s3 (permintaan):",
          { mono: true, text: "Z - 40 x1 - 30 x2 + 0 s1 + 0 s2 + 0 s3 = 0" },
          { mono: true, text: "2 x1 +   x2 + s1              = 100" },
          { mono: true, text: "  x1 +   x2      + s2         =  80" },
          { mono: true, text: "  x1                  + s3    =  40" },
          { mono: true, text: "dengan x1, x2, s1, s2, s3 >= 0" },
          "",
          { mono: true, text: "Tabel Simpleks Awal:" },
          { mono: true, text: "Basis |   x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio" },
          { mono: true, text: "  s1  |    2 |    1 |   1 |   0 |   0 |  100 | 100/2 = 50" },
          { mono: true, text: "  s2  |    1 |    1 |   0 |   1 |   0 |   80 |  80/1 = 80" },
          { mono: true, text: "  s3  |    1 |    0 |   0 |   0 |   1 |   40 |  40/1 = 40 (keluar)" },
          { mono: true, text: "   Z  |  -40 |  -30 |   0 |   0 |   0 |    0 | x1 masuk (-40)" },
        ],
      },
      {
        heading: "Jawaban Nomor 2a — Iterasi Pivot Simpleks",
        lines: [
          "Iterasi 1: x1 masuk menggantikan s3 (elemen pivot = 1).",
          "OBE: Baris s1 = s1 - 2*x1 ; Baris s2 = s2 - x1 ; Baris Z = Z + 40*x1.",
          { mono: true, text: "Basis |  x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio (kolom x2)" },
          { mono: true, text: "  s1  |   0 |    1 |   1 |   0 |  -2 |   20 | 20/1 = 20 (keluar)" },
          { mono: true, text: "  s2  |   0 |    1 |   0 |   1 |  -1 |   40 | 40/1 = 40" },
          { mono: true, text: "  x1  |   1 |    0 |   0 |   0 |   1 |   40 | -" },
          { mono: true, text: "   Z  |   0 |  -30 |   0 |   0 |  40 | 1600 | x2 masuk (-30)" },
          "",
          "Iterasi 2: x2 masuk menggantikan s1 (elemen pivot = 1).",
          "OBE: Baris s2 = s2 - x2 ; Baris Z = Z + 30*x2.",
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |   s3 |  RHS" },
          { mono: true, text: "  x2  |   0 |   1 |   1 |   0 |   -2 |   20" },
          { mono: true, text: "  s2  |   0 |   0 |  -1 |   1 |    1 |   20" },
          { mono: true, text: "  x1  |   1 |   0 |   0 |   0 |    1 |   40" },
          { mono: true, text: "   Z  |   0 |   0 |  30 |   0 |  -20 | 2200" },
          "",
          "Karena koefisien variabel keputusan x1 dan x2 pada baris Z sudah bernilai 0,",
          "maka iterasi Simpleks dihentikan dan diperoleh x1 = 40, x2 = 20, Z = 2200.",
        ],
      },
      {
        heading: "Jawaban Nomor 2b — Interpretasi Solusi & Shadow Price",
        lines: [
          "1. Berdasarkan tabel akhir di atas, PT Lampung Manufaktur disarankan memproduksi",
          "   40 unit Meja Kerja dan 20 unit Kursi Ergonomis dengan total keuntungan maksimum",
          "   sebesar Rp 2.200 ribu (Rp 2.200.000) per minggu.",
          "2. Shadow price untuk Jam Perakitan (s1) adalah Rp 30 ribu per jam, artinya",
          "   setiap tambahan 1 jam perakitan akan menambah keuntungan sebesar Rp 30 ribu.",
          "3. Untuk kendala Jam Finishing masih terdapat sisa kapasitas s2 = 20 jam.",
        ],
      },
    ],
  });

  fs.writeFileSync(path.join(outDir, "soal-tugas-2-simpleks.pdf"), questionBytes);
  fs.writeFileSync(path.join(outDir, "kunci-tugas-2-simpleks.pdf"), answerKeyBytes);
  fs.writeFileSync(
    path.join(outDir, "jawaban-siti-122190088-tugas-2.pdf"),
    studentBytes
  );

  return { questionBytes, answerKeyBytes, studentBytes };
}

async function main() {
  console.log("=======================================================================");
  console.log("  IEE ITERA — SIMULASI LIVE KOREKSI OTOMATIS JAWABAN MAHASISWA");
  console.log("=======================================================================\n");

  const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // STEP 1: Buat 3 PDF Teknik Industri realistis
  console.log("[1/6] Membuat 3 file PDF TI2103 (Soal, Kunci Privat, Jawaban Siti)...");
  const { questionBytes, answerKeyBytes, studentBytes } =
    await generateSimulationPdfs();
  console.log(
    `      OK — Soal (${Math.round(questionBytes.length / 1024)} KB), Kunci (${Math.round(answerKeyBytes.length / 1024)} KB), Jawaban Siti (${Math.round(studentBytes.length / 1024)} KB)`
  );

  // STEP 2: Temukan Tugas 2 & perbarui file soal + kunci jawaban privat di Supabase Storage
  console.log("\n[2/6] Memperbarui file Soal & Kunci Jawaban privat Tugas 2 di Supabase...");
  const { data: assignment, error: asgErr } = await admin
    .from("assignments")
    .select("*")
    .ilike("title", "%Tugas 2%")
    .limit(1)
    .maybeSingle();

  if (asgErr || !assignment) {
    throw new Error(
      `Tugas 2 tidak ditemukan di Supabase (${asgErr?.message ?? "jalankan npm run seed:dummy dulu"}).`
    );
  }

  const { error: qUpErr } = await admin.storage
    .from("class-materials")
    .upload(assignment.question_pdf_path, questionBytes, {
      contentType: "application/pdf",
      upsert: true,
    });
  if (qUpErr) throw new Error(`Gagal upload file soal: ${qUpErr.message}`);

  const { error: kUpErr } = await admin.storage
    .from("answer-keys")
    .upload(assignment.answer_key_pdf_path, answerKeyBytes, {
      contentType: "application/pdf",
      upsert: true,
    });
  if (kUpErr) throw new Error(`Gagal upload file kunci: ${kUpErr.message}`);

  console.log(`      OK — Tugas: "${assignment.title}"`);
  console.log(`      OK — Bucket class-materials : ${assignment.question_pdf_path}`);
  console.log(`      OK — Bucket answer-keys     : ${assignment.answer_key_pdf_path}`);

  // STEP 3: Login live sebagai Mahasiswa Siti -> upload jawaban langsung via JWT Mahasiswa (uji RLS Storage)
  console.log("\n[3/6] Login Auth sebagai Mahasiswa Siti & unggah jawaban ke bucket student-submissions...");
  const studentClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: sitiAuth, error: sitiAuthErr } =
    await studentClient.auth.signInWithPassword({
      email: "siti.122190088@student.itera.ac.id",
      password: "itera2026",
    });
  if (sitiAuthErr || !sitiAuth.user) {
    throw new Error(`Login Siti gagal: ${sitiAuthErr?.message}`);
  }
  const sitiId = sitiAuth.user.id;
  const submissionPath = `${assignment.id}/${sitiId}/122190088-tugas-2-simpleks.pdf`;

  const { error: subUpErr } = await studentClient.storage
    .from("student-submissions")
    .upload(submissionPath, studentBytes, {
      contentType: "application/pdf",
      upsert: true,
    });
  if (subUpErr) {
    throw new Error(`Upload via JWT Mahasiswa ditolak Storage RLS: ${subUpErr.message}`);
  }
  console.log(`      OK — JWT Siti berhasil mengunggah ke student-submissions/${submissionPath}`);

  // Catat submission (persis seperti POST /api/submissions/submit via Service Role)
  const { data: submission, error: subDbErr } = await admin
    .from("submissions")
    .upsert(
      {
        assignment_id: assignment.id,
        student_id: sitiId,
        submission_pdf_path: submissionPath,
        pdf_page_count: 1,
        file_size_bytes: studentBytes.byteLength,
        is_late: false,
        status: "submitted",
        ai_provider_used: null,
        ai_model_name: null,
        ai_score: null,
        ai_breakdown: null,
        ai_error_message: null,
        final_score: null,
        student_feedback: null,
        lecturer_note: null,
        validated_by: null,
        validated_at: null,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: "assignment_id,student_id" }
    )
    .select("*")
    .single();
  if (subDbErr || !submission) {
    throw new Error(`Gagal mencatat submission Siti: ${subDbErr?.message}`);
  }
  console.log(`      OK — Baris submissions tersimpan (id=${submission.id}, status=submitted)`);

  // STEP 4: Jalankan pipeline koreksi otomatis produksi (download -> MuPDF WASM -> 9Router Vision -> clamp JSON)
  console.log("\n[4/6] Menjalankan pipeline koreksi AI otomatis (MuPDF WASM -> 9Router Vision)...");
  await admin
    .from("submissions")
    .update({ status: "grading", ai_error_message: null })
    .eq("id", submission.id);

  const t0 = Date.now();
  const [keyDl, studentDl] = await Promise.all([
    admin.storage.from("answer-keys").download(assignment.answer_key_pdf_path),
    admin.storage.from("student-submissions").download(submissionPath),
  ]);
  if (keyDl.error || !keyDl.data) throw new Error(`Unduh kunci gagal: ${keyDl.error?.message}`);
  if (studentDl.error || !studentDl.data) throw new Error(`Unduh jawaban gagal: ${studentDl.error?.message}`);

  const [keyBuf, stuBuf] = await Promise.all([
    keyDl.data.arrayBuffer(),
    studentDl.data.arrayBuffer(),
  ]);

  const [renderedKey, renderedStudent] = await Promise.all([
    renderPdfBufferToJpegImages(keyBuf, { maxPages: 15, targetWidthPx: 1400, jpegQuality: 82 }),
    renderPdfBufferToJpegImages(stuBuf, { maxPages: 15, targetWidthPx: 1400, jpegQuality: 82 }),
  ]);
  console.log(
    `      OK — MuPDF WASM merender Kunci (${renderedKey.renderedPageCount} hal) & Jawaban Siti (${renderedStudent.renderedPageCount} hal) menjadi JPEG 1400px`
  );

  const weights = assignment.question_weights;
  const maxScore = calculateTotalMaxScore(weights);
  const messages = buildGradingMessages({
    assignmentTitle: assignment.title,
    assignmentInstructions: assignment.instructions,
    questionWeights: weights,
    maxScore,
    aiGradingPrompt: assignment.ai_grading_prompt,
    answerKeyPages: renderedKey.pages,
    studentSubmissionPages: renderedStudent.pages,
  });

  const graded = await gradeWithNineRouter({
    messages,
    questionWeights: weights,
    preferredProvider: assignment.preferred_ai_provider || "gemini",
  });
  const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);

  const { data: savedRow, error: saveErr } = await admin
    .from("submissions")
    .update({
      status: "ai_graded",
      ai_provider_used: graded.providerUsed,
      ai_model_name: graded.modelName,
      ai_score: graded.result.total_recommended_score,
      ai_breakdown: graded.result,
      ai_error_message: null,
    })
    .eq("id", submission.id)
    .select("*")
    .single();
  if (saveErr || !savedRow) {
    throw new Error(`Gagal menyimpan hasil AI ke database: ${saveErr?.message}`);
  }

  console.log(
    `      OK — Koreksi AI selesai dalam ${elapsedSec} detik! Model: ${graded.modelName} (provider: ${graded.providerUsed}, fallback: ${graded.usedFallback})`
  );

  // STEP 5: Cetak hasil koreksi AI secara lengkap untuk inspeksi
  console.log("\n[5/6] HASIL KOREKSI OTOMATIS AI (DRAF UNTUK VALIDASI DOSEN):");
  console.log("-----------------------------------------------------------------------");
  console.log(
    `  Skor Rekomendasi AI : ${graded.result.total_recommended_score} / ${graded.result.max_possible_score}`
  );
  console.log(
    `  Kejernihan Dokumen  : ${graded.result.handwriting_and_image_clarity}`
  );
  console.log(`  Ringkasan Dosen     : ${graded.result.lecturer_summary}`);
  console.log("-----------------------------------------------------------------------");
  for (const q of graded.result.questions) {
    console.log(
      `  • Soal ${q.question_number} — Skor AI: ${q.awarded_points} / ${q.max_points}  [Kejernihan: ${q.clarity_flag}]`
    );
    console.log(`    Umpan Balik Mahasiswa (aman/anti-bocor):`);
    console.log(`      ${q.reasoning_for_student}`);
    console.log(`    Catatan Internal Dosen (privat):`);
    console.log(`      ${q.internal_note_for_lecturer}`);
    console.log("");
  }

  // STEP 6: Verifikasi Live Privasi Mahasiswa vs Akses Dosen di Supabase
  console.log("[6/6] Verifikasi Privasi RLS Setelah Koreksi AI (Mahasiswa vs Dosen):");

  // 6A. Cek yang dilihat Mahasiswa Siti melalui Safe View
  const { data: sitiSafeView, error: sitiViewErr } = await studentClient
    .from("student_submissions_safe_view")
    .select("*")
    .eq("assignment_id", assignment.id)
    .maybeSingle();

  if (sitiViewErr || !sitiSafeView) {
    throw new Error(`Safe View Siti gagal dibaca: ${sitiViewErr?.message}`);
  }
  const hasSensitiveCols =
    "ai_score" in sitiSafeView ||
    "ai_breakdown" in sitiSafeView ||
    "internal_note_for_lecturer" in sitiSafeView;
  const isMasked =
    sitiSafeView.status === "ai_graded" &&
    sitiSafeView.final_score === null &&
    sitiSafeView.student_feedback === null &&
    sitiSafeView.lecturer_note === null;

  if (hasSensitiveCols || !isMasked) {
    throw new Error(
      `PELANGGARAN PRIVASI! Safe View Siti membocorkan draf AI sebelum validasi dosen!`
    );
  }
  console.log(
    `  [PASS] Perspektif Mahasiswa Siti (Safe View): status="${sitiSafeView.status}", final_score=null, student_feedback=null, 0 kolom AI terbocor.`
  );
  await studentClient.auth.signOut();

  // 6B. Cek yang dilihat Dosen Pengampu melalui JWT Dosen
  const lecturerClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error: dosenAuthErr } = await lecturerClient.auth.signInWithPassword({
    email: "prodi.ti@itera.ac.id",
    password: "itera2026",
  });
  if (dosenAuthErr) throw new Error(`Login Dosen gagal: ${dosenAuthErr.message}`);

  const { data: dosenSub, error: dosenSubErr } = await lecturerClient
    .from("submissions")
    .select("id, status, ai_score, ai_model_name, ai_breakdown")
    .eq("id", submission.id)
    .single();
  if (dosenSubErr || !dosenSub) {
    throw new Error(`Dosen gagal membaca draf AI: ${dosenSubErr?.message}`);
  }
  console.log(
    `  [PASS] Perspektif Dosen Pengampu: status="${dosenSub.status}", ai_score=${dosenSub.ai_score}, model="${dosenSub.ai_model_name}", breakdown=${dosenSub.ai_breakdown?.questions?.length ?? 0} soal.`
  );
  await lecturerClient.auth.signOut();

  console.log("\n=======================================================================");
  console.log("  SIMULASI KOREKSI OTOMATIS SELESAI — SIAP DITINJAU DI BROWSER!");
  console.log(
    `  URL Split-Screen Dosen: http://localhost:3000/dosen/kelas/${assignment.class_id}/tugas/${assignment.id}`
  );
  console.log(
    `  URL Halaman Tugas Siti: http://localhost:3000/mahasiswa/kelas/${assignment.class_id}/tugas/${assignment.id}`
  );
  console.log("=======================================================================");
}

main().catch((err) => {
  console.error(
    "\n[simulate:grading] GAGAL:",
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
