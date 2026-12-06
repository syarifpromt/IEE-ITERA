/**
 * IEE ITERA — Generator Paket Uji Coba Koreksi AI (4 Berkas PDF Siap Unggah)
 * Jalankan: node scripts/generate-ai-test-kit.mjs
 *
 * Menghasilkan 4 file di folder `uji-coba-ai/`:
 * 1. 01_Soal_Tugas_Dosen_TI2103.pdf               -> Diunggah Dosen pada kolom File Soal
 * 2. 02_Kunci_Jawaban_Dosen_PRIVAT_TI2103.pdf     -> Diunggah Dosen pada kolom File Kunci (Privat)
 * 3. 03_Jawaban_Mahasiswa_A_Budi_122190045.pdf    -> Diunggah Mahasiswa A (Target Akurasi: ~98-100 / 100)
 * 4. 04_Jawaban_Mahasiswa_B_Siti_122190088.pdf    -> Diunggah Mahasiswa B (Target Parsial: ~55-63 / 100)
 */
import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { validatePdfBuffer } from "../src/lib/pdf/validate-pdf-client.ts";
import { renderPdfBufferToJpegImages } from "../src/lib/ai/pdf-to-images.ts";

async function buildAcademicPdf({
  headerBadge,
  title,
  subtitle,
  metaLines,
  sections,
}) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4 portrait
  const marginX = 46;
  const maxY = 795;
  const minY = 56;
  let y = maxY;

  const ensureSpace = (needed) => {
    if (y - needed < minY) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = maxY;
    }
  };

  // Header bar Cobalt ITERA (#0B5AA2)
  page.drawRectangle({
    x: 0,
    y: 778,
    width: 595.28,
    height: 64,
    color: rgb(0.043, 0.353, 0.635),
  });
  page.drawText(headerBadge, {
    x: marginX,
    y: 820,
    size: 8.5,
    font: fontBold,
    color: rgb(0.84, 0.92, 1),
  });
  page.drawText(title, {
    x: marginX,
    y: 801,
    size: 13.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(subtitle, {
    x: marginX,
    y: 786,
    size: 9.2,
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
    ensureSpace(46);
    page.drawText(section.heading, {
      x: marginX,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.043, 0.353, 0.635),
    });
    y -= 16;

    for (const block of section.lines) {
      const isMono = typeof block === "object" && block.mono;
      const isBold = typeof block === "object" && block.bold;
      const text = typeof block === "object" ? block.text : block;
      const font = isMono ? fontMono : isBold ? fontBold : fontRegular;
      const size = isMono ? 8.6 : 9.8;
      const lineHeight = isMono ? 12.6 : 14.2;

      ensureSpace(lineHeight + 4);
      if (text) {
        page.drawText(text, {
          x: isMono ? marginX + 6 : marginX,
          y,
          size,
          font,
          color: isMono ? rgb(0.08, 0.12, 0.18) : rgb(0.14, 0.19, 0.27),
        });
      }
      y -= lineHeight;
    }
    y -= 10;
  }

  const pages = pdfDoc.getPages();
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: marginX, y: 40 },
      end: { x: 595.28 - marginX, y: 40 },
      thickness: 0.6,
      color: rgb(0.86, 0.89, 0.93),
    });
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

