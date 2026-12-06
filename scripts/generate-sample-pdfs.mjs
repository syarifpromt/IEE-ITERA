import fs from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const SAMPLES = [
  {
    fileName: "berita-acara-yudisium-2026.pdf",
    badge: "BERITA ACARA RESMI PRODI",
    docNumber: "Nomor: 142/IT9.TI/BA/XI/2026",
    date: "18 November 2026",
    title: "Berita Acara Yudisium & Penetapan Lulusan Periode II 2026",
    pages: [
      {
        heading: "1. Keputusan Rapat Senat Program Studi Teknik Industri ITERA",
        paragraphs: [
          "Pada hari Rabu tanggal 18 November 2026 bertempat di Ruang Rapat Gedung Kuliah 2 (GK2-301) Institut Teknologi Sumatera, telah dilaksanakan Rapat Yudisium Periode II Semester Ganjil Tahun Akademik 2026/2027 Program Studi Teknik Industri.",
          "Berdasarkan hasil verifikasi transkrip nilai, kelulusan Sidang Tugas Akhir, bebas pustaka, serta pemenuhan minimal 144 SKS tanpa nilai E, Program Studi Teknik Industri menetapkan sebanyak 38 mahasiswa dinyatakan LULUS dan berhak menyandang gelar Sarjana Teknik (S.T.).",
          "Distribusi predikat kelulusan pada periode ini meliputi 11 mahasiswa dengan predikat Dengan Pujian (Cum Laude), 22 mahasiswa Sangat Memuaskan, dan 5 mahasiswa Memuaskan.",
        ],
        tableRows: [
          "1. 121190014 | Raka Pratama Wijaya | IPK 3.84 | Dengan Pujian",
          "2. 121190028 | Sinta Nurhaliza Putri | IPK 3.79 | Dengan Pujian",
          "3. 121190041 | Dimas Bagus Saputra | IPK 3.62 | Sangat Memuaskan",
          "4. 121190063 | Aulia Rahmawati | IPK 3.58 | Sangat Memuaskan",
        ],
      },
      {
        heading: "2. Ketentuan Administrasi Wisuda & Pengambilan SKL",
        paragraphs: [
          "Mahasiswa yang namanya tercantum pada lampiran Berita Acara ini wajib melengkapi berkas pendaftaran Wisuda Periode II melalui sistem SIAKAD ITERA paling lambat 27 November 2026 pukul 16:00 WIB.",
          "Surat Keterangan Lulus (SKL) sementara yang telah ditandatangani Koordinator Program Studi dapat diambil di ruang administrasi Prodi Teknik Industri (Gedung E Lantai 2) pada jam layanan 08:30 - 15:30 WIB.",
          "Demikian Berita Acara ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya. Lampung Selatan, 18 November 2026 — Koordinator Program Studi Teknik Industri ITERA.",
        ],
        tableRows: [
          "Jadwal Layanan Administrasi : Senin - Jumat, 08:30 - 15:30 WIB",
          "Lokasi Pengambilan SKL      : Ruang Prodi TI, Gedung E Lt. 2",
          "Kontak Resmi Prodi          : prodi.ti@itera.ac.id",
        ],
      },
    ],
  },
  {
    fileName: "jadwal-uts-ganjil-2026.pdf",
    badge: "PENGUMUMAN AKADEMIK",
    docNumber: "Nomor: 138/IT9.TI/PENG/XI/2026",
    date: "14 November 2026",
    title: "Jadwal Pelaksanaan Ujian Tengah Semester (UTS) Ganjil 2026/2027",
    pages: [
      {
        heading: "1. Jadwal & Pembagian Ruang Ujian Tengah Semester",
        paragraphs: [
          "Diberitahukan kepada seluruh mahasiswa Program Studi Teknik Industri ITERA bahwa Ujian Tengah Semester (UTS) Ganjil Tahun Akademik 2026/2027 akan dilaksanakan secara luring pada tanggal 23 - 28 November 2026.",
          "Mahasiswa wajib hadir minimal 15 menit sebelum ujian dimulai dengan membawa Kartu Tanda Mahasiswa (KTM) asli serta Kartu Peserta Ujian yang telah dicetak dari SIAKAD.",
        ],
        tableRows: [
          "Senin, 23 Nov  | 08:00-10:00 | TI2103 Penelitian Operasional I | GK2-304 (RA-RB)",
          "Selasa, 24 Nov | 09:30-11:30 | TI2105 Ergonomi & PSK           | GK1-202 (RA-RC)",
          "Rabu, 25 Nov   | 13:00-15:00 | TI2107 Statistika Industri II   | GK1-208 (RA-RD)",
          "Kamis, 26 Nov  | 08:00-10:00 | TI3102 Pengendalian Mutu        | GK2-301 (RA-RB)",
          "Jumat, 27 Nov  | 08:30-10:30 | TI3104 Tata Letak Fasilitas     | GKU-102 (RA-RC)",
        ],
      },
      {
        heading: "2. Tata Tertib Peserta & Prosedur Ujian Susulan",
        paragraphs: [
          "Peserta ujian hanya diperkenankan menggunakan kalkulator ilmiah non-programmable untuk mata kuliah komputasi dan dilarang keras mengaktifkan telepon genggam selama ujian berlangsung.",
          "Mahasiswa yang berhalangan hadir karena sakit rawat inap atau penugasan resmi kampus dapat mengajukan permohonan UTS Susulan maksimal 3 hari kerja setelah jadwal ujian dengan melampirkan bukti resmi kepada Koordinator Prodi.",
        ],
        tableRows: [
          "Batas Keterlambatan Masuk : Maksimal 15 menit setelah ujian dimulai",
          "Batas Pengajuan Susulan   : 3 hari kerja pasca jadwal mata kuliah",
          "Portal Informasi Resmi    : IEE ITERA (Teknik Industri ITERA)",
        ],
      },
    ],
  },
  {
    fileName: "edaran-kp-ta-ti-itera.pdf",
    badge: "EDARAN RESMI PRODI",
    docNumber: "Nomor: 129/IT9.TI/SE/XI/2026",
    date: "08 November 2026",
    title: "Edaran Prosedur Pengajuan Kerja Praktik (KP) & Tugas Akhir",
    pages: [
      {
        heading: "1. Persyaratan Pengajuan Kerja Praktik (KP) Semester Genap",
        paragraphs: [
          "Mahasiswa Teknik Industri yang akan mengambil mata kuliah Kerja Praktik (TI3290) pada semester mendatang wajib telah menempuh minimal 90 SKS dengan IPK paling rendah 2.25 serta lulus mata kuliah prasyarat inti.",
          "Pengajuan surat pengantar perusahaan dilakukan melalui formulir pengajuan daring Prodi dengan melampirkan transkrip sementara dan proposal singkat topik kajian sistem industri.",
        ],
        tableRows: [
          "Tahap 1 | Pengajuan Usulan & Pembimbing | 10 - 25 November 2026",
          "Tahap 2 | Penerbitan Surat Pengantar    | 26 Nov - 04 Des 2026",
          "Tahap 3 | Pelaksanaan KP di Industri    | Januari - Februari 2027",
        ],
      },
      {
        heading: "2. Alur Pendaftaran Seminar Proposal & Tugas Akhir (TA)",
        paragraphs: [
          "Mahasiswa tingkat akhir wajib melakukan bimbingan terstruktur minimal 6 kali pertemuan dengan dosen pembimbing utama sebelum mendaftar Seminar Proposal Tugas Akhir.",
          "Seluruh berkas draft proposal berformat PDF (maksimal 10 MB) diunggah melalui portal akademik untuk penjadwalan dosen penguji oleh Komisi Tugas Akhir Teknik Industri ITERA.",
        ],
        tableRows: [
          "Prasyarat SKS Tugas Akhir : Minimal 110 SKS lulus",
          "Batas Daftar Sempro       : 11 Desember 2026 pukul 23:59 WIB",
          "Komisi KP & TA            : Ruang Prodi TI ITERA (Gedung E)",
        ],
      },
    ],
  },
];

