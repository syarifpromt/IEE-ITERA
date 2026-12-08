"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  Lock,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnimatedScore, ShimmerBar } from "@/components/ui/motion-primitives";
import {
  createAssignmentAction,
  createLecturerStorageUploadTokenAction,
} from "@/app/dosen/actions";
import { calculateTotalMaxScore } from "@/lib/ai/schema";
import {
  slugifyPdfFileName,
  validatePdfFile,
  type PdfValidationResult,
} from "@/lib/pdf/validate-pdf-client";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type { AIProviderType, ClassRow } from "@/types/database";
import { cn } from "@/lib/utils";

interface WeightRowDraft {
  uid: string;
  number: string;
  topic: string;
  max_points: string;
}

export interface CreateAssignmentFormD4Props {
  cls: ClassRow;
  studentCount?: number;
}

function getDefaultDueDateValue(): string {
  const target = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  target.setHours(23, 59, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(
    target.getDate()
  )}T${pad(target.getHours())}:${pad(target.getMinutes())}`;
}

export function CreateAssignmentFormD4({
  cls,
  studentCount = 0,
}: CreateAssignmentFormD4Props) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [dueDate, setDueDate] = React.useState(getDefaultDueDateValue);
  const [allowLateSubmission, setAllowLateSubmission] = React.useState(true);
  const [preferredProvider, setPreferredProvider] =
    React.useState<AIProviderType>("gemini");
  const [aiGradingPrompt, setAiGradingPrompt] = React.useState("");

  const [weights, setWeights] = React.useState<WeightRowDraft[]>([
    {
      uid: "w-1",
      number: "1",
      topic: "Formulasi Model & Variabel Keputusan",
      max_points: "30",
    },
    {
      uid: "w-2",
      number: "2a",
      topic: "Langkah Penyelesaian & Perhitungan",
      max_points: "40",
    },
    {
      uid: "w-3",
      number: "2b",
      topic: "Interpretasi & Analisis Hasil",
      max_points: "30",
    },
  ]);

  const [questionFile, setQuestionFile] = React.useState<File | null>(null);
  const [questionCheck, setQuestionCheck] =
    React.useState<PdfValidationResult | null>(null);
  const [isDraggingQuestion, setIsDraggingQuestion] = React.useState(false);

  const [answerKeyFile, setAnswerKeyFile] = React.useState<File | null>(null);
  const [answerKeyCheck, setAnswerKeyCheck] =
    React.useState<PdfValidationResult | null>(null);
  const [isDraggingAnswerKey, setIsDraggingAnswerKey] = React.useState(false);

  const [submitPhase, setSubmitPhase] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const liveTotalMaxScore = React.useMemo(
    () =>
      calculateTotalMaxScore(
        weights.map((w) => ({ max_points: Number(w.max_points || 0) }))
      ),
    [weights]
  );

  const addWeightRow = () => {
    setWeights((prev) => [
      ...prev,
      {
        uid: `w-${Date.now()}-${prev.length + 1}`,
        number: String(prev.length + 1),
        topic: "",
        max_points: "10",
      },
    ]);
  };

  const updateWeightRow = (
    uid: string,
    field: keyof Omit<WeightRowDraft, "uid">,
    value: string
  ) => {
    setWeights((prev) =>
      prev.map((row) => (row.uid === uid ? { ...row, [field]: value } : row))
    );
  };

  const removeWeightRow = (uid: string) => {
    setWeights((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.uid !== uid)
    );
  };

  const processQuestionFile = async (file: File | null) => {
    setQuestionFile(null);
    setQuestionCheck(null);
    if (!file) return;

    const check = await validatePdfFile(file, {
      maxSizeMb: 10,
      maxPages: 15,
    });
    setQuestionCheck(check);
    if (check.valid) setQuestionFile(file);
  };

  const handleSelectQuestionPdf = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    await processQuestionFile(event.target.files?.[0] ?? null);
  };

  const processAnswerKeyFile = async (file: File | null) => {
    setAnswerKeyFile(null);
    setAnswerKeyCheck(null);
    if (!file) return;

    const check = await validatePdfFile(file, {
      maxSizeMb: 10,
      maxPages: 15,
    });
    setAnswerKeyCheck(check);
    if (check.valid) setAnswerKeyFile(file);
  };

  const handleSelectAnswerKeyPdf = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    await processAnswerKeyFile(event.target.files?.[0] ?? null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!questionFile || !questionCheck?.valid) {
      setErrorMessage(
        "Unggah File Soal yang valid (maks. 10 MB, maks. 15 halaman, tidak terenkripsi)."
      );
      return;
    }

    if (!answerKeyFile || !answerKeyCheck?.valid) {
      setErrorMessage(
        "Unggah File Kunci Jawaban yang valid (maks. 10 MB, maks. 15 halaman, tidak terenkripsi)."
      );
      return;
    }

    if (liveTotalMaxScore <= 0) {
      setErrorMessage("Total skor maksimal dari bobot soal harus lebih dari 0.");
      return;
    }

    const assignmentId = crypto.randomUUID();
    const questionPath = `${cls.id}/soal/${assignmentId}_${slugifyPdfFileName(
      questionFile.name,
      "soal"
    )}`;
    const answerKeyPath = `${cls.id}/${assignmentId}_key.pdf`;

    const supabase = createBrowserSupabaseClient();
    let uploadedQuestion = false;
    let uploadedKey = false;

    try {
      setSubmitPhase("Mengunggah File Soal...");
      const qTokenRes = await createLecturerStorageUploadTokenAction({
        bucket: "class-materials",
        class_id: cls.id,
        storage_path: questionPath,
      });
      const { error: qErr } =
        qTokenRes.ok && qTokenRes.data?.token
          ? await supabase.storage
              .from("class-materials")
              .uploadToSignedUrl(
                questionPath,
                qTokenRes.data.token,
                questionFile,
                {
                  contentType: "application/pdf",
                  upsert: false,
                }
              )
          : await supabase.storage
              .from("class-materials")
              .upload(questionPath, questionFile, {
                contentType: "application/pdf",
                upsert: false,
              });

      if (qErr) {
        throw new Error(`Gagal mengunggah File Soal: ${qErr.message}`);
      }
      uploadedQuestion = true;

      setSubmitPhase("Mengunggah File Kunci Jawaban ke ruang privat...");
      const kTokenRes = await createLecturerStorageUploadTokenAction({
        bucket: "answer-keys",
        class_id: cls.id,
        storage_path: answerKeyPath,
      });
      const { error: kErr } =
        kTokenRes.ok && kTokenRes.data?.token
          ? await supabase.storage
              .from("answer-keys")
              .uploadToSignedUrl(
                answerKeyPath,
                kTokenRes.data.token,
                answerKeyFile,
                {
                  contentType: "application/pdf",
                  upsert: false,
                }
              )
          : await supabase.storage
              .from("answer-keys")
              .upload(answerKeyPath, answerKeyFile, {
                contentType: "application/pdf",
                upsert: false,
              });

      if (kErr) {
        throw new Error(`Gagal mengunggah File Kunci Jawaban: ${kErr.message}`);
      }
      uploadedKey = true;

      setSubmitPhase("Menerbitkan tugas & rubrik bobot soal...");
      const result = await createAssignmentAction({
        id: assignmentId,
        class_id: cls.id,
        title,
        instructions,
        question_pdf_path: questionPath,
        answer_key_pdf_path: answerKeyPath,
        question_weights: weights.map((w) => ({
          number: w.number.trim(),
          topic: w.topic.trim() || undefined,
          max_points: Number(w.max_points),
        })),
        ai_grading_prompt: aiGradingPrompt,
        preferred_ai_provider: preferredProvider,
        due_date: new Date(dueDate).toISOString(),
        allow_late_submission: allowLateSubmission,
      });

      if (!result.ok) {
        if (uploadedQuestion) {
          await supabase.storage.from("class-materials").remove([questionPath]);
        }
        if (uploadedKey) {
          await supabase.storage.from("answer-keys").remove([answerKeyPath]);
        }
        setErrorMessage(result.message);
        return;
      }

      router.push(`/dosen/kelas/${cls.id}`);
      router.refresh();
    } catch (err) {
      if (uploadedQuestion) {
        await supabase.storage.from("class-materials").remove([questionPath]);
      }
      if (uploadedKey) {
        await supabase.storage.from("answer-keys").remove([answerKeyPath]);
      }
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kendala saat menerbitkan tugas."
      );
    } finally {
      setSubmitPhase(null);
    }
  };

  const canPublish =
    !submitPhase && Boolean(questionCheck?.valid) && Boolean(answerKeyCheck?.valid);

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Stitch D4: Top Executive Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE4EE] pb-5 dark:border-[#1E293B]">
        <div className="flex flex-col gap-1.5">
          <Link
            href={`/dosen/kelas/${cls.id}`}
            className="inline-flex items-center gap-1.5 self-start text-[13px] font-medium text-[#334155] transition-colors duration-state-change hover:text-[#0B5AA2] dark:text-[#CBD5E1] dark:hover:text-[#38BDF8]"
          >
            <ArrowLeft
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              Kembali ke {cls.course_code} — {cls.course_name} ({cls.class_parallel})
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
              Buat Tugas Baru &amp; Bobot Poin Soal
            </h1>
            <span className="rounded-lg bg-[#EAF4FB] px-2.5 py-1 font-mono text-xs font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
              {cls.course_code} • Kelas {cls.class_parallel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button asChild variant="outline" className="min-h-10">
            <Link href={`/dosen/kelas/${cls.id}`}>Batal</Link>
          </Button>
          <Button
            type="submit"
            disabled={!canPublish}
            className="min-h-10 gap-2 shadow-sm"
          >
            {submitPhase ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                <span>{submitPhase}</span>
              </>
            ) : (
              <>
                <Send aria-hidden="true" />
                <span>Terbitkan Tugas</span>
              </>
            )}
          </Button>
        </div>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="animate-iee-shake flex items-start gap-2 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs leading-5 text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Stitch D4: 2-Column Structured Form (7 cols / 5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT COLUMN (7 cols): Card 01 & Card 02 */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Card 01: Detail Tugas & Aturan Tenggat */}
          <section className="flex flex-col gap-5 rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-3 border-b border-[#DCE4EE] pb-3.5 dark:border-[#1E293B]">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FB] font-mono text-xs font-bold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                  01
                </span>
                <h2 className="text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Detail Tugas &amp; Aturan Tenggat
                </h2>
              </div>
              <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
                Wajib diisi
              </span>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="asg-title">Judul Tugas</Label>
                <Input
                  id="asg-title"
                  required
                  minLength={3}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Tugas 2: Metode Simpleks & Analisis Sensitivitas"
                  className="min-h-11"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="asg-instructions">Instruksi Pengerjaan</Label>
                <textarea
                  id="asg-instructions"
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Kerjakan seluruh langkah penyelesaian pada kertas folio atau ketikan rapi, lalu pindai menjadi 1 file dokumen (maks. 10 MB, 15 halaman)."
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#111827] placeholder:text-[#606F86]/75 hover:border-[#94A3B8] focus-visible:border-[#3288C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:hover:border-[#475569] dark:focus-visible:border-[#38BDF8]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="asg-due">Tanggal &amp; Jam Tenggat</Label>
                  <Input
                    id="asg-due"
                    type="datetime-local"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-11 font-mono tabular-nums"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#111827] dark:text-[#CBD5E1]">
                    Batas File Tugas
                  </span>
                  <div className="flex min-h-11 items-center gap-2 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3.5 py-2 font-mono text-xs tabular-nums text-[#334155] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                    <FileText
                      className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="truncate">Maks. 10 MB • 15 Halaman</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#111827] dark:text-[#CBD5E1]">
                  Kebijakan Pengumpulan Lewat Tenggat
                </span>
                <div
                  role="radiogroup"
                  aria-label="Kebijakan pengumpulan lewat tenggat"
                  className="grid grid-cols-1 gap-3 sm:grid-cols-2"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={allowLateSubmission}
                    onClick={() => setAllowLateSubmission(true)}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-left transition-colors",
                      allowLateSubmission
                        ? "border-[#3288C8] bg-[#EAF4FB]/50 dark:border-[#38BDF8] dark:bg-[#0F2942]"
                        : "border-[#DCE4EE] bg-white hover:border-[#CBD5E1] dark:border-[#334155] dark:bg-[#162032] dark:hover:border-[#475569]"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                        allowLateSubmission
                          ? "border-[#0B5AA2] bg-[#0B5AA2] dark:border-[#38BDF8] dark:bg-[#38BDF8]"
                          : "border-[#CBD5E1] bg-white dark:border-[#475569] dark:bg-[#0F172A]"
                      )}
                    >
                      {allowLateSubmission && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#0B1120]" />
                      )}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        Terima + Label Terlambat
                      </span>
                      <span className="text-xs text-[#334155] dark:text-[#94A3B8]">
                        Unggahan tetap masuk dengan penanda kuning.
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={!allowLateSubmission}
                    onClick={() => setAllowLateSubmission(false)}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3.5 text-left transition-colors",
                      !allowLateSubmission
                        ? "border-[#3288C8] bg-[#EAF4FB]/50 dark:border-[#38BDF8] dark:bg-[#0F2942]"
                        : "border-[#DCE4EE] bg-white hover:border-[#CBD5E1] dark:border-[#334155] dark:bg-[#162032] dark:hover:border-[#475569]"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                        !allowLateSubmission
                          ? "border-[#0B5AA2] bg-[#0B5AA2] dark:border-[#38BDF8] dark:bg-[#38BDF8]"
                          : "border-[#CBD5E1] bg-white dark:border-[#475569] dark:bg-[#0F172A]"
                      )}
                    >
                      {!allowLateSubmission && (
                        <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#0B1120]" />
                      )}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        Kunci Upload Otomatis
                      </span>
                      <span className="text-xs text-[#334155] dark:text-[#94A3B8]">
                        Tolak unggahan saat tenggat berakhir.
                      </span>
                    </div>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Card 02: Dynamic Question Weight Builder */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE4EE] pb-3.5 dark:border-[#1E293B]">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FB] font-mono text-xs font-bold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                  02
                </span>
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Bobot Poin per Nomor Soal (Acuan AI)
                  </h2>
                  <p className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                    Digunakan 9Router AI untuk membagi skor dan alasan per nomor
                    soal.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addWeightRow}
              >
                <Plus aria-hidden="true" />
                <span>Tambah Soal</span>
              </Button>
            </div>

            <div className="overflow-hidden rounded-lg border border-[#DCE4EE] divide-y divide-[#DCE4EE] dark:border-[#1E293B] dark:divide-[#1E293B]">
              <div className="hidden sm:grid sm:grid-cols-12 sm:gap-3 items-center bg-[#EEF2F7]/60 px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#606F86] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                <div className="col-span-2">No. Soal</div>
                <div className="col-span-6">Topik / Indikator Penilaian</div>
                <div className="col-span-3 text-right">Poin Maks</div>
                <div className="col-span-1" />
              </div>

              {weights.map((row) => (
                <div
                  key={row.uid}
                  className="animate-iee-fade-up grid grid-cols-12 items-center gap-2.5 bg-white px-3.5 py-2.5 transition-colors hover:bg-[#F8FAFC]/70 dark:bg-[#111827] dark:hover:bg-[#162032]/75"
                >
                  <div className="col-span-4 sm:col-span-2">
                    <Input
                      id={`num-${row.uid}`}
                      aria-label="Nomor soal"
                      required
                      value={row.number}
                      onChange={(e) =>
                        updateWeightRow(row.uid, "number", e.target.value)
                      }
                      placeholder="1"
                      className="min-h-9 bg-[#F4F7FA] px-2.5 font-mono focus-visible:bg-white dark:bg-[#0F172A] dark:focus-visible:bg-[#162032]"
                    />
                  </div>

                  <div className="col-span-8 sm:col-span-6">
                    <Input
                      id={`topic-${row.uid}`}
                      aria-label="Topik atau indikator penilaian"
                      value={row.topic}
                      onChange={(e) =>
                        updateWeightRow(row.uid, "topic", e.target.value)
                      }
                      placeholder="Contoh: Tabel Iterasi Simpleks"
                      className="min-h-9 bg-[#F4F7FA] focus-visible:bg-white dark:bg-[#0F172A] dark:focus-visible:bg-[#162032]"
                    />
                  </div>

                  <div className="col-span-9 sm:col-span-3">
                    <Input
                      id={`pts-${row.uid}`}
                      aria-label="Poin maksimal"
                      type="number"
                      min={1}
                      max={1000}
                      step="0.5"
                      required
                      value={row.max_points}
                      onChange={(e) =>
                        updateWeightRow(row.uid, "max_points", e.target.value)
                      }
                      className="min-h-9 bg-[#F4F7FA] px-2.5 text-right font-mono tabular-nums focus-visible:bg-white dark:bg-[#0F172A] dark:focus-visible:bg-[#162032]"
                    />
                  </div>

                  <div className="col-span-3 sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={weights.length <= 1}
                      onClick={() => removeWeightRow(row.uid)}
                      aria-label={`Hapus soal ${row.number}`}
                      className="text-[#606F86] hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border border-[#3288C8]/30 bg-[#EAF4FB]/40 px-4 py-3 dark:border-[#38BDF8]/35 dark:bg-[#0F2942]/75">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-[18px] w-[18px] text-[#065F46] dark:text-[#34D399]"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <span className="text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Total Skor Maksimal
                </span>
              </div>
              <span className="font-mono text-[22px] font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                <AnimatedScore value={liveTotalMaxScore} durationMs={260} />{" "}
                Poin
              </span>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols): Card 03, Card 04, Card 05 */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Card 03: Berkas File Soal & Kunci */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex items-center gap-3 border-b border-[#DCE4EE] pb-3.5 dark:border-[#1E293B]">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FB] font-mono text-xs font-bold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                03
              </span>
              <h2 className="text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Berkas File Soal &amp; Kunci
              </h2>
            </div>

            {/* File Soal */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pdf-soal">
                  File Soal (Tampil ke Mahasiswa)
                </Label>
                {questionCheck?.valid && (
                  <span className="animate-iee-scale-in rounded-[6px] bg-[#ECFDF5] px-2 py-0.5 text-xs font-semibold text-[#065F46] dark:bg-[#0A2920] dark:text-[#34D399]">
                    Terunggah
                  </span>
                )}
              </div>
              <label
                htmlFor="pdf-soal"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingQuestion(true);
                }}
                onDragLeave={() => setIsDraggingQuestion(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingQuestion(false);
                  void processQuestionFile(e.dataTransfer.files?.[0] ?? null);
                }}
                className={cn(
                  "group flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3.5 transition-all duration-150",
                  isDraggingQuestion
                    ? "scale-[1.01] border-[#0B5AA2] bg-[#EAF4FB] shadow-[0_0_0_3px_rgba(50,136,200,0.16)] dark:border-[#38BDF8] dark:bg-[#0F2942]"
                    : questionCheck?.valid
                      ? "border-[#3288C8] bg-[#F4F7FA] dark:border-[#38BDF8] dark:bg-[#0F2942]/65"
                      : questionCheck && !questionCheck.valid
                        ? "animate-iee-shake border-[#C81E1E] bg-[#FEF2F2] dark:border-[#F87171] dark:bg-[#2C1215]"
                        : "border-[#CBD5E1] bg-[#F4F7FA] hover:border-[#3288C8] hover:bg-[#EAF4FB]/50 dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#38BDF8] dark:hover:bg-[#0F2942]/60"
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FB] text-[#0B5AA2] transition-transform duration-150 dark:bg-[#0F2942] dark:text-[#38BDF8]",
                      isDraggingQuestion
                        ? "-translate-y-0.5 scale-105"
                        : "group-hover:-translate-y-0.5"
                    )}
                  >
                    {questionFile ? (
                      <FileText
                        className="animate-iee-check-pop h-5 w-5"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <FileUp className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      {questionFile ? questionFile.name : "Pilih File Soal Tugas"}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                      {questionCheck?.valid
                        ? `${questionCheck.formattedSize} • ${questionCheck.pageCount} Halaman`
                        : "Maks. 10 MB • 15 Halaman"}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg border border-[#DCE4EE] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B5AA2] hover:bg-[#EEF2F7] dark:border-[#334155] dark:bg-[#162032] dark:text-[#38BDF8] dark:hover:bg-[#1E293B]">
                  {questionFile ? "Ganti" : "Pilih"}
                </span>
                <input
                  id="pdf-soal"
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  onChange={handleSelectQuestionPdf}
                  className="sr-only"
                />
              </label>
              {questionCheck && !questionCheck.valid && (
                <p className="text-xs text-[#C81E1E] dark:text-[#FCA5A5]">
                  {questionCheck.message}
                </p>
              )}
            </div>

            {/* File Kunci Jawaban Privat */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pdf-kunci">File Kunci Jawaban</Label>
                <span className="rounded-[6px] bg-[#FDF8E8] px-2 py-0.5 text-xs font-semibold text-[#7A5D13] dark:bg-[#2A2210] dark:text-[#FBBF24]">
                  Privat • Dosen &amp; AI
                </span>
              </div>
              <label
                htmlFor="pdf-kunci"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingAnswerKey(true);
                }}
                onDragLeave={() => setIsDraggingAnswerKey(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingAnswerKey(false);
                  void processAnswerKeyFile(e.dataTransfer.files?.[0] ?? null);
                }}
                className={cn(
                  "group flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3.5 transition-all duration-150",
                  isDraggingAnswerKey
                    ? "scale-[1.01] border-[#C9A236] bg-[#FDF8E8] shadow-[0_0_0_3px_rgba(201,162,54,0.18)] dark:border-[#FBBF24] dark:bg-[#2A2210]"
                    : answerKeyCheck?.valid
                      ? "border-[#C9A236] bg-[#FDF8E8]/45 dark:border-[#FBBF24]/60 dark:bg-[#2A2210]/70"
                      : answerKeyCheck && !answerKeyCheck.valid
                        ? "animate-iee-shake border-[#C81E1E] bg-[#FEF2F2] dark:border-[#F87171] dark:bg-[#2C1215]"
                        : "border-[#C9A236]/70 bg-[#FDF8E8]/35 hover:bg-[#FDF8E8]/70 dark:border-[#FBBF24]/45 dark:bg-[#2A2210]/45 dark:hover:bg-[#2A2210]/75"
                )}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FDF8E8] text-[#7A5D13] transition-transform duration-150 dark:bg-[#2A2210] dark:text-[#FBBF24]",
                      isDraggingAnswerKey
                        ? "-translate-y-0.5 scale-105"
                        : "group-hover:-translate-y-0.5"
                    )}
                  >
                    <Lock
                      className={cn(
                        "h-5 w-5",
                        answerKeyCheck?.valid && "animate-iee-check-pop"
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      {answerKeyFile
                        ? answerKeyFile.name
                        : "Pilih File Kunci Jawaban"}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#7A5D13] dark:text-[#FBBF24]">
                      {answerKeyCheck?.valid
                        ? `${answerKeyCheck.formattedSize} • ${answerKeyCheck.pageCount} Halaman`
                        : "Ruang privat (Maks. 10 MB / 15 Hal)"}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg border border-[#C9A236]/40 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#7A5D13] hover:bg-[#FDF8E8] dark:border-[#FBBF24]/40 dark:bg-[#162032] dark:text-[#FBBF24] dark:hover:bg-[#2A2210]">
                  {answerKeyFile ? "Ganti" : "Pilih"}
                </span>
                <input
                  id="pdf-kunci"
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  onChange={handleSelectAnswerKeyPdf}
                  className="sr-only"
                />
              </label>
              {answerKeyCheck && !answerKeyCheck.valid && (
                <p className="text-xs text-[#C81E1E] dark:text-[#FCA5A5]">
                  {answerKeyCheck.message}
                </p>
              )}
            </div>
          </section>

          {/* Card 04: Evaluasi AI (9Router) */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex items-center justify-between gap-2 border-b border-[#DCE4EE] pb-3.5 dark:border-[#1E293B]">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FB] font-mono text-xs font-bold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                  04
                </span>
                <h2 className="text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Evaluasi AI (9Router)
                </h2>
              </div>
              <span className="rounded-[6px] bg-[#EAF4FB] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                Auto-Fallback
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                role="radio"
                aria-checked={preferredProvider === "gemini"}
                onClick={() => setPreferredProvider("gemini")}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-lg border p-3.5 text-left transition-colors",
                  preferredProvider === "gemini"
                    ? "border-[#3288C8] bg-[#EAF4FB]/50 dark:border-[#38BDF8] dark:bg-[#0F2942]"
                    : "border-[#DCE4EE] bg-white hover:border-[#CBD5E1] dark:border-[#334155] dark:bg-[#162032] dark:hover:border-[#475569]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-[#111827] dark:text-[#F1F5F9]">
                    Gemini Vision
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      preferredProvider === "gemini"
                        ? "border-[#0B5AA2] bg-[#0B5AA2] dark:border-[#38BDF8] dark:bg-[#38BDF8]"
                        : "border-[#CBD5E1] bg-white dark:border-[#475569] dark:bg-[#0F172A]"
                    )}
                  >
                    {preferredProvider === "gemini" && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#0B1120]" />
                    )}
                  </span>
                </div>
                <span className="text-xs text-[#334155] dark:text-[#94A3B8]">
                  Akurat membaca tabel tulisan tangan.
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={preferredProvider === "openai"}
                onClick={() => setPreferredProvider("openai")}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-lg border p-3.5 text-left transition-colors",
                  preferredProvider === "openai"
                    ? "border-[#3288C8] bg-[#EAF4FB]/50 dark:border-[#38BDF8] dark:bg-[#0F2942]"
                    : "border-[#DCE4EE] bg-white hover:border-[#CBD5E1] dark:border-[#334155] dark:bg-[#162032] dark:hover:border-[#475569]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold text-[#111827] dark:text-[#F1F5F9]">
                    GPT Vision
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                      preferredProvider === "openai"
                        ? "border-[#0B5AA2] bg-[#0B5AA2] dark:border-[#38BDF8] dark:bg-[#38BDF8]"
                        : "border-[#CBD5E1] bg-white dark:border-[#475569] dark:bg-[#0F172A]"
                    )}
                  >
                    {preferredProvider === "openai" && (
                      <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#0B1120]" />
                    )}
                  </span>
                </div>
                <span className="text-xs text-[#334155] dark:text-[#94A3B8]">
                  Penalaran matematis mendalam.
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ai-prompt">
                Instruksi Khusus Koreksi AI (Opsional)
              </Label>
              <textarea
                id="ai-prompt"
                rows={2}
                value={aiGradingPrompt}
                onChange={(e) => setAiGradingPrompt(e.target.value)}
                placeholder="Contoh: Berikan poin parsial 50% jika formulasi variabel keputusan benar."
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm leading-relaxed text-[#111827] placeholder:text-[#606F86]/75 hover:border-[#94A3B8] focus-visible:border-[#3288C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:hover:border-[#475569] dark:focus-visible:border-[#38BDF8]"
              />
            </div>
          </section>

          {/* Stitch D4 Card 05: Ringkasan Publikasi & Aksi */}
          <section className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-[#DCE4EE] bg-[#EEF2F7]/60 px-6 py-3.5 dark:border-[#1E293B] dark:bg-[#0F172A]">
              <span className="text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Ringkasan Publikasi
              </span>
              <span className="font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
                Kelas {cls.class_parallel}
              </span>
            </div>
            <div className="flex flex-col gap-4 p-6">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                    Target Mahasiswa
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                    {studentCount} Peserta
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                    Komponen Rubrik
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                    {weights.length} Soal •{" "}
                    <AnimatedScore value={liveTotalMaxScore} durationMs={260} />{" "}
                    Poin
                  </span>
                </div>
              </div>

              {submitPhase && <ShimmerBar />}

              <div className="flex items-center justify-end gap-3 border-t border-[#DCE4EE] pt-3 dark:border-[#1E293B]">
                <Button asChild variant="outline" className="min-h-11 px-5">
                  <Link href={`/dosen/kelas/${cls.id}`}>Batal</Link>
                </Button>
                <Button
                  type="submit"
                  disabled={!canPublish}
                  className="min-h-11 flex-1 gap-2"
                >
                  {submitPhase ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      <span>{submitPhase}</span>
                    </>
                  ) : (
                    <>
                      <Send aria-hidden="true" />
                      <span>Terbitkan Tugas</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