async function main() {
  const outDir = path.join(process.cwd(), "uji-coba-ai");
  fs.mkdirSync(outDir, { recursive: true });

  // =========================================================================
  // FILE 1: SOAL TUGAS DOSEN
  // =========================================================================
  const soalBytes = await buildAcademicPdf({
    headerBadge: "INSTITUT TEKNOLOGI SUMATERA • PROGRAM STUDI TEKNIK INDUSTRI",
    title: "TUGAS UJI COBA: METODE SIMPLEKS & ANALISIS SENSITIVITAS",
    subtitle: "TI2103 Penelitian Operasional I — Kelas Paralel RA (Semester Ganjil 2026/2027)",
    metaLines: [
      "Dosen Pengampu : Dr. Eng. Ratna Dewi, S.T., M.T.",
      "Total Bobot    : 100 Poin (Soal 1: 30 poin | Soal 2a: 40 poin | Soal 2b: 30 poin)",
      "Ketentuan File : Kumpulkan 1 berkas PDF ketik atau scan tulisan tangan (Maks. 10 MB / 15 Hal)",
    ],
    sections: [
      {
        heading: "Studi Kasus Optimasi Lini Produksi — PT Lampung Manufaktur",
        lines: [
          "PT Lampung Manufaktur memproduksi dua jenis furnitur kerja unggulan setiap minggu:",
          "  - x1 = jumlah unit Meja Kerja (keuntungan bersih Rp 40 ribu per unit)",
          "  - x2 = jumlah unit Kursi Ergonomis (keuntungan bersih Rp 30 ribu per unit)",
          "",
          "Model Programa Linier:",
          { mono: true, text: "Maksimasi  Z = 40 x1 + 30 x2   (dalam ribu rupiah)" },
          { mono: true, text: "Kendala 1 (Jam Perakitan)    : 2 x1 +   x2 <= 100" },
          { mono: true, text: "Kendala 2 (Jam Finishing)    :   x1 +   x2 <=  80" },
          { mono: true, text: "Kendala 3 (Batas Permintaan) :   x1        <=  40" },
          { mono: true, text: "Syarat Non-Negativitas       : x1, x2 >= 0" },
        ],
      },
      {
        heading: "Instruksi & Rincian Soal",
        lines: [
          { bold: true, text: "Soal 1 (30 Poin) — Bentuk Standar & Tabel Simpleks Awal" },
          "Ubahlah model di atas ke dalam bentuk standar dengan menambahkan variabel slack s1, s2, dan s3.",
          "Susun Tabel Simpleks Awal secara lengkap beserta penentuan kolom pivot dan uji rasio minimum.",
          "",
          { bold: true, text: "Soal 2a (40 Poin) — Iterasi Pivot Simpleks Hingga Optimal" },
          "Selesaikan model tersebut menggunakan Metode Simpleks Tabular langkah demi langkah hingga",
          "seluruh koefisien pada baris Z bernilai non-negatif (>= 0). Tunjukkan kolom masuk, baris keluar,",
          "operasi baris elementer (OBE), serta tabel hasil pada setiap iterasi.",
          "",
          { bold: true, text: "Soal 2b (30 Poin) — Interpretasi Solusi Optimal & Shadow Price" },
          "Tuliskan rekomendasi jumlah produksi optimal (x1, x2), total keuntungan maksimum (Z*), serta",
          "analisis nilai shadow price (dual price) dan status kendala (aktif/sisa slack) untuk ketiga kendala.",
        ],
      },
    ],
  });

  // =========================================================================
  // FILE 2: KUNCI JAWABAN & RUBRIK DOSEN (PRIVAT)
  // =========================================================================
  const kunciBytes = await buildAcademicPdf({
    headerBadge: "DOKUMEN RAHASIA DOSEN — KUNCI JAWABAN & RUBRIK PENILAIAN",
    title: "KUNCI JAWABAN: METODE SIMPLEKS & ANALISIS SENSITIVITAS",
    subtitle: "Hanya untuk Dosen Pengampu & Evaluasi AI 9Router (DILARANG DIBOCORKAN KE MAHASISWA)",
    metaLines: [
      "Mata Kuliah : TI2103 Penelitian Operasional I — Dr. Eng. Ratna Dewi, S.T., M.T.",
      "Rubrik Poin : Soal 1 = 30 poin | Soal 2a = 40 poin | Soal 2b = 30 poin (Total = 100 Poin)",
    ],
    sections: [
      {
        heading: "Kunci Soal 1 (30 Poin) — Bentuk Standar & Tabel Awal",
        lines: [
          { bold: true, text: "A. Bentuk Standar (15 Poin):" },
          { mono: true, text: "Z - 40 x1 - 30 x2 + 0 s1 + 0 s2 + 0 s3 = 0" },
          { mono: true, text: "2 x1 +   x2 + s1              = 100" },
          { mono: true, text: "  x1 +   x2      + s2         =  80" },
          { mono: true, text: "  x1                  + s3    =  40   ;  x1, x2, s1, s2, s3 >= 0" },
          "",
          { bold: true, text: "B. Tabel Simpleks Awal / Iterasi 0 (15 Poin):" },
          { mono: true, text: "Basis |   x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Uji Rasio (Pivot x1)" },
          { mono: true, text: "------+------+------+-----+-----+-----+------+---------------------" },
          { mono: true, text: "  s1  |    2 |    1 |   1 |   0 |   0 |  100 | 100 / 2 = 50" },
          { mono: true, text: "  s2  |    1 |    1 |   0 |   1 |   0 |   80 |  80 / 1 = 80" },
          { mono: true, text: "  s3  |   [1]|    0 |   0 |   0 |   1 |   40 |  40 / 1 = 40 (MIN -> keluar)" },
          { mono: true, text: "   Z  |  -40 |  -30 |   0 |   0 |   0 |    0 | x1 masuk (-40)" },
        ],
      },
      {
        heading: "Kunci Soal 2a (40 Poin) — Iterasi Pivot Simpleks (3 Iterasi)",
        lines: [
          { bold: true, text: "Iterasi 1 (12 Poin): x1 masuk, s3 keluar | OBE: R_s1 - 2*R_x1, R_s2 - R_x1, R_Z + 40*R_x1" },
          { mono: true, text: "Basis |  x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Uji Rasio (Pivot x2)" },
          { mono: true, text: "  s1  |   0 |   [1]|   1 |   0 |  -2 |   20 | 20 / 1 = 20 (MIN -> keluar)" },
          { mono: true, text: "  s2  |   0 |    1 |   0 |   1 |  -1 |   40 | 40 / 1 = 40" },
          { mono: true, text: "  x1  |   1 |    0 |   0 |   0 |   1 |   40 | -" },
          { mono: true, text: "   Z  |   0 |  -30 |   0 |   0 |  40 | 1600 | Belum optimal (x2 = -30)" },
          "",
          { bold: true, text: "Iterasi 2 (13 Poin): x2 masuk, s1 keluar | OBE: R_s2 - R_x2, R_Z + 30*R_x2" },
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |   s3 |  RHS | Uji Rasio (Pivot s3)" },
          { mono: true, text: "  x2  |   0 |   1 |   1 |   0 |   -2 |   20 | (negatif, tidak dipilih)" },
          { mono: true, text: "  s2  |   0 |   0 |  -1 |   1 |   [1]|   20 | 20 / 1 = 20 (MIN -> keluar)" },
          { mono: true, text: "  x1  |   1 |   0 |   0 |   0 |    1 |   40 | 40 / 1 = 40" },
          { mono: true, text: "   Z  |   0 |   0 |  30 |   0 |  -20 | 2200 | BELUM OPTIMAL! s3 = -20 < 0" },
          "",
          { bold: true, text: "Iterasi 3 — OPTIMAL (15 Poin): s3 masuk, s2 keluar | OBE: R_x2+2*R_s3, R_x1-R_s3, R_Z+20*R_s3" },
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |  s3 |  RHS" },
          { mono: true, text: "  x2  |   0 |   1 |  -1 |   2 |   0 |   60" },
          { mono: true, text: "  s3  |   0 |   0 |  -1 |   1 |   1 |   20" },
          { mono: true, text: "  x1  |   1 |   0 |   1 |  -1 |   0 |   20" },
          { mono: true, text: "   Z  |   0 |   0 |  10 |  20 |   0 | 2600  (OPTIMAL: semua koefisien Z >= 0)" },
        ],
      },
      {
        heading: "Kunci Soal 2b (30 Poin) — Interpretasi Solusi Optimal & Shadow Price",
        lines: [
          { bold: true, text: "A. Solusi Optimal (12 Poin):" },
          "Produksi optimal adalah x1 = 20 unit Meja Kerja dan x2 = 60 unit Kursi Ergonomis per minggu,",
          "dengan keuntungan maksimum Z* = 40(20) + 30(60) = Rp 2.600 ribu (Rp 2.600.000) per minggu.",
          "",
          { bold: true, text: "B. Analisis Shadow Price 3 Kendala (18 Poin = 6 Poin per kendala):" },
          "1. Kendala 1 (Jam Perakitan, s1): Shadow price y1 = Rp 10 ribu/jam. Kendala aktif/binding (s1 = 0).",
          "   Tambahan 1 jam perakitan akan menaikkan keuntungan optimal sebesar Rp 10 ribu.",
          "2. Kendala 2 (Jam Finishing, s2): Shadow price y2 = Rp 20 ribu/jam. Kendala aktif/binding (s2 = 0).",
          "   Tambahan 1 jam finishing akan menaikkan keuntungan optimal sebesar Rp 20 ribu.",
          "3. Kendala 3 (Batas Permintaan Meja, s3): Shadow price y3 = Rp 0. Kendala tidak aktif/non-binding",
          "   karena masih tersisa slack s3 = 20 unit (produksi meja 20 unit dari batas maksimal 40 unit).",
        ],
      },
    ],
  });

  // =========================================================================
  // FILE 3: JAWABAN MAHASISWA A — BUDI SANTOSO (TARGET: 98-100 / 100 — SEMPURNA)
  // =========================================================================
  const budiBytes = await buildAcademicPdf({
    headerBadge: "LEMBAR JAWABAN MAHASISWA — IEE ITERA",
    title: "JAWABAN TUGAS: METODE SIMPLEKS & ANALISIS SENSITIVITAS",
    subtitle: "TI2103 Penelitian Operasional I — Kelas Paralel RA",
    metaLines: [
      "Nama Mahasiswa : Budi Santoso",
      "NIM            : 122190045",
      "Program Studi  : Teknik Industri — Institut Teknologi Sumatera",
    ],
    sections: [
      {
        heading: "Jawaban Nomor 1 — Bentuk Standar & Tabel Simpleks Awal",
        lines: [
          "Dengan menambahkan variabel slack s1 (Jam Perakitan), s2 (Jam Finishing), dan s3 (Permintaan Meja),",
          "model programa linier dalam bentuk standar adalah:",
          { mono: true, text: "Z - 40 x1 - 30 x2 + 0 s1 + 0 s2 + 0 s3 = 0" },
          { mono: true, text: "2 x1 +   x2 + s1              = 100" },
          { mono: true, text: "  x1 +   x2      + s2         =  80" },
          { mono: true, text: "  x1                  + s3    =  40" },
          { mono: true, text: "Syarat non-negativitas: x1, x2, s1, s2, s3 >= 0" },
          "",
          "Tabel Simpleks Awal (Iterasi 0):",
          { mono: true, text: "Basis |   x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio (kolom pivot x1)" },
          { mono: true, text: "------+------+------+-----+-----+-----+------+-----------------------" },
          { mono: true, text: "  s1  |    2 |    1 |   1 |   0 |   0 |  100 | 100 / 2 = 50" },
          { mono: true, text: "  s2  |    1 |    1 |   0 |   1 |   0 |   80 |  80 / 1 = 80" },
          { mono: true, text: "  s3  |   [1]|    0 |   0 |   0 |   1 |   40 |  40 / 1 = 40 (keluar)" },
          { mono: true, text: "   Z  |  -40 |  -30 |   0 |   0 |   0 |    0 | x1 masuk (paling negatif)" },
        ],
      },
      {
        heading: "Jawaban Nomor 2a — Iterasi Pivot Simpleks Lengkap",
        lines: [
          { bold: true, text: "Iterasi 1: x1 masuk menggantikan s3 (elemen pivot = 1)." },
          "OBE: R_x1 = R_s3 ; R_s1' = R_s1 - 2*R_x1 ; R_s2' = R_s2 - R_x1 ; R_Z' = R_Z + 40*R_x1.",
          { mono: true, text: "Basis |  x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio (kolom pivot x2)" },
          { mono: true, text: "  s1  |   0 |   [1]|   1 |   0 |  -2 |   20 | 20 / 1 = 20 (keluar)" },
          { mono: true, text: "  s2  |   0 |    1 |   0 |   1 |  -1 |   40 | 40 / 1 = 40" },
          { mono: true, text: "  x1  |   1 |    0 |   0 |   0 |   1 |   40 | -" },
          { mono: true, text: "   Z  |   0 |  -30 |   0 |   0 |  40 | 1600 | Belum optimal (x2 = -30)" },
          "",
          { bold: true, text: "Iterasi 2: x2 masuk menggantikan s1 (elemen pivot = 1)." },
          "OBE: R_x2 = R_s1 ; R_s2' = R_s2 - R_x2 ; R_Z' = R_Z + 30*R_x2.",
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |   s3 |  RHS | Rasio (kolom pivot s3)" },
          { mono: true, text: "  x2  |   0 |   1 |   1 |   0 |   -2 |   20 | (negatif, diabaikan)" },
          { mono: true, text: "  s2  |   0 |   0 |  -1 |   1 |   [1]|   20 | 20 / 1 = 20 (keluar)" },
          { mono: true, text: "  x1  |   1 |   0 |   0 |   0 |    1 |   40 | 40 / 1 = 40" },
          { mono: true, text: "   Z  |   0 |   0 |  30 |   0 |  -20 | 2200 | Belum optimal (s3 = -20)" },
          "",
          { bold: true, text: "Iterasi 3: s3 masuk menggantikan s2 (elemen pivot = 1)." },
          "OBE: R_s3 = R_s2 ; R_x2' = R_x2 + 2*R_s3 ; R_x1' = R_x1 - R_s3 ; R_Z' = R_Z + 20*R_s3.",
          { mono: true, text: "Basis |  x1 |  x2 |  s1 |  s2 |  s3 |  RHS" },
          { mono: true, text: "  x2  |   0 |   1 |  -1 |   2 |   0 |   60" },
          { mono: true, text: "  s3  |   0 |   0 |  -1 |   1 |   1 |   20" },
          { mono: true, text: "  x1  |   1 |   0 |   1 |  -1 |   0 |   20" },
          { mono: true, text: "   Z  |   0 |   0 |  10 |  20 |   0 | 2600" },
          "Seluruh koefisien pada baris Z sudah >= 0, sehingga solusi optimal telah tercapai.",
        ],
      },
      {
        heading: "Jawaban Nomor 2b — Interpretasi Solusi Optimal & Shadow Price",
        lines: [
          "1. Rekomendasi Produksi Optimal:",
          "   PT Lampung Manufaktur sebaiknya memproduksi x1 = 20 unit Meja Kerja dan x2 = 60 unit",
          "   Kursi Ergonomis setiap minggu untuk mencapai keuntungan maksimum Z* = Rp 2.600 ribu",
          "   (Rp 2.600.000 per minggu). Uji cek: 40(20) + 30(60) = 800 + 1800 = 2600.",
          "",
          "2. Interpretasi Shadow Price (Dual Price) & Status Sumber Daya:",
          "   - Kendala 1 (Jam Perakitan, s1): Shadow price = Rp 10 ribu/jam. Kendala bersifat aktif",
          "     (binding, s1 = 0). Penambahan 1 jam perakitan akan menambah keuntungan sebesar Rp 10 ribu.",
          "   - Kendala 2 (Jam Finishing, s2): Shadow price = Rp 20 ribu/jam. Kendala bersifat aktif",
          "     (binding, s2 = 0). Penambahan 1 jam finishing akan menambah keuntungan sebesar Rp 20 ribu.",
          "   - Kendala 3 (Batas Permintaan Meja, s3): Shadow price = Rp 0. Kendala tidak aktif",
          "     (non-binding) karena masih ada sisa kuota permintaan s3 = 20 unit (hanya diproduksi 20 dari 40).",
        ],
      },
    ],
  });

  // =========================================================================
  // FILE 4: JAWABAN MAHASISWA B — SITI RAHMAWATI (TARGET: ~55-63 / 100 — PARSIAL)
  // =========================================================================
  const sitiBytes = await buildAcademicPdf({
    headerBadge: "LEMBAR JAWABAN MAHASISWA — IEE ITERA",
    title: "JAWABAN TUGAS: METODE SIMPLEKS & ANALISIS SENSITIVITAS",
    subtitle: "TI2103 Penelitian Operasional I — Kelas Paralel RA",
    metaLines: [
      "Nama Mahasiswa : Siti Rahmawati",
      "NIM            : 122190088",
      "Program Studi  : Teknik Industri — Institut Teknologi Sumatera",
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
          "Tabel Simpleks Awal:",
          { mono: true, text: "Basis |   x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio" },
          { mono: true, text: "------+------+------+-----+-----+-----+------+------" },
          { mono: true, text: "  s1  |    2 |    1 |   1 |   0 |   0 |  100 | 100/2 = 50" },
          { mono: true, text: "  s2  |    1 |    1 |   0 |   1 |   0 |   80 |  80/1 = 80" },
          { mono: true, text: "  s3  |    1 |    0 |   0 |   0 |   1 |   40 |  40/1 = 40 (keluar)" },
          { mono: true, text: "   Z  |  -40 |  -30 |   0 |   0 |   0 |    0 | x1 masuk (-40)" },
        ],
      },
      {
        heading: "Jawaban Nomor 2a — Iterasi Pivot Simpleks",
        lines: [
          { bold: true, text: "Iterasi 1: x1 masuk menggantikan s3 (elemen pivot = 1)." },
          "OBE: Baris s1 = s1 - 2*x1 ; Baris s2 = s2 - x1 ; Baris Z = Z + 40*x1.",
          { mono: true, text: "Basis |  x1 |   x2 |  s1 |  s2 |  s3 |  RHS | Rasio (kolom x2)" },
          { mono: true, text: "  s1  |   0 |    1 |   1 |   0 |  -2 |   20 | 20/1 = 20 (keluar)" },
          { mono: true, text: "  s2  |   0 |    1 |   0 |   1 |  -1 |   40 | 40/1 = 40" },
          { mono: true, text: "  x1  |   1 |    0 |   0 |   0 |   1 |   40 | -" },
          { mono: true, text: "   Z  |   0 |  -30 |   0 |   0 |  40 | 1600 | x2 masuk (-30)" },
          "",
          { bold: true, text: "Iterasi 2: x2 masuk menggantikan s1 (elemen pivot = 1)." },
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

  const files = [
    { name: "01_Soal_Tugas_Dosen_TI2103.pdf", bytes: soalBytes },
    { name: "02_Kunci_Jawaban_Dosen_PRIVAT_TI2103.pdf", bytes: kunciBytes },
    { name: "03_Jawaban_Mahasiswa_A_Budi_122190045.pdf", bytes: budiBytes },
    { name: "04_Jawaban_Mahasiswa_B_Siti_122190088.pdf", bytes: sitiBytes },
  ];

  for (const f of files) {
    const fullPath = path.join(outDir, f.name);
    fs.writeFileSync(fullPath, f.bytes);
    const check = await validatePdfBuffer(f.bytes, f.name, "application/pdf", {
      maxSizeMb: 10,
      maxPages: 15,
    });
    const rendered = await renderPdfBufferToJpegImages(f.bytes, {
      maxPages: 15,
      targetWidthPx: 1400,
      jpegQuality: 82,
    });
    if (!check.valid) {
      throw new Error(`Validasi gagal untuk ${f.name}: ${check.message}`);
    }
    console.log(
      `[OK] ${f.name} — ${check.formattedSize}, ${check.pageCount} halaman (MuPDF render ${rendered.renderedPageCount} hal)`
    );
  }
}

main().catch((err) => {
  console.error("[generate-ai-test-kit] GAGAL:", err);
  process.exit(1);
});