function wrapText(text, maxChars) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxChars) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function generatePdf(sample, outDir) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const cobalt = rgb(11 / 255, 90 / 255, 162 / 255);
  const gold = rgb(201 / 255, 162 / 255, 54 / 255);
  const charcoal = rgb(17 / 255, 24 / 255, 39 / 255);
  const slate = rgb(51 / 255, 65 / 255, 85 / 255);
  const muted = rgb(96 / 255, 111 / 255, 134 / 255);
  const lightBox = rgb(244 / 255, 247 / 255, 250 / 255);
  const borderCol = rgb(220 / 255, 228 / 255, 238 / 255);

  const totalPages = sample.pages.length;

  sample.pages.forEach((pageData, index) => {
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const { width, height } = page.getSize();

    // Header Cobalt Band
    page.drawRectangle({
      x: 0,
      y: height - 92,
      width,
      height: 92,
      color: cobalt,
    });
    page.drawRectangle({
      x: 0,
      y: height - 96,
      width,
      height: 4,
      color: gold,
    });

    page.drawText("INSTITUT TEKNOLOGI SUMATERA (ITERA)", {
      x: 48,
      y: height - 34,
      size: 11,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText("PROGRAM STUDI TEKNIK INDUSTRI — IEE ITERA", {
      x: 48,
      y: height - 52,
      size: 13,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText(
      "Jl. Terusan Ryacudu, Way Huwi, Jati Agung, Lampung Selatan 35365",
      {
        x: 48,
        y: height - 70,
        size: 9,
        font: fontRegular,
        color: rgb(0.9, 0.94, 1),
      }
    );

    let y = height - 130;

    // Document metadata badge on page 1
    if (index === 0) {
      page.drawText(`${sample.badge}  |  ${sample.date}`, {
        x: 48,
        y,
        size: 9.5,
        font: fontBold,
        color: cobalt,
      });
      y -= 22;

      for (const line of wrapText(sample.title, 54)) {
        page.drawText(line, {
          x: 48,
          y,
          size: 16,
          font: fontBold,
          color: charcoal,
        });
        y -= 22;
      }

      page.drawText(sample.docNumber, {
        x: 48,
        y: y + 2,
        size: 10,
        font: fontMono,
        color: muted,
      });
      y -= 24;

      page.drawLine({
        start: { x: 48, y },
        end: { x: width - 48, y },
        thickness: 1,
        color: borderCol,
      });
      y -= 28;
    }

    // Section heading
    page.drawText(pageData.heading, {
      x: 48,
      y,
      size: 12.5,
      font: fontBold,
      color: cobalt,
    });
    y -= 24;

    // Paragraphs
    for (const para of pageData.paragraphs) {
      const lines = wrapText(para, 76);
      for (const line of lines) {
        page.drawText(line, {
          x: 48,
          y,
          size: 10.5,
          font: fontRegular,
          color: slate,
        });
        y -= 16;
      }
      y -= 10;
    }

    // Structured Monospace Table Box
    if (pageData.tableRows?.length) {
      const boxHeight = pageData.tableRows.length * 22 + 24;
      page.drawRectangle({
        x: 48,
        y: y - boxHeight + 12,
        width: width - 96,
        height: boxHeight,
        color: lightBox,
        borderColor: borderCol,
        borderWidth: 1,
      });

      let rowY = y - 8;
      for (const row of pageData.tableRows) {
        page.drawText(row, {
          x: 60,
          y: rowY,
          size: 9.2,
          font: fontMono,
          color: charcoal,
        });
        rowY -= 22;
      }
    }

    // Footer
    page.drawLine({
      start: { x: 48, y: 54 },
      end: { x: width - 48, y: 54 },
      thickness: 0.75,
      color: borderCol,
    });
    page.drawText("IEE ITERA — Dokumen Resmi Akademik Teknik Industri ITERA", {
      x: 48,
      y: 36,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });
    page.drawText(`Halaman ${index + 1} dari ${totalPages}`, {
      x: width - 135,
      y: 36,
      size: 8.5,
      font: fontMono,
      color: muted,
    });
  });

  const pdfBytes = await pdfDoc.save();
  const outPath = path.join(outDir, sample.fileName);
  fs.writeFileSync(outPath, pdfBytes);
  console.log(
    `[generate-sample-pdfs] Dibuat ${outPath} (${pdfBytes.length} bytes)`
  );
}

async function main() {
  const outDir = path.join(process.cwd(), "public", "samples");
  fs.mkdirSync(outDir, { recursive: true });
  for (const sample of SAMPLES) {
    await generatePdf(sample, outDir);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
