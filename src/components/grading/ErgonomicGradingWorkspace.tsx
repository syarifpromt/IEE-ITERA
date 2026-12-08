"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FilePenLine,
  FileText,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { validateSubmissionGradeAction } from "@/app/dosen/actions";
import { ResponsivePdfViewer } from "@/components/pdf/ResponsivePdfViewer";
import { DayNightThemeSwitch } from "@/components/theme/DayNightThemeSwitch";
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
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import {
  normalizeQuestionKey,
  roundScore,
  type AIGradingResult,
} from "@/lib/ai/schema";
import { cn } from "@/lib/utils";
import type {
  AIGradingBreakdown,
  AIProviderType,
  AssignmentRow,
  ClassRow,
  ClarityLevel,
  StudentFeedbackItem,
  SubmissionRow,
  SubmissionStatus,
} from "@/types/database";

export interface GradingStudentSubmissionItem {
  submission: SubmissionRow;
  studentName: string;
  studentNim: string;
  signedSubmissionUrl: string | null;
  validatedByName?: string | null;
}

export interface NotSubmittedStudentItem {
  studentId: string;
  studentName: string;
  studentNim: string;
}

export interface ErgonomicGradingWorkspaceProps {
  cls: ClassRow;
  assignment: AssignmentRow;
  items: GradingStudentSubmissionItem[];
  notSubmittedStudents?: NotSubmittedStudentItem[];
  totalEnrolledCount?: number;
  initialSubmissionId?: string | null;
  questionSignedUrl: string | null;
  answerKeySignedUrl: string | null;
}

interface QuestionDraft {
  question_number: string;
  topic?: string;
  max_points: number;
  awarded_points: number;
  reasoning_for_student: string;
  clarity_flag: ClarityLevel | null;
  internal_note_for_lecturer: string;
}

interface GradingDraftState {
  questions: QuestionDraft[];
  lecturerNote: string;
  dirty: boolean;
}

type DesktopDocTab = "submission" | "answer_key" | "question";
type MobileGradingTab = "jawaban" | "kunci" | "skor_ai";

const DESKTOP_LG_QUERY = "(min-width: 1024px)";

function subscribeDesktopLg(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia(DESKTOP_LG_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getDesktopLgSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  return window.matchMedia(DESKTOP_LG_QUERY).matches;
}

function getDesktopLgServerSnapshot(): boolean {
  return true;
}

function useIsDesktopLg(): boolean {
  return React.useSyncExternalStore(
    subscribeDesktopLg,
    getDesktopLgSnapshot,
    getDesktopLgServerSnapshot
  );
}

function parseAIBreakdown(
  raw: SubmissionRow["ai_breakdown"]
): AIGradingBreakdown | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Partial<AIGradingResult>;
  if (!Array.isArray(rec.questions)) return null;
  return {
    total_recommended_score: Number(rec.total_recommended_score ?? 0),
    max_possible_score: Number(rec.max_possible_score ?? 100),
    handwriting_and_image_clarity:
      rec.handwriting_and_image_clarity === "jelas" ||
      rec.handwriting_and_image_clarity === "cukup_terbaca" ||
      rec.handwriting_and_image_clarity === "sulit_terbaca"
        ? rec.handwriting_and_image_clarity
        : "cukup_terbaca",
    lecturer_summary:
      typeof rec.lecturer_summary === "string" ? rec.lecturer_summary : "",
    questions: rec.questions.map((q) => ({
      question_number: String(q.question_number ?? ""),
      max_points: Number(q.max_points ?? 0),
      awarded_points: Number(q.awarded_points ?? 0),
      clarity_flag:
        q.clarity_flag === "jelas" ||
        q.clarity_flag === "cukup_terbaca" ||
        q.clarity_flag === "sulit_terbaca"
          ? q.clarity_flag
          : "cukup_terbaca",
      reasoning_for_student: String(q.reasoning_for_student ?? ""),
      internal_note_for_lecturer: String(q.internal_note_for_lecturer ?? ""),
    })),
  };
}

function parseStudentFeedback(
  raw: SubmissionRow["student_feedback"]
): StudentFeedbackItem[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "object" && Array.isArray(raw.questions)) {
    return raw.questions;
  }
  return [];
}

function buildInitialDraft(
  submission: SubmissionRow,
  assignment: AssignmentRow,
  preferAiDraft = false
): GradingDraftState {
  const aiBreakdown = parseAIBreakdown(submission.ai_breakdown);
  const validatedFeedback = parseStudentFeedback(submission.student_feedback);

  const aiMap = new Map(
    (aiBreakdown?.questions ?? []).map((q) => [
      normalizeQuestionKey(q.question_number),
      q,
    ])
  );
  const validatedMap = new Map(
    validatedFeedback.map((q) => [normalizeQuestionKey(q.question_number), q])
  );

  const weights = Array.isArray(assignment.question_weights)
    ? assignment.question_weights
    : [];

  const questions: QuestionDraft[] = weights.map((weight) => {
    const key = normalizeQuestionKey(weight.number);
    const maxPts = roundScore(Number(weight.max_points));
    const aiItem = aiMap.get(key);
    const valItem = validatedMap.get(key);

    const useValidated =
      !preferAiDraft && submission.status === "validated" && valItem;

    const rawPoints = useValidated
      ? Number(valItem.awarded_points)
      : aiItem
        ? Number(aiItem.awarded_points)
        : 0;

    const clampedPoints = roundScore(
      Math.max(0, Math.min(maxPts, Number.isFinite(rawPoints) ? rawPoints : 0))
    );

    const reasoning = useValidated
      ? valItem.reasoning_for_student
      : aiItem?.reasoning_for_student ||
        "Silakan lengkapi catatan evaluasi langkah pengerjaan mahasiswa untuk nomor soal ini.";

    return {
      question_number: weight.number,
      topic: weight.topic,
      max_points: maxPts,
      awarded_points: clampedPoints,
      reasoning_for_student: reasoning,
      clarity_flag: aiItem?.clarity_flag ?? null,
      internal_note_for_lecturer:
        aiItem?.internal_note_for_lecturer ||
        "Belum ada catatan internal evaluasi untuk nomor soal ini.",
    };
  });

  return {
    questions,
    lecturerNote: submission.lecturer_note ?? "",
    dirty: preferAiDraft,
  };
}

function getClarityBadgeProps(clarity: ClarityLevel | null): {
  label: string;
  variant: "success" | "gold" | "error" | "muted";
} {
  if (clarity === "jelas") {
    return { label: "Jelas", variant: "success" };
  }
  if (clarity === "cukup_terbaca") {
    return { label: "Cukup Terbaca", variant: "gold" };
  }
  if (clarity === "sulit_terbaca") {
    return { label: "Sulit Terbaca", variant: "error" };
  }
  return { label: "Belum Dianalisis", variant: "muted" };
}

function getSubmissionStatusPill(status: SubmissionStatus): {
  label: string;
  variant: "success" | "default" | "gold" | "error" | "muted";
  pulseDot?: boolean;
} {
  switch (status) {
    case "validated":
      return { label: "Tervalidasi", variant: "success" };
    case "ai_graded":
      return { label: "Draf Skor Siap", variant: "default" };
    case "grading":
      return { label: "Memproses...", variant: "default", pulseDot: true };
    case "ai_failed":
      return { label: "Evaluasi Gagal", variant: "error" };
    default:
      return { label: "Terkumpul", variant: "muted" };
  }
}

function formatProviderLabel(submission: SubmissionRow): string {
  if (submission.ai_model_name) {
    return `9Router • ${submission.ai_model_name}`;
  }
  if (submission.ai_provider_used === "openai") {
    return "9Router • GPT Vision";
  }
  if (submission.ai_provider_used === "gemini") {
    return "9Router • Gemini Vision";
  }
  return "9Router • Vision AI";
}

function getStudentInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => !p.endsWith("."));
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "MS";
}

function extractFileNameFromPath(storagePath: string): string {
  const parts = storagePath.split("/");
  return parts[parts.length - 1] || "dokumen.pdf";
}

function formatCompactBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSubmittedWib(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}

