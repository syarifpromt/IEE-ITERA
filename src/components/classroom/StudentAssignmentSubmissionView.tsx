"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudUpload,
  Download,
  Eye,
  FileCheck2,
  FileText,
  FileUp,
  Loader2,
  Lock,
} from "lucide-react";
import { ResponsivePdfViewer } from "@/components/pdf/ResponsivePdfViewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AnimatedProgressBar,
  AnimatedScore,
  ShimmerBar,
} from "@/components/ui/motion-primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { normalizeQuestionKey } from "@/lib/ai/schema";
import {
  formatFileSize,
  slugifyPdfFileName,
  validatePdfFile,
  type PdfValidationResult,
} from "@/lib/pdf/validate-pdf-client";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  ClassRow,
  StudentFeedbackItem,
  StudentSafeAssignmentRow,
  StudentSafeSubmissionRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface StudentAssignmentSubmissionViewProps {
  cls: ClassRow;
  lecturerName: string;
  studentId: string;
  studentNim: string;
  assignment: StudentSafeAssignmentRow;
  initialSubmission: StudentSafeSubmissionRow | null;
  questionSignedUrl: string | null;
  initialSubmissionSignedUrl: string | null;
  serverNowMs: number;
}

function formatWibDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}

function extractFileNameFromPath(storagePath: string): string {
  const parts = storagePath.split("/");
  return parts[parts.length - 1] || "jawaban.pdf";
}

function normalizeStudentFeedback(
  raw: StudentSafeSubmissionRow["student_feedback"]
): StudentFeedbackItem[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "object" && Array.isArray(raw.questions)) {
    return raw.questions;
  }
  return [];
}

