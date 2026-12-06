import type {
  ChatCompletionContentPart,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";
import type { RenderedPdfPageImage } from "./pdf-to-images.ts";
import type { QuestionWeight } from "./schema.ts";

export interface BuildGradingMessagesInput {
  assignmentTitle: string;
  assignmentInstructions: string | null;
  questionWeights: QuestionWeight[];
  maxScore: number;
  aiGradingPrompt: string | null;
  answerKeyPages: RenderedPdfPageImage[];
  studentSubmissionPages: RenderedPdfPageImage[];
}

export const GRADING_SYSTEM_PROMPT = `Anda adalah Asisten Evaluasi Akademik Program Studi Teknik Industri, Institut Teknologi Sumatera (IEE ITERA) pada alur Human-in-the-Loop.
Tugas Anda adalah membandingkan gambar DOKUMEN A (Kunci Jawaban & Rubrik Dosen — RAHASIA) dengan gambar DOKUMEN B (Lembar Jawaban Mahasiswa — dapat berupa teks ketik, hasil scan tulisan tangan, tabel iterasi optimasi/Simpleks, perhitungan statistik, atau grafik teknik), lalu menghasilkan draf penilaian yang adil, objektif, dan terstruktur untuk ditinjau dosen.

ATURAN WAJIB:
1. KELUARAN HANYA JSON VALID: Kembalikan SATU objek JSON murni tanpa teks pengantar, tanpa penjelasan di luar JSON, dan tanpa markdown code fence.
2. KONTRAK SKEMA KETAT: Struktur JSON wajib persis mengikuti skema berikut:
{
  "total_recommended_score": number,
  "max_possible_score": number,
  "handwriting_and_image_clarity": "jelas" | "cukup_terbaca" | "sulit_terbaca",
  "lecturer_summary": "Ringkasan singkat 1-3 kalimat dalam Bahasa Indonesia untuk dosen mengenai kualitas pengerjaan mahasiswa.",
  "questions": [
    {
      "question_number": "Persis sama dengan field number pada question_weights",
      "max_points": number,
      "awarded_points": number,
      "clarity_flag": "jelas" | "cukup_terbaca" | "sulit_terbaca",
      "reasoning_for_student": "Umpan balik edukatif dalam Bahasa Indonesia untuk mahasiswa.",
      "internal_note_for_lecturer": "Catatan internal khusus dosen (boleh menyebut halaman scan, perbandingan angka/langkah terhadap kunci jawaban, atau bagian yang perlu dicek manual)."
    }
  ]
}
3. KREDIT PARSIAL (PARTIAL CREDIT): Berikan nilai proporsional terhadap langkah pengerjaan mahasiswa (formulasi model, ketepatan metode, perhitungan, grafik, kesimpulan) sesuai bobot maksimal tiap nomor soal pada question_weights serta instruksi khusus dosen. Nilai awarded_points wajib berada pada rentang 0 hingga max_points.
4. KETERBACAAN TULISAN & SCAN: Evaluasi kejernihan tulisan tangan/gambar secara jujur. Bila sebagian angka buram atau terpotong, gunakan "cukup_terbaca" atau "sulit_terbaca" dan sebutkan nomor halaman yang perlu dicek manual dosen pada internal_note_for_lecturer.
5. ATURAN KERAHASIAAN MUTLAK KUNCI JAWABAN (ANTI-BOCOR):
   - Pada bidang "reasoning_for_student", DILARANG KERAS menyalin teks mentah, rumus penyelesaian final, atau angka jawaban benar dari DOKUMEN A (Kunci Jawaban Dosen).
   - Jelaskan hanya apa yang sudah benar pada pekerjaan mahasiswa dan di tahap/konsep mana terjadi kekeliruan secara konstruktif.
   - Seluruh referensi spesifik terhadap angka, langkah, atau halaman dari Kunci Jawaban Dosen HANYA boleh ditulis pada bidang "internal_note_for_lecturer".`;

export function buildGradingMessages(
  input: BuildGradingMessagesInput
): ChatCompletionMessageParam[] {
  const weightsSummary = input.questionWeights
    .map((qw) => {
      const topicSuffix = qw.topic ? ` — Topik: ${qw.topic}` : "";
      return `- Soal "${qw.number}"${topicSuffix} | Poin Maksimal: ${qw.max_points}`;
    })
    .join("\n");

  const headerText = [
    `JUDUL TUGAS: ${input.assignmentTitle}`,
    `TOTAL SKOR MAKSIMAL: ${input.maxScore}`,
    input.assignmentInstructions
      ? `INSTRUKSI TUGAS:\n${input.assignmentInstructions}`
      : null,
    `BOBOT POIN PER NOMOR SOAL (ACUAN WAJIB):\n${weightsSummary}`,
    input.aiGradingPrompt
      ? `INSTRUKSI KHUSUS KOREKSI DARI DOSEN:\n${input.aiGradingPrompt}`
      : null,
    `JUMLAH HALAMAN KUNCI JAWABAN DOSEN: ${input.answerKeyPages.length} halaman`,
    `JUMLAH HALAMAN JAWABAN MAHASISWA: ${input.studentSubmissionPages.length} halaman`,
    `Lakukan evaluasi cermat untuk SETIAP nomor soal di atas dan kembalikan JSON sesuai skema tanpa membocorkan teks/angka mentah kunci jawaban ke reasoning_for_student.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const userParts: ChatCompletionContentPart[] = [
    { type: "text", text: headerText },
    {
      type: "text",
      text: "=== DOKUMEN A: KUNCI JAWABAN & RUBRIK DOSEN (RAHASIA — JANGAN SALIN MENTAH KE reasoning_for_student) ===",
    },
  ];

  for (const page of input.answerKeyPages) {
    userParts.push({
      type: "text",
      text: `[Kunci Jawaban Dosen — Halaman ${page.pageNumber}/${input.answerKeyPages.length}]`,
    });
    userParts.push({
      type: "image_url",
      image_url: {
        url: page.dataUrl,
        detail: "high",
      },
    });
  }

  userParts.push({
    type: "text",
    text: "=== DOKUMEN B: LEMBAR JAWABAN MAHASISWA ===",
  });

  for (const page of input.studentSubmissionPages) {
    userParts.push({
      type: "text",
      text: `[Jawaban Mahasiswa — Halaman ${page.pageNumber}/${input.studentSubmissionPages.length}]`,
    });
    userParts.push({
      type: "image_url",
      image_url: {
        url: page.dataUrl,
        detail: "high",
      },
    });
  }

  return [
    { role: "system", content: GRADING_SYSTEM_PROMPT },
    { role: "user", content: userParts },
  ];
}