export function ErgonomicGradingWorkspace({
  cls,
  assignment,
  items: initialItems,
  notSubmittedStudents = [],
  totalEnrolledCount,
  initialSubmissionId,
  questionSignedUrl,
  answerKeySignedUrl,
}: ErgonomicGradingWorkspaceProps) {
  const router = useRouter();
  const isDesktopLg = useIsDesktopLg();

  const [items, setItems] =
    React.useState<GradingStudentSubmissionItem[]>(initialItems);

  // Start in Roster Overview unless a specific ?submission=... query parameter was requested
  const [activeSubmissionId, setActiveSubmissionId] = React.useState<
    string | null
  >(() => {
    if (
      initialSubmissionId &&
      initialItems.some((item) => item.submission.id === initialSubmissionId)
    ) {
      return initialSubmissionId;
    }
    return null;
  });

  const [rosterSearch, setRosterSearch] = React.useState("");
  const [rosterFilter, setRosterFilter] = React.useState<
    "all" | "pending" | "validated" | "missing"
  >("all");
  const [rosterPreviewModal, setRosterPreviewModal] = React.useState<{
    title: string;
    subtitle: string;
    url: string;
  } | null>(null);

  // Preserve unsaved lecturer edits per submission across tabs, resizes, and student switches
  const [draftsBySubmissionId, setDraftsBySubmissionId] = React.useState<
    Record<string, GradingDraftState>
  >(() => {
    const map: Record<string, GradingDraftState> = {};
    for (const item of initialItems) {
      map[item.submission.id] = buildInitialDraft(item.submission, assignment);
    }
    return map;
  });

  // Preserve PDF page numbers per document URL across viewport transitions
  const [pdfPagesByKey, setPdfPagesByKey] = React.useState<
    Record<string, number>
  >({});

  const [desktopDocTab, setDesktopDocTab] =
    React.useState<DesktopDocTab>("submission");
  const [mobileTab, setMobileTab] = React.useState<MobileGradingTab>("skor_ai");
  const [mobileShowQuestionInKunci, setMobileShowQuestionInKunci] =
    React.useState(false);

  const [studentMenuOpen, setStudentMenuOpen] = React.useState(false);
  const [regradeMenuOpen, setRegradeMenuOpen] = React.useState(false);

  const [isRegrading, setIsRegrading] = React.useState(false);
  const [isValidating, setIsValidating] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const activeIndex = React.useMemo(
    () =>
      activeSubmissionId
        ? items.findIndex((i) => i.submission.id === activeSubmissionId)
        : -1,
    [items, activeSubmissionId]
  );

  const activeItem = activeIndex >= 0 ? items[activeIndex] : null;
  const activeSubmission = activeItem?.submission ?? null;
  const activeDraft = activeSubmission
    ? draftsBySubmissionId[activeSubmission.id] ??
      buildInitialDraft(activeSubmission, assignment)
    : null;

  const activeAiBreakdown = React.useMemo(
    () =>
      activeSubmission ? parseAIBreakdown(activeSubmission.ai_breakdown) : null,
    [activeSubmission]
  );

  const liveTotalScore = React.useMemo(() => {
    if (!activeDraft) return 0;
    return roundScore(
      activeDraft.questions.reduce(
        (acc, q) => acc + Number(q.awarded_points || 0),
        0
      )
    );
  }, [activeDraft]);

  const validatedCount = React.useMemo(
    () => items.filter((i) => i.submission.status === "validated").length,
    [items]
  );

  const syncSubmissionUrlParam = React.useCallback((nextId: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextId) {
      url.searchParams.set("submission", nextId);
    } else {
      url.searchParams.delete("submission");
    }
    window.history.replaceState(null, "", url.toString());
  }, []);

  const selectSubmissionById = React.useCallback(
    (nextId: string) => {
      setActiveSubmissionId(nextId);
      setStudentMenuOpen(false);
      setRegradeMenuOpen(false);
      setBanner(null);
      syncSubmissionUrlParam(nextId);
    },
    [syncSubmissionUrlParam]
  );

  const returnToRoster = React.useCallback(() => {
    setActiveSubmissionId(null);
    setStudentMenuOpen(false);
    setRegradeMenuOpen(false);
    setBanner(null);
    syncSubmissionUrlParam(null);
  }, [syncSubmissionUrlParam]);

  const goPrevStudent = React.useCallback(() => {
    if (activeIndex <= 0) return;
    const target = items[activeIndex - 1];
    if (target) selectSubmissionById(target.submission.id);
  }, [activeIndex, items, selectSubmissionById]);

  const goNextStudent = React.useCallback(() => {
    if (activeIndex < 0 || activeIndex >= items.length - 1) return;
    const target = items[activeIndex + 1];
    if (target) selectSubmissionById(target.submission.id);
  }, [activeIndex, items, selectSubmissionById]);

  const updateQuestionScore = React.useCallback(
    (questionNumber: string, nextScore: number) => {
      if (!activeSubmission) return;
      const subId = activeSubmission.id;
      setDraftsBySubmissionId((prev) => {
        const current =
          prev[subId] ?? buildInitialDraft(activeSubmission, assignment);
        return {
          ...prev,
          [subId]: {
            ...current,
            dirty: true,
            questions: current.questions.map((q) => {
              if (q.question_number !== questionNumber) return q;
              const bounded = roundScore(
                Math.max(
                  0,
                  Math.min(
                    q.max_points,
                    Number.isFinite(nextScore) ? nextScore : 0
                  )
                )
              );
              return { ...q, awarded_points: bounded };
            }),
          },
        };
      });
    },
    [activeSubmission, assignment]
  );

  const adjustQuestionScore = React.useCallback(
    (questionNumber: string, delta: number) => {
      if (!activeDraft) return;
      const target = activeDraft.questions.find(
        (q) => q.question_number === questionNumber
      );
      if (!target) return;
      updateQuestionScore(questionNumber, target.awarded_points + delta);
    },
    [activeDraft, updateQuestionScore]
  );

  const updateQuestionReasoning = React.useCallback(
    (questionNumber: string, text: string) => {
      if (!activeSubmission) return;
      const subId = activeSubmission.id;
      setDraftsBySubmissionId((prev) => {
        const current =
          prev[subId] ?? buildInitialDraft(activeSubmission, assignment);
        return {
          ...prev,
          [subId]: {
            ...current,
            dirty: true,
            questions: current.questions.map((q) =>
              q.question_number === questionNumber
                ? { ...q, reasoning_for_student: text }
                : q
            ),
          },
        };
      });
    },
    [activeSubmission, assignment]
  );

  const updateLecturerNote = React.useCallback(
    (text: string) => {
      if (!activeSubmission) return;
      const subId = activeSubmission.id;
      setDraftsBySubmissionId((prev) => {
        const current =
          prev[subId] ?? buildInitialDraft(activeSubmission, assignment);
        return {
          ...prev,
          [subId]: {
            ...current,
            dirty: true,
            lecturerNote: text,
          },
        };
      });
    },
    [activeSubmission, assignment]
  );

  const handleTriggerRegrade = React.useCallback(
    async (provider?: AIProviderType) => {
      if (!activeSubmission || isRegrading) return;
      setRegradeMenuOpen(false);
      setIsRegrading(true);
      setBanner({
        type: "info",
        text: `Menjalankan evaluasi otomatis via 9Router (${(provider ?? assignment.preferred_ai_provider).toUpperCase()})...`,
      });

      try {
        const response = await fetch("/api/ai/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionId: activeSubmission.id,
            preferredProvider: provider,
          }),
        });

        const payload = (await response.json()) as {
          ok?: boolean;
          message?: string;
          error?: string;
          submission?: SubmissionRow | null;
        };

        if (payload.submission) {
          const refreshedSub = payload.submission;
          setItems((prev) =>
            prev.map((item) =>
              item.submission.id === refreshedSub.id
                ? { ...item, submission: refreshedSub }
                : item
            )
          );

          if (payload.ok) {
            setDraftsBySubmissionId((prev) => ({
              ...prev,
              [refreshedSub.id]: buildInitialDraft(
                refreshedSub,
                assignment,
                true
              ),
            }));
          }
        }

        if (!response.ok || !payload.ok) {
          setBanner({
            type: "error",
            text:
              payload.error ||
              "Evaluasi ulang via 9Router gagal. Pastikan jembatan lokal 9Router aktif.",
          });
          return;
        }

        setBanner({
          type: "success",
          text:
            payload.message ||
            "Draf skor berhasil diperbarui. Tinjau sebelum validasi.",
        });
        router.refresh();
      } catch (err) {
        setBanner({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Gagal menghubungi endpoint /api/ai/grade.",
        });
      } finally {
        setIsRegrading(false);
      }
    },
    [activeSubmission, assignment, isRegrading, router]
  );

  const handleValidateAndPublish = React.useCallback(async () => {
    if (!activeSubmission || !activeDraft || isValidating || isRegrading) return;

    const missingReasoning = activeDraft.questions.find(
      (q) => !q.reasoning_for_student.trim()
    );
    if (missingReasoning) {
      setBanner({
        type: "error",
        text: `Alasan penilaian untuk Soal ${missingReasoning.question_number} belum boleh kosong.`,
      });
      return;
    }

    setIsValidating(true);
    setBanner(null);

    try {
      const result = await validateSubmissionGradeAction({
        submission_id: activeSubmission.id,
        lecturer_note: activeDraft.lecturerNote,
        questions: activeDraft.questions.map((q) => ({
          question_number: q.question_number,
          awarded_points: q.awarded_points,
          reasoning_for_student: q.reasoning_for_student,
        })),
      });

      if (!result.ok || !result.data) {
        setBanner({
          type: "error",
          text: result.message || "Gagal memvalidasi dan mempublikasikan nilai.",
        });
        return;
      }

      const validatedSub = result.data;
      setItems((prev) =>
        prev.map((item) =>
          item.submission.id === validatedSub.id
            ? {
                ...item,
                submission: validatedSub,
                validatedByName: validatedSub.validated_by_name,
              }
            : item
        )
      );
      setDraftsBySubmissionId((prev) => ({
        ...prev,
        [validatedSub.id]: {
          ...buildInitialDraft(validatedSub, assignment, false),
          dirty: false,
        },
      }));
      setBanner({
        type: "success",
        text: result.message,
      });
      router.refresh();
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memvalidasi nilai mahasiswa.",
      });
    } finally {
      setIsValidating(false);
    }
  }, [
    activeSubmission,
    activeDraft,
    assignment,
    isValidating,
    isRegrading,
    router,
  ]);

  // Keyboard shortcut: Ctrl+Enter / Cmd+Enter validates & publishes active student's grade
  React.useEffect(() => {
    if (!activeSubmission) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        void handleValidateAndPublish();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSubmission, handleValidateAndPublish]);

  const recordPdfPage = React.useCallback((docKey: string, page: number) => {
    setPdfPagesByKey((prev) =>
      prev[docKey] === page ? prev : { ...prev, [docKey]: page }
    );
  }, []);

  const aiReadyCount = React.useMemo(
    () => items.filter((i) => i.submission.status === "ai_graded").length,
    [items]
  );

  const pendingValidationCount = React.useMemo(
    () => items.filter((i) => i.submission.status !== "validated").length,
    [items]
  );

  const averageDisplayScore = React.useMemo(() => {
    const scores = items
      .map((i) =>
        i.submission.status === "validated"
          ? i.submission.final_score
          : i.submission.ai_score
      )
      .filter((s): s is number => typeof s === "number" && Number.isFinite(s));
    if (scores.length === 0) return null;
    return roundScore(scores.reduce((a, b) => a + b, 0) / scores.length);
  }, [items]);

  const enrolledTotal = Math.max(
    totalEnrolledCount ?? 0,
    items.length + notSubmittedStudents.length,
    items.length
  );

  const normalizedRosterSearch = rosterSearch.trim().toLowerCase();

  const filteredSubmittedItems = React.useMemo(() => {
    if (rosterFilter === "missing") return [];
    return items.filter((item) => {
      if (rosterFilter === "pending" && item.submission.status === "validated") {
        return false;
      }
      if (rosterFilter === "validated" && item.submission.status !== "validated") {
        return false;
      }
      if (!normalizedRosterSearch) return true;
      return (
        item.studentName.toLowerCase().includes(normalizedRosterSearch) ||
        item.studentNim.toLowerCase().includes(normalizedRosterSearch)
      );
    });
  }, [items, rosterFilter, normalizedRosterSearch]);

  const filteredMissingStudents = React.useMemo(() => {
    if (rosterFilter === "pending" || rosterFilter === "validated") return [];
    return notSubmittedStudents.filter((stu) => {
      if (!normalizedRosterSearch) return true;
      return (
        stu.studentName.toLowerCase().includes(normalizedRosterSearch) ||
        stu.studentNim.toLowerCase().includes(normalizedRosterSearch)
      );
    });
  }, [notSubmittedStudents, rosterFilter, normalizedRosterSearch]);

  // =========================================================================
  // EMPTY STATE: No student submissions yet -> inspect Question & Key Files
  // =========================================================================
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] text-[#111827] flex flex-col dark:bg-[#0B1120] dark:text-[#F1F5F9]">
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-[#DCE4EE] bg-white px-4 dark:border-[#1E293B] dark:bg-[#111827]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href={`/dosen/kelas/${cls.id}`}
              aria-label="Kembali ke Ruang Kelas"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#DCE4EE] text-[#606F86] hover:bg-[#F4F7FA] hover:text-[#111827] dark:border-[#334155] dark:text-[#94A3B8] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {assignment.title}
              </h1>
              <span className="hidden sm:inline font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
                · {cls.course_code} {cls.class_parallel}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="code">Total {assignment.max_score} Poin</Badge>
            <DayNightThemeSwitch size="sm" />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#DCE4EE] bg-white px-5 py-4 shadow-[0_1px_3px_rgba(17,24,39,0.03)] dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex items-start gap-3">
              <Users
                className="mt-0.5 h-5 w-5 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-0.5">
                <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Belum Ada Pengumpulan Jawaban Mahasiswa
                </h2>
                <p className="text-xs leading-5 text-[#606F86] dark:text-[#94A3B8]">
                  Saat mahasiswa mengunggah file jawaban, sistem evaluasi (
                  {assignment.preferred_ai_provider.toUpperCase()}) akan
                  menyiapkan draf skor otomatis untuk Anda validasi di sini.
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href={`/dosen/kelas/${cls.id}`}>Kembali ke Kelas</Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="overflow-hidden rounded-lg border border-[#DCE4EE] bg-white dark:border-[#1E293B] dark:bg-[#111827]">
              <div className="flex items-center justify-between border-b border-[#DCE4EE] bg-[#F4F7FA] px-4 py-2.5 dark:border-[#1E293B] dark:bg-[#0F172A]">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  <FileText
                    className="h-4 w-4 text-[#0B5AA2] dark:text-[#38BDF8]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  File Soal Tugas
                </span>
                <Badge variant="muted">Materi Kelas</Badge>
              </div>
              <div className="p-3">
                {questionSignedUrl ? (
                  <div className="h-[520px]">
                    <ResponsivePdfViewer
                      fileUrl={questionSignedUrl}
                      title={`Soal — ${assignment.title}`}
                    />
                  </div>
                ) : (
                  <p className="py-10 text-center text-xs text-[#606F86] dark:text-[#94A3B8]">
                    Tautan pratinjau file soal belum tersedia.
                  </p>
                )}
              </div>
            </section>

            <section className="overflow-hidden rounded-lg border border-[#DCE4EE] bg-white dark:border-[#1E293B] dark:bg-[#111827]">
              <div className="flex items-center justify-between border-b border-[#DCE4EE] bg-[#F4F7FA] px-4 py-2.5 dark:border-[#1E293B] dark:bg-[#0F172A]">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  <KeyRound
                    className="h-4 w-4 text-[#7A5D13] dark:text-[#FBBF24]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  File Kunci Jawaban (Privat)
                </span>
                <Badge variant="gold">Privat Dosen</Badge>
              </div>
              <div className="p-3">
                {answerKeySignedUrl ? (
                  <div className="h-[520px]">
                    <ResponsivePdfViewer
                      fileUrl={answerKeySignedUrl}
                      title={`Kunci Jawaban — ${assignment.title}`}
                    />
                  </div>
                ) : (
                  <p className="py-10 text-center text-xs text-[#606F86] dark:text-[#94A3B8]">
                    Tautan pratinjau file kunci jawaban belum tersedia.
                  </p>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // ROSTER OVERVIEW: Daftar Nama Mahasiswa yang Mengumpulkan -> Klik Validasi
  // =========================================================================
  if (!activeItem || !activeSubmission || !activeDraft) {
    const submissionPct =
      enrolledTotal > 0 ? Math.round((items.length / enrolledTotal) * 100) : 0;

    return (
      <div className="animate-iee-fade-in min-h-screen w-full bg-[#F4F7FA] text-[#111827] flex flex-col dark:bg-[#0B1120] dark:text-[#F1F5F9]">
        {/* Sticky Executive Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#DCE4EE] bg-white/95 backdrop-blur-sm shadow-sm dark:border-[#1E293B] dark:bg-[#111827]/95">
          <div className="mx-auto flex min-h-14 max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href={`/dosen/kelas/${cls.id}`}
                aria-label="Kembali ke Ruang Kelas"
                className="group inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#334155] transition-all duration-150 hover:bg-[#EEF2F7] hover:text-[#0B5AA2] active:scale-95 dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] dark:hover:text-[#38BDF8]"
              >
                <ArrowLeft
                  className="h-[18px] w-[18px] transition-transform duration-150 group-hover:-translate-x-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
              <div className="flex min-w-0 flex-col">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-[15px] sm:text-[17px] font-bold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
                    {assignment.title}
                  </h1>
                  <span className="shrink-0 rounded-[6px] bg-[#EAF4FB] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                    {cls.course_code} • Kelas {cls.class_parallel}
                  </span>
                </div>
                <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                  Daftar Pengumpulan Mahasiswa •{" "}
                  <span className="font-mono tabular-nums">
                    {assignment.question_weights.length} Soal (
                    {assignment.max_score} Poin)
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {questionSignedUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setRosterPreviewModal({
                      title: `File Soal — ${assignment.title}`,
                      subtitle: `${cls.course_code} • Kelas ${cls.class_parallel}`,
                      url: questionSignedUrl,
                    })
                  }
                >
                  <FileText aria-hidden="true" />
                  <span>Soal File</span>
                </Button>
              )}
              {answerKeySignedUrl && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-[#C9A236]/50 bg-[#FDF8E8]/50 text-[#7A5D13] hover:bg-[#FDF8E8] dark:border-[#FBBF24]/45 dark:bg-[#2A2210]/70 dark:text-[#FBBF24] dark:hover:bg-[#2A2210]"
                  onClick={() =>
                    setRosterPreviewModal({
                      title: `Kunci Jawaban Privat — ${assignment.title}`,
                      subtitle: "Khusus Dosen Pengampu & Evaluasi AI",
                      url: answerKeySignedUrl,
                    })
                  }
                >
                  <KeyRound aria-hidden="true" />
                  <span>Kunci Privat</span>
                </Button>
              )}
              <DayNightThemeSwitch size="sm" />
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-6 sm:px-8">
          {/* 4-Column Summary Metadata Strip */}
          <section className="grid grid-cols-2 divide-y divide-[#DCE4EE] overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm lg:grid-cols-4 lg:divide-x lg:divide-y-0 dark:divide-[#1E293B] dark:border-[#1E293B] dark:bg-[#111827]">
            <div className="flex flex-col gap-0.5 px-5 py-4">
              <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
                Mengumpulkan
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xl font-bold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                  {items.length} / {enrolledTotal}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                  ({submissionPct}%)
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-0.5 px-5 py-4">
              <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
                Draf AI Siap Validasi
              </span>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#3288C8] dark:bg-[#38BDF8]" />
                <span className="font-mono text-xl font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                  {aiReadyCount}
                </span>
                <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                  Mahasiswa
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-0.5 px-5 py-4">
              <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
                Telah Divalidasi
              </span>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#059669] dark:bg-[#34D399]" />
                <span className="font-mono text-xl font-bold tabular-nums text-[#065F46] dark:text-[#34D399]">
                  {validatedCount}
                </span>
                <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                  Dipublikasikan
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-0.5 px-5 py-4">
              <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
                Rata-rata Skor (AI / Final)
              </span>
              <span className="font-mono text-xl font-bold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                {averageDisplayScore !== null
                  ? `${averageDisplayScore} / ${assignment.max_score}`
                  : "—"}
              </span>
            </div>
          </section>

          {/* Unified Roster Filter & Submission Table */}
          <section className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
            {/* Search & Status Filter Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4EE] bg-white p-4 dark:border-[#1E293B] dark:bg-[#111827]">
              <div className="relative flex w-full items-center sm:max-w-xs">
                <Search
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="pointer-events-none absolute left-3 h-4 w-4 text-[#606F86] dark:text-[#94A3B8]"
                />
                <input
                  type="search"
                  value={rosterSearch}
                  onChange={(e) => setRosterSearch(e.target.value)}
                  placeholder="Cari nama atau NIM mahasiswa..."
                  aria-label="Cari nama atau NIM mahasiswa"
                  className="min-h-10 w-full rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] pl-9 pr-3 py-1.5 text-sm text-[#111827] placeholder:text-[#606F86] transition-colors focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#38BDF8] dark:focus:bg-[#162032]"
                />
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Filter status pengumpulan"
              >
                {(
                  [
                    {
                      key: "all",
                      label: `Semua (${items.length + notSubmittedStudents.length})`,
                    },
                    {
                      key: "pending",
                      label: `Perlu Validasi (${pendingValidationCount})`,
                    },
                    {
                      key: "validated",
                      label: `Tervalidasi (${validatedCount})`,
                    },
                    {
                      key: "missing",
                      label: `Belum Kumpul (${notSubmittedStudents.length})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={rosterFilter === tab.key}
                    onClick={() => setRosterFilter(tab.key)}
                    className={cn(
                      "min-h-8 cursor-pointer rounded-[6px] border px-3 text-xs font-semibold transition-colors",
                      rosterFilter === tab.key
                        ? "border-[#3288C8] bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/55 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                        : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#EEF2F7] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredSubmittedItems.length === 0 &&
            filteredMissingStudents.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#606F86] dark:text-[#94A3B8]">
                Tidak ada mahasiswa yang cocok dengan filter pencarian.
              </div>
            ) : (
              <>
                {/* Desktop High-Density Submission Roster Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#DCE4EE] bg-[#F4F7FA] dark:border-[#1E293B] dark:bg-[#0F172A]">
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Mahasiswa
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Waktu Kumpul &amp; File
                        </th>
                        <th className="py-3 px-4 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Status Evaluasi
                        </th>
                        <th className="py-3 px-4 text-right text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Skor AI
                        </th>
                        <th className="py-3 px-4 text-right text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Nilai Final
                        </th>
                        <th className="py-3 px-5 text-right text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Tindakan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE4EE] text-sm dark:divide-[#1E293B]">
                      {filteredSubmittedItems.map((item) => {
                        const sub = item.submission;
                        const pill = getSubmissionStatusPill(sub.status);
                        const isValidated = sub.status === "validated";
                        const hasAiScore =
                          typeof sub.ai_score === "number" &&
                          Number.isFinite(sub.ai_score);

                        return (
                          <tr
                            key={sub.id}
                            className="transition-colors duration-state-change hover:bg-[#F4F7FA]/65 dark:hover:bg-[#162032]/85"
                          >
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B5AA2] text-xs font-bold text-white">
                                  {getStudentInitials(item.studentName)}
                                </span>
                                <div className="flex min-w-0 flex-col">
                                  <span className="truncate font-semibold text-[#111827] dark:text-[#F1F5F9]">
                                    {item.studentName}
                                  </span>
                                  <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                                    NIM {item.studentNim}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 px-5">
                              <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                                    {formatSubmittedWib(sub.submitted_at)}
                                  </span>
                                  {sub.is_late ? (
                                    <Badge variant="gold">Terlambat</Badge>
                                  ) : (
                                    <Badge variant="success">Tepat Waktu</Badge>
                                  )}
                                </div>
                                <span className="font-mono text-[11px] tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                                  {sub.pdf_page_count} Halaman
                                  {formatCompactBytes(sub.file_size_bytes)
                                    ? ` • ${formatCompactBytes(sub.file_size_bytes)}`
                                    : ""}
                                </span>
                              </div>
                            </td>

                            <td className="py-4 px-4">
                              <div className="flex flex-col items-start gap-1">
                                <Badge
                                  variant={pill.variant}
                                  pulseDot={pill.pulseDot}
                                >
                                  {pill.label}
                                </Badge>
                                {sub.ai_model_name && (
                                  <span className="font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                                    {sub.ai_model_name}
                                  </span>
                                )}
                                {isValidated && item.validatedByName && (
                                  <span className="text-[11px] text-[#065F46] dark:text-[#6EE7B7]">
                                    Oleh: {item.validatedByName}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-4 px-4 text-right">
                              {hasAiScore ? (
                                <span className="inline-flex items-baseline gap-1 font-mono text-base font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                                  <span>{sub.ai_score}</span>
                                  <span className="text-xs font-normal text-[#606F86] dark:text-[#94A3B8]">
                                    / {assignment.max_score}
                                  </span>
                                </span>
                              ) : (
                                <span className="font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
                                  —
                                </span>
                              )}
                            </td>

                            <td className="py-4 px-4 text-right">
                              {isValidated && sub.final_score !== null ? (
                                <span className="inline-flex items-baseline gap-1 rounded-[6px] bg-[#ECFDF5] px-2.5 py-1 font-mono text-sm font-bold tabular-nums text-[#065F46] dark:bg-[#0A2920] dark:text-[#34D399]">
                                  <span>{sub.final_score}</span>
                                  <span className="text-xs font-normal text-[#065F46]/80 dark:text-[#6EE7B7]/80">
                                    / {assignment.max_score}
                                  </span>
                                </span>
                              ) : (
                                <span className="font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
                                  Belum dipublikasi
                                </span>
                              )}
                            </td>

                            <td className="py-4 px-5 text-right">
                              <Button
                                type="button"
                                variant={isValidated ? "outline" : "default"}
                                size="sm"
                                onClick={() => selectSubmissionById(sub.id)}
                                className="group min-h-9 gap-1.5 whitespace-nowrap"
                              >
                                {isValidated ? (
                                  <>
                                    <Eye aria-hidden="true" />
                                    <span>Lihat &amp; Edit</span>
                                  </>
                                ) : (
                                  <>
                                    <span>Periksa &amp; Validasi</span>
                                    <ArrowRight
                                      className="transition-transform duration-150 group-hover:translate-x-0.5"
                                      aria-hidden="true"
                                    />
                                  </>
                                )}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredMissingStudents.map((stu) => (
                        <tr
                          key={stu.studentId}
                          className="bg-[#F4F7FA]/35 text-[#606F86] dark:bg-[#0F172A]/60 dark:text-[#94A3B8]"
                        >
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF2F7] text-xs font-bold text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                                {getStudentInitials(stu.studentName)}
                              </span>
                              <div className="flex min-w-0 flex-col">
                                <span className="truncate font-medium text-[#334155] dark:text-[#CBD5E1]">
                                  {stu.studentName}
                                </span>
                                <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                                  NIM {stu.studentNim}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-5 text-xs text-[#606F86] dark:text-[#94A3B8]">
                            Belum mengunggah file jawaban
                          </td>
                          <td className="py-3.5 px-4">
                            <Badge variant="muted">Belum Mengumpulkan</Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs">
                            —
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs">
                            —
                          </td>
                          <td className="py-3.5 px-5 text-right text-xs text-[#606F86] dark:text-[#94A3B8]">
                            Menunggu file
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Student Cards */}
                <div className="divide-y divide-[#DCE4EE] md:hidden dark:divide-[#1E293B]">
                  {filteredSubmittedItems.map((item) => {
                    const sub = item.submission;
                    const pill = getSubmissionStatusPill(sub.status);
                    const isValidated = sub.status === "validated";
                    const hasAiScore =
                      typeof sub.ai_score === "number" &&
                      Number.isFinite(sub.ai_score);

                    return (
                      <article key={sub.id} className="flex flex-col gap-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B5AA2] text-xs font-bold text-white">
                              {getStudentInitials(item.studentName)}
                            </span>
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                                {item.studentName}
                              </span>
                              <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                                {item.studentNim} • {sub.pdf_page_count} Hal
                              </span>
                            </div>
                          </div>
                          <Badge
                            variant={pill.variant}
                            pulseDot={pill.pulseDot}
                            className="shrink-0"
                          >
                            {pill.label}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-2 dark:border-[#334155] dark:bg-[#0F172A]">
                          <div className="flex flex-col">
                            <span className="text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                              Skor AI
                            </span>
                            <span className="font-mono text-sm font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                              {hasAiScore
                                ? `${sub.ai_score} / ${assignment.max_score}`
                                : "—"}
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                              Nilai Final
                            </span>
                            <span className="font-mono text-sm font-bold tabular-nums text-[#065F46] dark:text-[#34D399]">
                              {isValidated && sub.final_score !== null
                                ? `${sub.final_score} / ${assignment.max_score}`
                                : "Belum valid"}
                            </span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant={isValidated ? "outline" : "default"}
                          onClick={() => selectSubmissionById(sub.id)}
                          className="group min-h-11 w-full gap-1.5"
                        >
                          <span>
                            {isValidated
                              ? "Lihat & Edit Nilai"
                              : "Periksa & Validasi"}
                          </span>
                          <ArrowRight
                            className="transition-transform duration-150 group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </Button>
                      </article>
                    );
                  })}

                  {filteredMissingStudents.map((stu) => (
                    <article
                      key={stu.studentId}
                      className="flex items-center justify-between gap-3 bg-[#F4F7FA]/45 p-4 dark:bg-[#0F172A]/60"
                    >
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-[#334155] dark:text-[#CBD5E1]">
                          {stu.studentName}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                          NIM {stu.studentNim}
                        </span>
                      </div>
                      <Badge variant="muted">Belum Kumpul</Badge>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </main>

        {/* Quick File Preview Modal for Soal & Kunci */}
        <Dialog
          open={Boolean(rosterPreviewModal)}
          onOpenChange={(open) => {
            if (!open) setRosterPreviewModal(null);
          }}
        >
          <DialogContent className="h-[92dvh] w-[calc(100vw-1rem)] max-w-5xl p-0 sm:h-[88vh] sm:w-[92vw]">
            {rosterPreviewModal && (
              <>
                <DialogHeader className="shrink-0 bg-white dark:bg-[#111827]">
                  <DialogTitle className="line-clamp-2">
                    {rosterPreviewModal.title}
                  </DialogTitle>
                  <DialogDescription>
                    {rosterPreviewModal.subtitle}
                  </DialogDescription>
                </DialogHeader>
                <div className="min-h-0 flex-1 bg-[#E4ECF4] p-3 dark:bg-[#0B1120]">
                  <ResponsivePdfViewer
                    fileUrl={rosterPreviewModal.url}
                    title={rosterPreviewModal.title}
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

  const statusPill = getSubmissionStatusPill(activeSubmission.status);
  const globalClarityBadge = getClarityBadgeProps(
    activeAiBreakdown?.handwriting_and_image_clarity ?? null
  );
  const submissionDocKey = `sub:${activeSubmission.id}`;
  const answerKeyDocKey = `key:${assignment.id}`;
  const questionDocKey = `q:${assignment.id}`;

  // Clean Gradescope/Linear Divide-Y Rubric & Score Editor
  const renderGradingEditorContent = (isMobileView: boolean) => (
    <div
      key={`editor-${activeSubmission.id}`}
      className={cn("animate-iee-fade-up flex flex-col", isMobileView && "pb-24")}
    >
      {/* Inline Status / Feedback Alert */}
      {banner && (
        <div className="border-b border-[#DCE4EE] px-4 py-2.5 dark:border-[#1E293B]">
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className={cn(
              "flex items-start gap-2 rounded-md border px-3 py-2 text-xs leading-5",
              banner.type === "error"
                ? "animate-iee-shake border-[#C81E1E]/30 bg-[#FEF2F2] text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
                : banner.type === "success"
                  ? "animate-iee-fade-up border-[#059669]/30 bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
                  : "animate-iee-fade-in border-[#3288C8]/30 bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/35 dark:bg-[#0F2942] dark:text-[#7DD3FC]"
            )}
          >
            {banner.type === "error" ? (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : banner.type === "success" ? (
              <CheckCircle2
                className="animate-iee-check-pop mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <Loader2
                className="mt-0.5 h-4 w-4 shrink-0 animate-spin"
                aria-hidden="true"
              />
            )}
            <span>{banner.text}</span>
          </div>
        </div>
      )}

      {/* Stitch D5: AI Summary Diagnostic Card */}
      <div className="flex flex-col gap-2.5 border-b border-[#DCE4EE] bg-[#EAF4FB]/30 p-5 dark:border-[#1E293B] dark:bg-[#0F2942]/45">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#EAF4FB] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{formatProviderLabel(activeSubmission)}</span>
            </span>
            <Badge variant={globalClarityBadge.variant}>
              Tulisan: {globalClarityBadge.label}
            </Badge>
          </div>

          {isMobileView && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isRegrading}
              onClick={() => void handleTriggerRegrade()}
            >
              {isRegrading ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw aria-hidden="true" />
              )}
              <span>Ulangi AI</span>
            </Button>
          )}
        </div>

        {/* Mobile Model Switcher */}
        {isMobileView && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#606F86] dark:text-[#94A3B8]">
              Model 9Router:
            </span>
            <button
              type="button"
              disabled={isRegrading}
              onClick={() => void handleTriggerRegrade("gemini")}
              className="h-8 cursor-pointer rounded border border-[#DCE4EE] bg-white px-2 font-mono text-[11px] text-[#334155] hover:border-[#3288C8] hover:text-[#0B5AA2] disabled:opacity-50 dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8]"
            >
              Gemini Vision
            </button>
            <button
              type="button"
              disabled={isRegrading}
              onClick={() => void handleTriggerRegrade("openai")}
              className="h-8 cursor-pointer rounded border border-[#DCE4EE] bg-white px-2 font-mono text-[11px] text-[#334155] hover:border-[#3288C8] hover:text-[#0B5AA2] disabled:opacity-50 dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:border-[#38BDF8] dark:hover:text-[#38BDF8]"
            >
              GPT Vision
            </button>
          </div>
        )}

        {activeAiBreakdown?.lecturer_summary ? (
          <p className="text-xs leading-5 text-[#334155] dark:text-[#CBD5E1]">
            {activeAiBreakdown.lecturer_summary}
          </p>
        ) : activeSubmission.status === "grading" ? (
          <p className="flex items-center gap-2 text-xs text-[#0B5AA2] dark:text-[#38BDF8]">
            <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
            <span>
              Evaluasi otomatis sedang diproses di latar belakang via 9Router
              Vision.
            </span>
          </p>
        ) : (
          <p className="text-xs leading-5 text-[#606F86] dark:text-[#94A3B8]">
            Belum ada draf ringkasan otomatis. Klik{" "}
            <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
              Analisis Ulang
            </span>{" "}
            atau masukkan skor manual per nomor soal di bawah ini.
          </p>
        )}

        {(isRegrading || activeSubmission.status === "grading") && (
          <ShimmerBar />
        )}

        {/* Evaluation Failure Notice (e.g. Local 9Router Offline) */}
        {(activeSubmission.status === "ai_failed" ||
          activeSubmission.ai_error_message) && (
          <div
            role="alert"
            className="mt-1 flex flex-col gap-2 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {activeSubmission.ai_error_message ||
                  "Jembatan lokal 9Router tidak merespons. Pastikan 9Router aktif lalu ulangi, atau isi skor manual."}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRegrading}
                onClick={() => void handleTriggerRegrade("gemini")}
              >
                Coba Gemini
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRegrading}
                onClick={() => void handleTriggerRegrade("openai")}
              >
                Coba GPT
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Flat Divide-Y Rubric Rows (Zero Stacked Cards — Gradescope/Linear standard) */}
      <div className="divide-y divide-[#DCE4EE] bg-white dark:divide-[#1E293B] dark:bg-[#111827]">
        {activeDraft.questions.map((question) => {
          const qClarity = getClarityBadgeProps(question.clarity_flag);
          const inputId = `${isMobileView ? "m3" : "d5"}-score-${activeSubmission.id}-${question.question_number}`;
          const reasonId = `${isMobileView ? "m3" : "d5"}-reason-${activeSubmission.id}-${question.question_number}`;

          return (
            <section
              key={question.question_number}
              className="flex flex-col gap-3 p-5"
            >
              {/* Stitch D5: Aligned Question Header + Monospace Stepper */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                      Soal {question.question_number}
                    </span>
                    {question.clarity_flag && (
                      <Badge variant={qClarity.variant} className="text-[11px]">
                        {qClarity.label}
                      </Badge>
                    )}
                  </div>
                  {question.topic && (
                    <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
                      {question.topic}
                    </span>
                  )}
                </div>

                {/* Precision +/- Stepper & Monospace Input */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Kurangi skor Soal ${question.question_number}`}
                    onClick={() =>
                      adjustQuestionScore(question.question_number, -1)
                    }
                    className={cn(
                      "flex cursor-pointer items-center justify-center rounded-lg border border-[#DCE4EE] bg-white font-mono text-sm font-bold text-[#334155] transition-all duration-150 hover:border-[#CBD5E1] hover:bg-[#EEF2F7] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#162032] dark:text-[#E2E8F0] dark:hover:border-[#475569] dark:hover:bg-[#1E293B]",
                      isMobileView ? "h-11 w-11 text-base" : "h-8 w-8"
                    )}
                  >
                    −
                  </button>
                  <input
                    id={inputId}
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    max={question.max_points}
                    value={question.awarded_points}
                    aria-label={`Nilai angka Soal ${question.question_number}`}
                    onChange={(e) => {
                      const parsed =
                        e.target.value === "" ? 0 : Number(e.target.value);
                      updateQuestionScore(question.question_number, parsed);
                    }}
                    className={cn(
                      "rounded-lg border border-[#CBD5E1] bg-white text-center font-mono text-sm font-bold tabular-nums text-[#111827] transition-[border-color,box-shadow] duration-150 focus:border-[#3288C8] focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8]",
                      isMobileView ? "h-11 w-14" : "h-8 w-14"
                    )}
                  />
                  <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                    / {question.max_points}
                  </span>
                  <button
                    type="button"
                    aria-label={`Tambah skor Soal ${question.question_number}`}
                    onClick={() =>
                      adjustQuestionScore(question.question_number, 1)
                    }
                    className={cn(
                      "flex cursor-pointer items-center justify-center rounded-lg border border-[#DCE4EE] bg-white font-mono text-sm font-bold text-[#334155] transition-all duration-150 hover:border-[#CBD5E1] hover:bg-[#EEF2F7] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#162032] dark:text-[#E2E8F0] dark:hover:border-[#475569] dark:hover:bg-[#1E293B]",
                      isMobileView ? "h-11 w-11 text-base" : "h-8 w-8"
                    )}
                  >
                    +
                  </button>
                </div>
              </div>

              <AnimatedProgressBar
                value={question.awarded_points}
                max={question.max_points}
                tone="auto"
              />

              {/* Editable Student Reasoning */}
              <label htmlFor={reasonId} className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                  Alasan Penilaian untuk Mahasiswa
                </span>
                <textarea
                  id={reasonId}
                  rows={3}
                  value={question.reasoning_for_student}
                  onChange={(e) =>
                    updateQuestionReasoning(
                      question.question_number,
                      e.target.value
                    )
                  }
                  placeholder="Tuliskan umpan balik edukatif tanpa menyalin mentah kunci jawaban..."
                  className="w-full rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-2 text-[13px] leading-relaxed text-[#111827] transition-colors hover:border-[#CBD5E1] focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:border-[#475569] dark:focus:border-[#38BDF8] dark:focus:bg-[#162032]"
                />
              </label>

              {/* Stitch D5: Quiet Bordered Internal Lecturer Note (Private) */}
              <div className="flex items-start gap-2 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-2 text-xs leading-5 text-[#334155] dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                <FilePenLine
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  <strong className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Catatan Dosen:
                  </strong>{" "}
                  {question.internal_note_for_lecturer}
                </span>
              </div>
            </section>
          );
        })}

        {/* Optional General Lecturer Note Row */}
        <section className="flex flex-col gap-1.5 px-4 py-4">
          <label
            htmlFor={`${isMobileView ? "m3" : "d5"}-lecturer-note-${activeSubmission.id}`}
            className="text-xs font-medium text-[#334155] dark:text-[#CBD5E1]"
          >
            Catatan Umum Dosen (Opsional — tampil di rapor mahasiswa)
          </label>
          <textarea
            id={`${isMobileView ? "m3" : "d5"}-lecturer-note-${activeSubmission.id}`}
            rows={2}
            value={activeDraft.lecturerNote}
            onChange={(e) => updateLecturerNote(e.target.value)}
            placeholder="Contoh: Formulasi model sudah rapi, tingkatkan ketelitian pada iterasi pivot kedua."
            className="w-full rounded-md border border-[#CBD5E1] bg-[#F4F7FA]/50 px-2.5 py-2 text-[13px] leading-relaxed text-[#111827] placeholder:text-[#606F86]/75 focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#38BDF8] dark:focus:bg-[#162032]"
          />
        </section>
      </div>
    </div>
  );

  const activeDocMeta =
    desktopDocTab === "submission"
      ? {
          filename: extractFileNameFromPath(
            activeSubmission.submission_pdf_path
          ),
          meta: `${formatCompactBytes(activeSubmission.file_size_bytes) ? `${formatCompactBytes(activeSubmission.file_size_bytes)} • ` : ""}Diunggah Mahasiswa`,
          url: activeItem.signedSubmissionUrl,
        }
      : desktopDocTab === "answer_key"
        ? {
            filename: extractFileNameFromPath(assignment.answer_key_pdf_path),
            meta: "Diunggah Dosen (Privat)",
            url: answerKeySignedUrl,
          }
        : {
            filename: extractFileNameFromPath(assignment.question_pdf_path),
            meta: "Diunggah Dosen",
            url: questionSignedUrl,
          };

  // =========================================================================
  // DESKTOP LAYOUT (>= 1024px — Stitch D5 Split-Screen Workspace)
  // =========================================================================
  if (isDesktopLg) {
    return (
      <div className="animate-iee-fade-in hidden lg:flex h-dvh w-full bg-[#F4F7FA] text-[#111827] flex-col overflow-hidden dark:bg-[#0B1120] dark:text-[#F1F5F9]">
        {/* Stitch D5: Sticky Precision Top Bar (h-14) */}
        <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#DCE4EE] bg-white px-5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
          {/* Left: Back to Roster + Assignment Context */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={returnToRoster}
              aria-label="Kembali ke Daftar Mahasiswa"
              className="group inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white px-2.5 text-xs font-semibold text-[#334155] transition-all duration-150 hover:bg-[#EEF2F7] hover:text-[#0B5AA2] active:scale-[0.97] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] dark:hover:text-[#38BDF8]"
            >
              <ArrowLeft
                className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span className="hidden xl:inline">Daftar Mahasiswa</span>
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="truncate text-[15px] font-bold text-[#111827] dark:text-[#F1F5F9]">
                {assignment.title}
              </span>
              <span className="shrink-0 rounded-[6px] bg-[#EAF4FB] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                {cls.course_code} • {cls.class_parallel}
              </span>
            </div>
          </div>

          {/* Center: Stitch D5 Compact Student Switcher with Initials Avatar */}
          <div className="relative flex items-center gap-1 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-1.5 py-1 dark:border-[#334155] dark:bg-[#0F172A]">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={goPrevStudent}
              aria-label="Mahasiswa sebelumnya"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#334155] transition-colors hover:bg-white hover:text-[#0B5AA2] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] dark:hover:text-[#38BDF8]"
            >
              <ChevronLeft
                className="h-[18px] w-[18px]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setStudentMenuOpen((prev) => !prev);
                setRegradeMenuOpen(false);
              }}
              aria-expanded={studentMenuOpen}
              className="flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2.5 transition-colors hover:bg-white dark:hover:bg-[#162032]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0B5AA2] text-[11px] font-bold text-white">
                {getStudentInitials(activeItem.studentName)}
              </span>
              <span className="max-w-[160px] truncate text-[13px] font-semibold text-[#111827] whitespace-nowrap dark:text-[#F1F5F9]">
                {activeItem.studentName}
              </span>
              <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                {activeItem.studentNim}
              </span>
              <span className="border-l border-[#DCE4EE] pl-2.5 font-mono text-xs tabular-nums text-[#334155] dark:border-[#334155] dark:text-[#CBD5E1]">
                {activeIndex + 1} / {items.length}
              </span>
              <ChevronDown
                className="h-3.5 w-3.5 text-[#606F86] dark:text-[#94A3B8]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              disabled={activeIndex >= items.length - 1}
              onClick={goNextStudent}
              aria-label="Mahasiswa berikutnya"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-[#334155] transition-colors hover:bg-white hover:text-[#0B5AA2] disabled:cursor-not-allowed disabled:opacity-35 dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] dark:hover:text-[#38BDF8]"
            >
              <ChevronRight
                className="h-[18px] w-[18px]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            {/* Quick-Jump Student Menu */}
            {studentMenuOpen && (
              <div className="absolute left-0 top-full z-40 mt-1.5 w-80 max-h-80 overflow-y-auto rounded-lg border border-[#DCE4EE] bg-white p-1.5 shadow-[0_4px_12px_rgba(17,24,39,0.08)] dark:border-[#334155] dark:bg-[#162032] dark:shadow-[0_12px_28px_rgba(2,6,23,0.65)]">
                <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wider text-[#606F86] dark:text-[#94A3B8]">
                  Pengumpulan ({items.length})
                </p>
                <div className="flex flex-col gap-0.5">
                  {items.map((item, idx) => {
                    const pill = getSubmissionStatusPill(
                      item.submission.status
                    );
                    const isCurrent = item.submission.id === activeSubmission.id;
                    return (
                      <button
                        key={item.submission.id}
                        type="button"
                        onClick={() => selectSubmissionById(item.submission.id)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors",
                          isCurrent
                            ? "bg-[#EAF4FB] text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]"
                            : "text-[#111827] hover:bg-[#F4F7FA] dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
                        )}
                      >
                        <div className="min-w-0 flex flex-col">
                          <span className="truncate text-xs font-medium">
                            {idx + 1}. {item.studentName}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                            {item.studentNim} · {item.submission.pdf_page_count}{" "}
                            Hal
                          </span>
                        </div>
                        <Badge
                          variant={pill.variant}
                          pulseDot={pill.pulseDot}
                          className="shrink-0"
                        >
                          {item.submission.status === "validated"
                            ? `${item.submission.final_score ?? 0}`
                            : pill.label}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Dot Status Pills, Re-Analyze Menu & Day-Night Capsule */}
          <div className="flex items-center gap-2 shrink-0">
            {activeSubmission.is_late ? (
              <Badge variant="gold">Terlambat</Badge>
            ) : (
              <Badge variant="success" className="hidden xl:inline-flex">
                Tepat Waktu
              </Badge>
            )}

            <Badge variant={statusPill.variant} pulseDot={statusPill.pulseDot}>
              {statusPill.label}
            </Badge>

            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isRegrading}
                onClick={() => {
                  setRegradeMenuOpen((prev) => !prev);
                  setStudentMenuOpen(false);
                }}
              >
                {isRegrading ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                <span>Analisis Ulang</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>

              {regradeMenuOpen && (
                <div className="absolute right-0 top-full z-40 mt-1.5 w-60 rounded-lg border border-[#DCE4EE] bg-white p-1 shadow-[0_4px_12px_rgba(17,24,39,0.08)] flex flex-col gap-0.5 dark:border-[#334155] dark:bg-[#162032] dark:shadow-[0_12px_28px_rgba(2,6,23,0.65)]">
                  <button
                    type="button"
                    onClick={() => void handleTriggerRegrade("gemini")}
                    className="flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#EAF4FB] hover:text-[#0B5AA2] dark:text-[#F1F5F9] dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]"
                  >
                    <span>Gemini Vision</span>
                    <span className="font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                      9Router
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTriggerRegrade("openai")}
                    className="flex w-full cursor-pointer items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#EAF4FB] hover:text-[#0B5AA2] dark:text-[#F1F5F9] dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]"
                  >
                    <span>GPT Vision</span>
                    <span className="font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                      9Router
                    </span>
                  </button>
                </div>
              )}
            </div>

            <DayNightThemeSwitch size="sm" />
          </div>
        </header>

        {/* Full-Height Resizable Split Workspace */}
        <div className="min-h-0 flex-1">
          <ResizablePanelGroup
            id={`grading-split-${assignment.id}`}
            orientation="horizontal"
            className="h-full w-full"
          >
            {/* LEFT PANEL (Default 55%): Stitch #E4ECF4 Anti-Glare PDF Stage */}
            <ResizablePanel
              id="pdf-stage"
              defaultSize="55%"
              minSize="32%"
              className="flex flex-col bg-[#E4ECF4] dark:bg-[#0F172A]"
            >
              {/* Stitch D5: Single-Line White Document Switcher Toolbar */}
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#DCE4EE] bg-white px-4 py-2 dark:border-[#1E293B] dark:bg-[#111827]">
                <div
                  role="tablist"
                  aria-label="Pilih file dokumen"
                  className="flex min-w-0 items-center gap-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={desktopDocTab === "submission"}
                    onClick={() => setDesktopDocTab("submission")}
                    className={cn(
                      "cursor-pointer rounded-[6px] px-2.5 py-1.5 text-xs transition-colors duration-state-change whitespace-nowrap",
                      desktopDocTab === "submission"
                        ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]"
                        : "font-medium text-[#334155] hover:bg-[#EEF2F7] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                    )}
                  >
                    Jawaban File ({activeSubmission.pdf_page_count} Hal)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={desktopDocTab === "answer_key"}
                    onClick={() => setDesktopDocTab("answer_key")}
                    className={cn(
                      "cursor-pointer rounded-[6px] px-2.5 py-1.5 text-xs transition-colors duration-state-change whitespace-nowrap",
                      desktopDocTab === "answer_key"
                        ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]"
                        : "font-medium text-[#334155] hover:bg-[#EEF2F7] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                    )}
                  >
                    Kunci File
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={desktopDocTab === "question"}
                    onClick={() => setDesktopDocTab("question")}
                    className={cn(
                      "cursor-pointer rounded-[6px] px-2.5 py-1.5 text-xs transition-colors duration-state-change whitespace-nowrap",
                      desktopDocTab === "question"
                        ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]"
                        : "font-medium text-[#334155] hover:bg-[#EEF2F7] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                    )}
                  >
                    Soal File
                  </button>
                </div>

                <span className="hidden xl:inline font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                  {validatedCount}/{items.length} Tervalidasi
                </span>
              </div>

              {/* Stitch D5: Active File Metadata Strip */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#DCE4EE] bg-white/80 px-4 py-1.5 dark:border-[#1E293B] dark:bg-[#111827]/90">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText
                    className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate font-mono text-xs font-medium text-[#111827] dark:text-[#F1F5F9]">
                    {activeDocMeta.filename}
                  </span>
                  <span className="shrink-0 text-xs text-[#606F86] dark:text-[#94A3B8]">
                    • {activeDocMeta.meta}
                  </span>
                </div>
                {activeDocMeta.url && (
                  <a
                    href={activeDocMeta.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0B5AA2] hover:underline dark:text-[#38BDF8]"
                  >
                    <ExternalLink
                      className="h-3.5 w-3.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Buka File</span>
                  </a>
                )}
              </div>

              {/* Keep-Mounted PDF Viewers */}
              <div className="min-h-0 flex-1 p-2.5">
                <div
                  className={cn(
                    "h-full w-full",
                    desktopDocTab === "submission" ? "flex" : "hidden"
                  )}
                >
                  {activeItem.signedSubmissionUrl ? (
                    <ResponsivePdfViewer
                      fileUrl={activeItem.signedSubmissionUrl}
                      title={`Jawaban ${activeItem.studentName}`}
                      initialPage={pdfPagesByKey[submissionDocKey] ?? 1}
                      onPageChange={(p) => recordPdfPage(submissionDocKey, p)}
                      className="h-full"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-lg border border-[#DCE4EE] bg-white p-6 text-xs text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
                      Tautan pratinjau file jawaban mahasiswa belum tersedia.
                    </div>
                  )}
                </div>

                <div
                  className={cn(
                    "h-full w-full",
                    desktopDocTab === "answer_key" ? "flex" : "hidden"
                  )}
                >
                  {answerKeySignedUrl ? (
                    <ResponsivePdfViewer
                      fileUrl={answerKeySignedUrl}
                      title={`Kunci Jawaban — ${assignment.title}`}
                      initialPage={pdfPagesByKey[answerKeyDocKey] ?? 1}
                      onPageChange={(p) => recordPdfPage(answerKeyDocKey, p)}
                      className="h-full"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-lg border border-[#DCE4EE] bg-white p-6 text-xs text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
                      Tautan pratinjau file kunci jawaban belum tersedia.
                    </div>
                  )}
                </div>

                <div
                  className={cn(
                    "h-full w-full",
                    desktopDocTab === "question" ? "flex" : "hidden"
                  )}
                >
                  {questionSignedUrl ? (
                    <ResponsivePdfViewer
                      fileUrl={questionSignedUrl}
                      title={`Soal Tugas — ${assignment.title}`}
                      initialPage={pdfPagesByKey[questionDocKey] ?? 1}
                      onPageChange={(p) => recordPdfPage(questionDocKey, p)}
                      className="h-full"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center rounded-lg border border-[#DCE4EE] bg-white p-6 text-xs text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
                      Tautan pratinjau file soal tugas belum tersedia.
                    </div>
                  )}
                </div>
              </div>
            </ResizablePanel>

            <ResizableHandle withHandle />

            {/* RIGHT PANEL (Default 45%): Rubric & Score Validation Editor */}
            <ResizablePanel
              id="grading-editor"
              defaultSize="45%"
              minSize="32%"
              className="flex flex-col bg-white dark:bg-[#111827]"
            >
              <div className="min-h-0 flex-1 overflow-y-auto">
                {renderGradingEditorContent(false)}
              </div>

              {/* Stitch D5: Sticky Bottom Validation Bar */}
              <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[#DCE4EE] bg-white px-5 py-3.5 shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-semibold text-[#606F86] dark:text-[#94A3B8]">
                    Skor Akhir
                    {activeDraft.dirty ? " *" : ""}
                  </span>
                  <span className="font-mono text-[22px] font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                    <AnimatedScore value={liveTotalScore} durationMs={260} /> /{" "}
                    {assignment.max_score}
                  </span>
                </div>

                <Button
                  type="button"
                  disabled={isValidating || isRegrading}
                  onClick={() => void handleValidateAndPublish()}
                  className="min-h-[44px] gap-2 px-5"
                >
                  {isValidating ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 aria-hidden="true" />
                      <span>
                        {activeSubmission.status === "validated"
                          ? "Perbarui Validasi"
                          : "Validasi & Publikasikan"}
                      </span>
                      <kbd className="hidden xl:inline rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/95">
                        Ctrl+↵
                      </kbd>
                    </>
                  )}
                </Button>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MOBILE LAYOUT (< 1024px — M3 Sticky 3-Tab Keep-Mounted + Thumb Footer)
  // =========================================================================
  return (
    <div className="min-h-dvh w-full bg-[#F4F7FA] text-[#111827] flex flex-col overflow-x-hidden dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* Compact Back-to-Roster Strip */}
      <div className="flex h-11 items-center justify-between gap-2 border-b border-[#DCE4EE] bg-white px-3 dark:border-[#1E293B] dark:bg-[#111827]">
        <button
          type="button"
          onClick={returnToRoster}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0B5AA2] dark:text-[#38BDF8]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span className="max-w-[180px] truncate">Daftar Mahasiswa</span>
        </button>
        <div className="flex items-center gap-2">
          <span className="rounded bg-[#EEF2F7] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]">
            {activeIndex + 1} / {items.length}
          </span>
          <DayNightThemeSwitch size="sm" />
        </div>
      </div>

      {/* Compact Student Prev/Next Header */}
      <header className="flex items-center justify-between gap-2 border-b border-[#DCE4EE] bg-white px-3 py-2 dark:border-[#1E293B] dark:bg-[#111827]">
        <button
          type="button"
          disabled={activeIndex <= 0}
          onClick={goPrevStudent}
          aria-label="Mahasiswa sebelumnya"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#DCE4EE] text-[#606F86] hover:bg-[#F4F7FA] disabled:opacity-35 dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-col items-center text-center">
          <span className="max-w-[210px] truncate text-[13px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
            {activeItem.studentName}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
            <span className="font-mono text-[11px] tabular-nums text-[#606F86] dark:text-[#94A3B8]">
              {activeItem.studentNim}
            </span>
            {activeSubmission.is_late ? (
              <Badge variant="gold">Terlambat</Badge>
            ) : (
              <Badge variant="success">Tepat Waktu</Badge>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={activeIndex >= items.length - 1}
          onClick={goNextStudent}
          aria-label="Mahasiswa berikutnya"
          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#DCE4EE] text-[#606F86] hover:bg-[#F4F7FA] disabled:opacity-35 dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
        >
          <ChevronRight
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
      </header>

      {/* Sticky 3-Tab Segmented Bar (Keep-Mounted) */}
      <div className="sticky top-0 z-30 border-b border-[#DCE4EE] bg-white px-3 py-2 dark:border-[#1E293B] dark:bg-[#111827]">
        <div
          role="tablist"
          aria-label="Navigasi Validasi Mobile"
          className="grid grid-cols-3 rounded-md border border-[#DCE4EE] bg-[#EEF2F7] p-0.5 dark:border-[#334155] dark:bg-[#0F172A]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "jawaban"}
            onClick={() => setMobileTab("jawaban")}
            className={cn(
              "min-h-[40px] cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
              mobileTab === "jawaban"
                ? "bg-white text-[#0B5AA2] shadow-[0_1px_2px_rgba(17,24,39,0.06)] dark:bg-[#1E293B] dark:text-[#38BDF8]"
                : "text-[#606F86] dark:text-[#94A3B8]"
            )}
          >
            File Jawaban
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "kunci"}
            onClick={() => setMobileTab("kunci")}
            className={cn(
              "min-h-[40px] cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
              mobileTab === "kunci"
                ? "bg-white text-[#0B5AA2] shadow-[0_1px_2px_rgba(17,24,39,0.06)] dark:bg-[#1E293B] dark:text-[#38BDF8]"
                : "text-[#606F86] dark:text-[#94A3B8]"
            )}
          >
            Kunci
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === "skor_ai"}
            onClick={() => setMobileTab("skor_ai")}
            className={cn(
              "min-h-[40px] cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
              mobileTab === "skor_ai"
                ? "bg-white text-[#0B5AA2] shadow-[0_1px_2px_rgba(17,24,39,0.06)] dark:bg-[#1E293B] dark:text-[#38BDF8]"
                : "text-[#606F86] dark:text-[#94A3B8]"
            )}
          >
            Draf Skor
          </button>
        </div>
      </div>

      {/* KEEP-MOUNTED TAB PANELS */}
      <main className="flex-1 flex flex-col">
        {/* Mobile Tab 1: Jawaban PDF */}
        <section
          role="tabpanel"
          aria-hidden={mobileTab !== "jawaban"}
          className={cn(
            "flex-1 flex-col p-3 pb-24",
            mobileTab === "jawaban" ? "flex" : "hidden"
          )}
        >
          {activeItem.signedSubmissionUrl ? (
            <div className="h-[calc(100dvh-230px)] min-h-[320px]">
              <ResponsivePdfViewer
                fileUrl={activeItem.signedSubmissionUrl}
                title={`Jawaban ${activeItem.studentName}`}
                initialPage={pdfPagesByKey[submissionDocKey] ?? 1}
                onPageChange={(p) => recordPdfPage(submissionDocKey, p)}
                className="h-full"
              />
            </div>
          ) : (
            <div className="rounded-lg border border-[#DCE4EE] bg-white p-6 text-center text-xs text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
              File jawaban mahasiswa belum tersedia.
            </div>
          )}
        </section>

        {/* Mobile Tab 2: Kunci & Soal */}
        <section
          role="tabpanel"
          aria-hidden={mobileTab !== "kunci"}
          className={cn(
            "flex-1 flex-col gap-2.5 p-3 pb-24",
            mobileTab === "kunci" ? "flex" : "hidden"
          )}
        >
          <div className="grid grid-cols-2 rounded-md border border-[#DCE4EE] bg-[#EEF2F7] p-0.5 dark:border-[#334155] dark:bg-[#0F172A]">
            <button
              type="button"
              onClick={() => setMobileShowQuestionInKunci(false)}
              className={cn(
                "min-h-[38px] cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
                !mobileShowQuestionInKunci
                  ? "bg-white text-[#7A5D13] shadow-[0_1px_2px_rgba(17,24,39,0.06)] dark:bg-[#1E293B] dark:text-[#FBBF24]"
                  : "text-[#606F86] dark:text-[#94A3B8]"
              )}
            >
              Kunci Jawaban
            </button>
            <button
              type="button"
              onClick={() => setMobileShowQuestionInKunci(true)}
              className={cn(
                "min-h-[38px] cursor-pointer rounded-[4px] text-xs font-medium transition-colors",
                mobileShowQuestionInKunci
                  ? "bg-white text-[#0B5AA2] shadow-[0_1px_2px_rgba(17,24,39,0.06)] dark:bg-[#1E293B] dark:text-[#38BDF8]"
                  : "text-[#606F86] dark:text-[#94A3B8]"
              )}
            >
              Soal Tugas
            </button>
          </div>

          <div
            className={cn(
              "h-[calc(100dvh-276px)] min-h-[300px]",
              !mobileShowQuestionInKunci ? "block" : "hidden"
            )}
          >
            {answerKeySignedUrl ? (
              <ResponsivePdfViewer
                fileUrl={answerKeySignedUrl}
                title={`Kunci Jawaban — ${assignment.title}`}
                initialPage={pdfPagesByKey[answerKeyDocKey] ?? 1}
                onPageChange={(p) => recordPdfPage(answerKeyDocKey, p)}
                className="h-full"
              />
            ) : (
              <div className="rounded-lg border border-[#DCE4EE] bg-white p-6 text-center text-xs text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
                File kunci jawaban belum tersedia.
              </div>
            )}
          </div>

          <div
            className={cn(
              "h-[calc(100dvh-276px)] min-h-[300px]",
              mobileShowQuestionInKunci ? "block" : "hidden"
            )}
          >
            {questionSignedUrl ? (
              <ResponsivePdfViewer
                fileUrl={questionSignedUrl}
                title={`Soal Tugas — ${assignment.title}`}
                initialPage={pdfPagesByKey[questionDocKey] ?? 1}
                onPageChange={(p) => recordPdfPage(questionDocKey, p)}
                className="h-full"
              />
            ) : (
              <div className="rounded-lg border border-[#DCE4EE] bg-white p-6 text-center text-xs text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
                File soal tugas belum tersedia.
              </div>
            )}
          </div>
        </section>

        {/* Mobile Tab 3: Draf Skor Editor */}
        <section
          role="tabpanel"
          aria-hidden={mobileTab !== "skor_ai"}
          className={cn(
            "flex-1 flex-col bg-white dark:bg-[#111827]",
            mobileTab === "skor_ai" ? "flex" : "hidden"
          )}
        >
          {renderGradingEditorContent(true)}
        </section>
      </main>

      {/* Thumb-Zone Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-between gap-3 border-t border-[#DCE4EE] bg-white px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-2px_10px_rgba(17,24,39,0.05)] dark:border-[#1E293B] dark:bg-[#111827] dark:shadow-[0_-4px_16px_rgba(2,6,23,0.55)]">
        <div className="flex flex-col">
          <span className="text-[11px] font-medium text-[#606F86] dark:text-[#94A3B8]">
            Total Skor
          </span>
          <span className="font-mono text-base font-semibold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
            <AnimatedScore value={liveTotalScore} durationMs={260} /> /{" "}
            {assignment.max_score}
          </span>
        </div>

        <Button
          type="button"
          disabled={isValidating || isRegrading}
          onClick={() => void handleValidateAndPublish()}
        >
          {isValidating ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              <span>Menyimpan...</span>
            </>
          ) : (
            <>
              <Check aria-hidden="true" />
              <span>Validasi Nilai</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