export function StudentAssignmentSubmissionView({
  cls,
  lecturerName,
  studentId,
  studentNim,
  assignment,
  initialSubmission,
  questionSignedUrl,
  initialSubmissionSignedUrl,
  serverNowMs,
}: StudentAssignmentSubmissionViewProps) {
  const router = useRouter();
  const [submission, setSubmission] =
    React.useState<StudentSafeSubmissionRow | null>(initialSubmission);
  const [submissionSignedUrl, setSubmissionSignedUrl] = React.useState<
    string | null
  >(initialSubmissionSignedUrl);

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [pdfCheck, setPdfCheck] = React.useState<PdfValidationResult | null>(
    null
  );
  const [isValidating, setIsValidating] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitStepLabel, setSubmitStepLabel] = React.useState<string>("");
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [pdfModal, setPdfModal] = React.useState<{
    title: string;
    subtitle: string;
    url: string;
  } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);

  const isPastDue = serverNowMs > new Date(assignment.due_date).getTime();
  const isValidated = submission?.status === "validated";
  const isDeadlineLocked = isPastDue && !assignment.allow_late_submission;
  const canUploadOrResubmit = !isValidated && !isDeadlineLocked;

  const feedbackItems = React.useMemo(
    () =>
      isValidated
        ? normalizeStudentFeedback(submission?.student_feedback ?? null)
        : [],
    [isValidated, submission]
  );

  const topicByQuestionKey = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const qw of assignment.question_weights) {
      if (qw.topic?.trim()) {
        map.set(normalizeQuestionKey(qw.number), qw.topic.trim());
      }
    }
    return map;
  }, [assignment.question_weights]);

  const processSelectedFile = async (file: File | null) => {
    setSelectedFile(null);
    setPdfCheck(null);
    setBanner(null);

    if (!file) return;

    setIsValidating(true);
    try {
      const check = await validatePdfFile(file, {
        maxSizeMb: assignment.max_pdf_size_mb,
        maxPages: assignment.max_pdf_pages,
      });
      setPdfCheck(check);
      if (check.valid) {
        setSelectedFile(file);
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleSelectFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    await processSelectedFile(event.target.files?.[0] ?? null);
  };

  const handleUploadAndSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canUploadOrResubmit || !selectedFile || !pdfCheck?.valid) return;

    setIsSubmitting(true);
    setBanner(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const cleanName = slugifyPdfFileName(
        selectedFile.name,
        `${studentNim}_jawaban`
      );
      const storagePath = `${assignment.id}/${studentId}/${Date.now()}-${cleanName}`;

      setSubmitStepLabel("Mengunggah file jawaban...");
      const { error: uploadErr } = await supabase.storage
        .from("student-submissions")
        .upload(storagePath, selectedFile, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadErr) {
        throw new Error(
          `Gagal mengunggah file jawaban: ${uploadErr.message}`
        );
      }

      setSubmitStepLabel("Mencatat pengumpulan & menyiapkan evaluasi...");
      const response = await fetch("/api/submissions/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId: assignment.id,
          submissionPdfPath: storagePath,
          pdfPageCount: pdfCheck.pageCount,
          fileSizeBytes: pdfCheck.fileSizeBytes,
        }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        submission?: StudentSafeSubmissionRow;
        signedSubmissionUrl?: string | null;
      };

      if (!response.ok || !payload.ok || !payload.submission) {
        throw new Error(
          payload.error || "Gagal mencatat pengumpulan jawaban tugas."
        );
      }

      setSubmission(payload.submission);
      setSubmissionSignedUrl(payload.signedSubmissionUrl ?? null);
      setSelectedFile(null);
      setPdfCheck(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setBanner({
        type: "success",
        text:
          payload.message ||
          "File jawaban berhasil dikumpulkan dan sedang menunggu validasi dosen.",
      });
      router.refresh();
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi kendala saat mengumpulkan file jawaban.",
      });
    } finally {
      setIsSubmitting(false);
      setSubmitStepLabel("");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Desktop Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="hidden lg:flex items-center gap-1.5 text-xs text-[#606F86] dark:text-[#94A3B8]"
      >
        <Link
          href="/mahasiswa"
          className="hover:text-[#0B5AA2] dark:hover:text-[#38BDF8]"
        >
          Kelas Saya
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-[#CBD5E1] dark:text-[#475569]"
          aria-hidden="true"
        />
        <Link
          href={`/mahasiswa/kelas/${cls.id}`}
          className="hover:text-[#0B5AA2] dark:hover:text-[#38BDF8]"
        >
          {cls.course_code} — {cls.course_name} ({cls.class_parallel})
        </Link>
        <ChevronRight
          className="h-3.5 w-3.5 text-[#CBD5E1] dark:text-[#475569]"
          aria-hidden="true"
        />
        <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
          {assignment.title}
        </span>
      </nav>

      {/* Banner Feedback */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-5",
            banner.type === "error"
              ? "border-[#C81E1E]/30 bg-[#FEF2F2] text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
              : "border-[#059669]/30 bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
          )}
        >
          {banner.type === "error" ? (
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Main Responsive 2-Column Grid (Stitch D6 Desktop 7/5 + M2 Mobile Stacked) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* LEFT COLUMN (7 cols): Brief, File Soal & Validated Grade Report */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Stitch D6 Assignment Brief Panel */}
          <section className="flex flex-col gap-4 rounded-xl border border-[#DCE4EE] bg-white p-5 sm:p-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
              <span className="font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                {cls.course_code} • Kelas {cls.class_parallel}
              </span>
              {isDeadlineLocked ? (
                <Badge variant="error">Tenggat Terkunci</Badge>
              ) : (
                <span className="font-sans text-xs font-medium text-[#7A5D13] dark:text-[#FBBF24]">
                  Tenggat: {formatWibDateTime(assignment.due_date)}
                </span>
              )}
            </div>

            <h1 className="text-xl sm:text-[26px] font-bold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
              {assignment.title}
            </h1>

            {assignment.instructions && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                {assignment.instructions}
              </p>
            )}

            {/* Question Weight Monospace Chips */}
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
              <span className="text-[#606F86] dark:text-[#94A3B8]">Bobot:</span>
              {assignment.question_weights.map((qw) => (
                <span
                  key={qw.number}
                  className="rounded-[6px] border border-[#DCE4EE] bg-[#F4F7FA] px-2 py-0.5 tabular-nums text-[#111827] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]"
                >
                  Soal {qw.number}: {qw.max_points} Poin
                </span>
              ))}
              <span className="rounded-[6px] border border-[#3288C8]/30 bg-[#EAF4FB] px-2 py-0.5 font-semibold tabular-nums text-[#0B5AA2] dark:border-[#38BDF8]/35 dark:bg-[#0F2942] dark:text-[#38BDF8]">
                Total: {assignment.max_score} Poin
              </span>
            </div>

            {/* Stitch D6 Attached File Soal Box */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] p-3.5 dark:border-[#1E293B] dark:bg-[#0F172A]">
              <div className="flex min-w-0 items-center gap-3">
                <FileText
                  className="h-[22px] w-[22px] shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    {extractFileNameFromPath(assignment.question_pdf_path)}
                  </span>
                  <span className="font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
                    File Soal Tugas • {cls.course_code}
                  </span>
                </div>
              </div>

              <div className="flex w-full items-center gap-2 sm:w-auto shrink-0">
                <button
                  type="button"
                  disabled={!questionSignedUrl}
                  onClick={() => {
                    if (!questionSignedUrl) return;
                    setPdfModal({
                      title: `Soal — ${assignment.title}`,
                      subtitle: `${cls.course_code} • Kelas ${cls.class_parallel}`,
                      url: questionSignedUrl,
                    });
                  }}
                  className="inline-flex min-h-9 flex-1 sm:flex-none cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white px-3 text-xs font-semibold text-[#111827] transition-colors hover:bg-[#EEF2F7] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
                >
                  <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Pratinjau</span>
                </button>

                {questionSignedUrl && (
                  <a
                    href={questionSignedUrl}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Unduh File Soal Tugas"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B5AA2] text-white transition-colors hover:bg-[#084782] dark:bg-[#1D6FBF] dark:hover:bg-[#2581D8]"
                  >
                    <Download
                      className="h-[18px] w-[18px]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </a>
                )}
              </div>
            </div>
          </section>

          {/* Stitch D6/M2: Rapor Evaluasi Tervalidasi Dosen */}
          {isValidated && submission ? (
            <section className="animate-iee-fade-up overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
              {/* Emerald Verified Score Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#059669]/25 bg-[#ECFDF5]/70 px-5 py-4 sm:px-6 dark:border-[#34D399]/30 dark:bg-[#0A2920]/85">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="animate-iee-check-pop h-[22px] w-[22px] shrink-0 text-[#065F46] dark:text-[#34D399]"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <div className="flex flex-col">
                    <span className="text-[16px] font-bold text-[#065F46] dark:text-[#6EE7B7]">
                      Telah Divalidasi Dosen
                    </span>
                    <span className="text-xs text-[#065F46]/85 dark:text-[#A7F3D0]/85">
                      {submission.validated_by_name
                        ? `Divalidasi oleh ${submission.validated_by_name}`
                        : lecturerName}
                      {submission.validated_at
                        ? ` • ${formatWibDateTime(submission.validated_at)}`
                        : ""}
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                    Nilai Akhir
                  </span>
                  <span className="font-mono text-[24px] font-bold tabular-nums text-[#065F46] dark:text-[#34D399]">
                    <AnimatedScore
                      value={submission.final_score ?? 0}
                      animateOnMount
                      durationMs={420}
                    />{" "}
                    / {assignment.max_score}
                  </span>
                </div>
              </div>

              {submission.lecturer_note && (
                <div className="border-b border-[#DCE4EE] bg-[#F4F7FA] px-5 py-3.5 sm:px-6 dark:border-[#1E293B] dark:bg-[#0F172A]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#606F86] dark:text-[#94A3B8]">
                    Catatan Umum Dosen
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                    {submission.lecturer_note}
                  </p>
                </div>
              )}

              {/* Clean Divide-Y Per-Question Breakdown */}
              {feedbackItems.length > 0 && (
                <div className="divide-y divide-[#DCE4EE] dark:divide-[#1E293B]">
                  {feedbackItems.map((item) => {
                    const topic = topicByQuestionKey.get(
                      normalizeQuestionKey(item.question_number)
                    );
                    const isFullScore = item.awarded_points >= item.max_points;
                    return (
                      <details key={item.question_number} open className="group">
                        <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#F4F7FA]/55 sm:px-6 dark:hover:bg-[#162032]/75">
                          <span className="text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                            Soal {item.question_number}
                            {topic ? (
                              <span className="font-normal text-[#606F86] dark:text-[#94A3B8]">
                                {" "}
                                — {topic}
                              </span>
                            ) : null}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={cn(
                                "font-mono text-sm font-bold tabular-nums",
                                isFullScore
                                  ? "text-[#065F46] dark:text-[#34D399]"
                                  : "text-[#0B5AA2] dark:text-[#38BDF8]"
                              )}
                            >
                              {item.awarded_points} / {item.max_points}
                            </span>
                            <ChevronDown
                              className="h-4 w-4 text-[#606F86] transition-transform group-open:rotate-180 dark:text-[#94A3B8]"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </div>
                        </summary>
                        <div className="flex flex-col gap-2.5 px-5 pb-4 pt-0.5 text-sm leading-relaxed text-[#334155] sm:px-6 dark:text-[#CBD5E1]">
                          <AnimatedProgressBar
                            value={item.awarded_points}
                            max={item.max_points}
                            tone={isFullScore ? "emerald" : "auto"}
                          />
                          <p>{item.reasoning_for_student}</p>
                        </div>
                      </details>
                    );
                  })}
                </div>
              )}
            </section>
          ) : submission ? (
            <section className="animate-iee-fade-up flex items-start gap-3 rounded-xl border border-[#DCE4EE] bg-white px-5 py-4 sm:px-6 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
              <div className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                <span className="animate-iee-pulse-ring absolute inline-flex h-4 w-4 rounded-full bg-[#3288C8]/40 dark:bg-[#38BDF8]/40" />
                <Clock
                  className="relative h-5 w-5 text-[#0B5AA2] dark:text-[#38BDF8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Menunggu Validasi Dosen Pengampu
                </span>
                <p className="text-sm leading-relaxed text-[#606F86] dark:text-[#94A3B8]">
                  Berkas jawaban Anda telah diterima dan sedang diproses. Nilai
                  akhir beserta rincian alasan per soal akan ditampilkan secara
                  otomatis setelah divalidasi dosen.
                </p>
              </div>
            </section>
          ) : null}
        </div>

        {/* RIGHT COLUMN (5 cols): Stitch D6 Pengumpulan File & Riwayat Status */}
        <div className="lg:col-span-5">
          <section className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm divide-y divide-[#DCE4EE] dark:border-[#1E293B] dark:bg-[#111827] dark:divide-[#1E293B]">
            <div className="flex flex-col gap-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4EE] pb-3 dark:border-[#1E293B]">
                <h2 className="text-[16px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Pengumpulan File
                </h2>
                <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                  Maks {assignment.max_pdf_size_mb} MB /{" "}
                  {assignment.max_pdf_pages} Hal
                </span>
              </div>

              {/* Uploaded File Strip */}
              {submission && (
                <div className="flex flex-col gap-2.5 rounded-md border border-[#059669]/30 bg-[#ECFDF5]/45 p-3.5 dark:border-[#34D399]/35 dark:bg-[#0A2920]/75">
                  <div className="flex items-start gap-2.5">
                    <FileCheck2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#059669] dark:text-[#34D399]"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate font-mono text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        {extractFileNameFromPath(submission.submission_pdf_path)}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                          {submission.file_size_bytes
                            ? `${formatFileSize(submission.file_size_bytes)} · `
                            : ""}
                          {submission.pdf_page_count} Halaman
                        </span>
                        {submission.is_late ? (
                          <Badge variant="gold">Terlambat</Badge>
                        ) : (
                          <Badge variant="success">Tepat Waktu</Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  {submissionSignedUrl && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        setPdfModal({
                          title: "Pratinjau Jawaban Saya",
                          subtitle: extractFileNameFromPath(
                            submission.submission_pdf_path
                          ),
                          url: submissionSignedUrl,
                        })
                      }
                    >
                      <Eye aria-hidden="true" />
                      <span>Pratinjau File Jawaban Saya</span>
                    </Button>
                  )}
                </div>
              )}

              {/* Direct Upload / Resubmit Form */}
              {canUploadOrResubmit ? (
                <form
                  onSubmit={handleUploadAndSubmit}
                  className="flex flex-col gap-3"
                >
                  <label
                    htmlFor="student-pdf-upload"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      void processSelectedFile(
                        e.dataTransfer.files?.[0] ?? null
                      );
                    }}
                    className={cn(
                      "group flex min-h-[116px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed p-4 text-center transition-all duration-150",
                      isDraggingFile
                        ? "scale-[1.015] border-[#0B5AA2] bg-[#EAF4FB] shadow-[0_0_0_3px_rgba(50,136,200,0.18)] dark:border-[#38BDF8] dark:bg-[#0F2942]"
                        : pdfCheck?.valid
                          ? "animate-iee-scale-in border-[#059669]/50 bg-[#ECFDF5]/50 dark:border-[#34D399]/50 dark:bg-[#0A2920]/70"
                          : pdfCheck && !pdfCheck.valid
                            ? "animate-iee-shake border-[#C81E1E]/50 bg-[#FEF2F2] dark:border-[#F87171]/50 dark:bg-[#2C1215]"
                            : "border-[#CBD5E1] bg-[#F4F7FA] hover:border-[#3288C8] hover:bg-[#EAF4FB]/50 dark:border-[#334155] dark:bg-[#0F172A] dark:hover:border-[#38BDF8] dark:hover:bg-[#0F2942]/60"
                    )}
                  >
                    {isValidating ? (
                      <Loader2
                        className="h-5 w-5 animate-spin text-[#0B5AA2] dark:text-[#38BDF8]"
                        aria-hidden="true"
                      />
                    ) : pdfCheck?.valid ? (
                      <CheckCircle2
                        className="animate-iee-check-pop h-5 w-5 text-[#059669] dark:text-[#34D399]"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    ) : (
                      <FileUp
                        className={cn(
                          "h-5 w-5 text-[#0B5AA2] transition-transform duration-150 dark:text-[#38BDF8]",
                          isDraggingFile
                            ? "-translate-y-1 scale-110"
                            : "group-hover:-translate-y-0.5"
                        )}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-[13px] font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {selectedFile
                        ? selectedFile.name
                        : submission
                          ? "Pilih File Baru (Ganti Jawaban)"
                          : "Pilih File Ketik / Scan Jawaban"}
                    </span>

                    {pdfCheck?.valid ? (
                      <span className="font-mono text-[11px] tabular-nums text-[#065F46] dark:text-[#34D399]">
                        {pdfCheck.pageCount} Hal · {pdfCheck.formattedSize} ·
                        Valid
                      </span>
                    ) : pdfCheck && !pdfCheck.valid ? (
                      <span className="text-xs text-[#C81E1E] dark:text-[#FCA5A5]">
                        {pdfCheck.message}
                      </span>
                    ) : (
                      <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                        Validasi ukuran &amp; halaman otomatis di browser
                        sebelum unggah.
                      </span>
                    )}

                    <input
                      ref={fileInputRef}
                      id="student-pdf-upload"
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={handleSelectFile}
                      className="sr-only"
                    />
                  </label>

                  {isPastDue && assignment.allow_late_submission && (
                    <p className="rounded-md border border-[#C9A236]/40 bg-[#FDF8E8] px-3 py-2 text-xs text-[#7A5D13] dark:border-[#FBBF24]/35 dark:bg-[#2A2210] dark:text-[#FBBF24]">
                      Tenggat waktu telah lewat. Unggahan tetap diterima dengan
                      label <span className="font-semibold">Terlambat</span>.
                    </p>
                  )}

                  <Button
                    type="submit"
                    disabled={
                      isSubmitting ||
                      isValidating ||
                      !selectedFile ||
                      !pdfCheck?.valid
                    }
                    className="w-full"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="animate-spin" aria-hidden="true" />
                        <span>{submitStepLabel || "Mengunggah..."}</span>
                      </>
                    ) : (
                      <>
                        <CloudUpload aria-hidden="true" />
                        <span>
                          {submission
                            ? "Ganti & Kumpulkan Ulang File"
                            : "Kumpulkan File Jawaban"}
                        </span>
                      </>
                    )}
                  </Button>
                  {isSubmitting && <ShimmerBar />}
                </form>
              ) : isDeadlineLocked ? (
                <div className="flex items-start gap-2 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]">
                  <Lock
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    Tenggat waktu telah berakhir dan unggahan/penggantian
                    jawaban dikunci otomatis oleh dosen.
                  </span>
                </div>
              ) : (
                <div className="rounded-md border border-[#059669]/30 bg-[#ECFDF5]/60 px-3 py-2.5 text-xs text-[#065F46] dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]">
                  Pengumpulan terkunci karena nilai akhir telah divalidasi oleh
                  dosen pengampu.
                </div>
              )}
            </div>

            {/* 3-Step Compact Progress Timeline */}
            <div className="bg-[#F4F7FA]/60 px-4 py-4 sm:px-5 dark:bg-[#0F172A]/80">
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[#606F86] dark:text-[#94A3B8]">
                Riwayat Status
              </p>
              <ol className="flex flex-col gap-3">
                <li className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                      submission
                        ? "bg-[#059669] text-white"
                        : "border border-[#CBD5E1] bg-white text-[#606F86] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]"
                    )}
                  >
                    <Check className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      File Terkumpul
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                      {submission
                        ? formatWibDateTime(submission.submitted_at)
                        : "Belum ada file dikumpulkan"}
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                      isValidated
                        ? "bg-[#059669] text-white"
                        : submission
                          ? "bg-[#3288C8] text-white"
                          : "border border-[#CBD5E1] bg-white text-[#606F86] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]"
                    )}
                  >
                    {isValidated ? (
                      <Check className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                    ) : (
                      <Clock className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                    )}
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      Menunggu Validasi Dosen
                    </span>
                    <span className="text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                      {isValidated
                        ? `Selesai divalidasi oleh ${lecturerName}`
                        : submission
                          ? "Evaluasi otomatis & peninjauan dosen berlangsung"
                          : "Menunggu pengumpulan file"}
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                      isValidated
                        ? "bg-[#059669] text-white"
                        : "border border-[#CBD5E1] bg-white text-[#606F86] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]"
                    )}
                  >
                    <Check className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        isValidated
                          ? "text-[#065F46] dark:text-[#34D399]"
                          : "text-[#606F86] dark:text-[#94A3B8]"
                      )}
                    >
                      Nilai Dipublikasikan
                    </span>
                    <span
                      className={cn(
                        "font-mono text-[11px] tabular-nums",
                        isValidated
                          ? "text-[#065F46] dark:text-[#34D399]"
                          : "text-[#606F86] dark:text-[#94A3B8]"
                      )}
                    >
                      {isValidated && submission
                        ? `Skor Akhir: ${submission.final_score ?? 0} / ${assignment.max_score}`
                        : "Tampil otomatis setelah validasi dosen"}
                    </span>
                  </div>
                </li>
              </ol>
            </div>
          </section>
        </div>
      </div>

      {/* Responsive PDF Viewer Modal */}
      <Dialog
        open={Boolean(pdfModal)}
        onOpenChange={(open) => {
          if (!open) setPdfModal(null);
        }}
      >
        <DialogContent className="h-[92dvh] w-[calc(100vw-1rem)] max-w-5xl p-0 sm:h-[88vh] sm:w-[92vw]">
          {pdfModal && (
            <>
              <DialogHeader className="shrink-0 bg-white dark:bg-[#111827]">
                <DialogTitle className="line-clamp-2">
                  {pdfModal.title}
                </DialogTitle>
                <DialogDescription>{pdfModal.subtitle}</DialogDescription>
              </DialogHeader>
              <div className="min-h-0 flex-1 bg-[#F4F7FA] p-3 dark:bg-[#0B1120]">
                <ResponsivePdfViewer
                  fileUrl={pdfModal.url}
                  title={pdfModal.title}
                  className="h-full"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
