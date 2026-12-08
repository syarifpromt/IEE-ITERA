"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  Eye,
  FileUp,
  Loader2,
  Plus,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { ClassMembersTab } from "@/components/classroom/ClassMembersTab";
import { CopyJoinCodeChip } from "@/components/classroom/CopyJoinCodeChip";
import { ShareClassQrButton } from "@/components/classroom/ShareClassQrModal";
import { ResponsivePdfViewer } from "@/components/pdf/ResponsivePdfViewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AnimatedProgressBar } from "@/components/ui/motion-primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  createCourseMaterialAction,
  createLecturerStorageUploadTokenAction,
  deleteCourseMaterialAction,
} from "@/app/dosen/actions";
import { formatTeachingTeamSummary } from "@/lib/classroom/team-teaching";
import {
  slugifyPdfFileName,
  validatePdfFile,
  type PdfValidationResult,
} from "@/lib/pdf/validate-pdf-client";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  ClassRow,
  ClassStudentRosterItem,
  ClassTeachingLecturerItem,
  CourseMaterialRow,
  ProdiLecturerOption,
  QuestionWeight,
  StudentSafeAssignmentRow,
  StudentSafeSubmissionRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface MaterialWithUrl extends CourseMaterialRow {
  signedUrl: string | null;
  uploadedByName?: string | null;
}

export interface LecturerAssignmentCardData {
  id: string;
  class_id: string;
  title: string;
  instructions: string | null;
  question_weights: QuestionWeight[];
  max_score: number;
  preferred_ai_provider: "gemini" | "openai";
  due_date: string;
  allow_late_submission: boolean;
  submittedCount: number;
  aiGradedCount: number;
  aiFailedCount?: number;
  gradingCount: number;
  validatedCount: number;
  averageFinalScore: number | null;
}

export interface StudentAssignmentCardData {
  assignment: StudentSafeAssignmentRow;
  submission: StudentSafeSubmissionRow | null;
}

export interface SwitcherClassOption {
  id: string;
  course_code: string;
  course_name: string;
  class_parallel: string;
  href: string;
}

export interface ClassroomTabsViewD3Props {
  role: "dosen" | "mahasiswa";
  cls: ClassRow;
  lecturerName: string;
  studentCount: number;
  initialMaterials: MaterialWithUrl[];
  lecturerAssignments?: LecturerAssignmentCardData[];
  studentAssignments?: StudentAssignmentCardData[];
  switcherClasses?: SwitcherClassOption[];
  serverNowMs?: number;
  currentUserId?: string;
  initialTeachingLecturers?: ClassTeachingLecturerItem[];
  initialStudentRoster?: ClassStudentRosterItem[];
  canManageDestructiveActions?: boolean;
  availableProdiLecturers?: ProdiLecturerOption[];
}

function formatDeadlineWib(iso: string): string {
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

export function ClassroomTabsViewD3({
  role,
  cls,
  lecturerName,
  studentCount,
  initialMaterials,
  lecturerAssignments = [],
  studentAssignments = [],
  switcherClasses = [],
  serverNowMs = 0,
  currentUserId = "",
  initialTeachingLecturers = [],
  initialStudentRoster = [],
  canManageDestructiveActions = true,
  availableProdiLecturers = [],
}: ClassroomTabsViewD3Props) {
  const router = useRouter();
  const isDosen = role === "dosen";
  const [activeTab, setActiveTab] = React.useState<
    "materi" | "tugas" | "anggota"
  >("tugas");
  const [materials, setMaterials] =
    React.useState<MaterialWithUrl[]>(initialMaterials);
  const [teachingLecturers, setTeachingLecturers] = React.useState<
    ClassTeachingLecturerItem[]
  >(initialTeachingLecturers);
  const [studentRoster, setStudentRoster] = React.useState<
    ClassStudentRosterItem[]
  >(initialStudentRoster);
  const [previewMaterial, setPreviewMaterial] =
    React.useState<MaterialWithUrl | null>(null);

  const liveStudentCount =
    initialStudentRoster.length > 0 || studentRoster.length > 0
      ? studentRoster.length
      : studentCount;

  const liveLecturerLabel = React.useMemo(
    () =>
      teachingLecturers.length > 0
        ? formatTeachingTeamSummary(teachingLecturers.map((t) => t.full_name))
        : lecturerName,
    [teachingLecturers, lecturerName]
  );

  const totalPeopleCount =
    Math.max(teachingLecturers.length, 1) + liveStudentCount;

  // Lecturer Material Upload Modal state
  const [uploadModalOpen, setUploadModalOpen] = React.useState(false);
  const [meetingNumber, setMeetingNumber] = React.useState("1");
  const [materialTitle, setMaterialTitle] = React.useState("");
  const [materialDesc, setMaterialDesc] = React.useState("");
  const [selectedPdf, setSelectedPdf] = React.useState<File | null>(null);
  const [pdfCheck, setPdfCheck] = React.useState<PdfValidationResult | null>(
    null
  );
  const [isUploading, setIsUploading] = React.useState(false);
  const [deletingMaterialId, setDeletingMaterialId] = React.useState<
    string | null
  >(null);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const assignmentCount = isDosen
    ? lecturerAssignments.length
    : studentAssignments.length;

  const totalPendingAiDrafts = React.useMemo(
    () =>
      lecturerAssignments.reduce(
        (sum, asg) => sum + asg.aiGradedCount + asg.gradingCount,
        0
      ),
    [lecturerAssignments]
  );

  const handleSelectMaterialPdf = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedPdf(null);
    setPdfCheck(null);
    if (!file) return;

    const result = await validatePdfFile(file, {
      maxSizeMb: 10,
      maxPages: null,
    });
    setPdfCheck(result);
    if (result.valid) {
      setSelectedPdf(file);
    }
  };

  const handleUploadMaterial = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedPdf || !pdfCheck?.valid) return;

    setIsUploading(true);
    setBanner(null);

    try {
      const supabase = createBrowserSupabaseClient();
      const safeName = slugifyPdfFileName(selectedPdf.name, "modul");
      const storagePath = `${cls.id}/materi/${Date.now()}-${safeName}`;

      const tokenRes = await createLecturerStorageUploadTokenAction({
        bucket: "class-materials",
        class_id: cls.id,
        storage_path: storagePath,
      });

      const { error: uploadErr } =
        tokenRes.ok && tokenRes.data?.token
          ? await supabase.storage
              .from("class-materials")
              .uploadToSignedUrl(storagePath, tokenRes.data.token, selectedPdf, {
                contentType: "application/pdf",
                upsert: false,
              })
          : await supabase.storage
              .from("class-materials")
              .upload(storagePath, selectedPdf, {
                contentType: "application/pdf",
                upsert: false,
              });

      if (uploadErr) {
        setBanner({
          type: "error",
          text: `Gagal mengunggah file modul: ${uploadErr.message}`,
        });
        return;
      }

      const result = await createCourseMaterialAction({
        class_id: cls.id,
        meeting_number: Number(meetingNumber),
        title: materialTitle,
        description: materialDesc,
        file_pdf_path: storagePath,
      });

      if (!result.ok || !result.data) {
        await supabase.storage.from("class-materials").remove([storagePath]);
        setBanner({ type: "error", text: result.message });
        return;
      }

      setMaterials((prev) =>
        [...prev, result.data!].sort(
          (a, b) => (a.meeting_number ?? 99) - (b.meeting_number ?? 99)
        )
      );
      setMaterialTitle("");
      setMaterialDesc("");
      setSelectedPdf(null);
      setPdfCheck(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploadModalOpen(false);
      setActiveTab("materi");
      setBanner({ type: "success", text: result.message });
    } catch (err) {
      setBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengunggah materi perkuliahan.",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteMaterial = async (mat: MaterialWithUrl) => {
    const confirmed = window.confirm(
      `Hapus materi "${mat.title}" beserta file lampirannya?`
    );
    if (!confirmed) return;

    setDeletingMaterialId(mat.id);
    setBanner(null);
    try {
      const result = await deleteCourseMaterialAction(
        cls.id,
        mat.id,
        mat.file_pdf_path
      );
      if (!result.ok) {
        setBanner({ type: "error", text: result.message });
        return;
      }
      setMaterials((prev) => prev.filter((item) => item.id !== mat.id));
      setBanner({ type: "success", text: result.message });
    } finally {
      setDeletingMaterialId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Stitch D3: Top Breadcrumb & Multi-Class Switcher Bar */}
      <div className="hidden sm:flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-[13px] text-[#606F86] dark:text-[#94A3B8]"
        >
          <Link
            href={isDosen ? "/dosen" : "/mahasiswa"}
            className="font-medium transition-colors hover:text-[#0B5AA2] dark:hover:text-[#38BDF8]"
          >
            Kelas Saya
          </Link>
          <ChevronRight
            className="h-4 w-4 text-[#CBD5E1] dark:text-[#475569]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          {switcherClasses.length > 1 ? (
            <select
              aria-label="Pilih kelas"
              value={cls.id}
              onChange={(e) => {
                const target = switcherClasses.find(
                  (c) => c.id === e.target.value
                );
                if (target) router.push(target.href);
              }}
              className="min-h-9 cursor-pointer rounded-lg border border-[#DCE4EE] bg-white pl-3 pr-8 py-1 text-[13px] font-semibold text-[#111827] focus:border-[#3288C8] focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#111827] dark:text-[#F1F5F9] dark:[color-scheme:dark]"
            >
              {switcherClasses.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.course_code} — {opt.course_name} ({opt.class_parallel})
                </option>
              ))}
            </select>
          ) : (
            <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
              <span className="font-mono text-[#0B5AA2] dark:text-[#38BDF8]">
                {cls.course_code}
              </span>{" "}
              — {cls.course_name} ({cls.class_parallel})
            </span>
          )}
        </nav>

        {isDosen && (
          <Link
            href="/dosen"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] transition-colors duration-state-change hover:bg-[#EEF2F7] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9] dark:hover:bg-[#1E293B]"
          >
            <PlusCircle
              className="h-4 w-4 text-[#0B5AA2] dark:text-[#38BDF8]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Kelola / Buat Kelas</span>
          </Link>
        )}
      </div>

      {/* Stitch D3: Cobalt Blueprint Course Banner + Structured Metadata Strip */}
      <section className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm dark:border-[#1E293B] dark:bg-[#111827]">
        <div className="relative overflow-hidden bg-[#0B5AA2] px-5 py-5 text-white sm:px-6 sm:py-6 dark:bg-gradient-to-r dark:from-[#0A2547] dark:via-[#0D325E] dark:to-[#091F3C]">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.07]"
          >
            <defs>
              <pattern
                id="stitch-d3-grid"
                width="28"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 28 0 L 0 0 0 28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#stitch-d3-grid)" />
          </svg>
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-white">
                  {cls.course_code}
                </span>
                <span className="rounded-lg border border-white/25 bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                  Kelas {cls.class_parallel}
                </span>
                <span className="text-xs text-white/90">
                  • Teknik Industri ITERA
                </span>
              </div>
              <h1 className="text-xl sm:text-[26px] font-bold tracking-tight text-white">
                {cls.course_name} — Kelas {cls.class_parallel}
              </h1>
            </div>

            {isDosen && (
              <div className="flex flex-wrap items-center gap-2">
                <CopyJoinCodeChip joinCode={cls.join_code} />
                <ShareClassQrButton
                  cls={{ ...cls, lecturerName: liveLecturerLabel }}
                  variant="banner"
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 divide-y divide-[#DCE4EE] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0 dark:divide-[#1E293B] dark:bg-[#111827]">
          <div className="flex flex-col gap-0.5 px-5 py-3.5 sm:px-6">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              Tahun Akademik
            </span>
            <span className="font-mono text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
              {cls.academic_year}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("anggota")}
            className="flex cursor-pointer flex-col gap-0.5 px-5 py-3.5 text-left transition-colors hover:bg-[#F4F7FA] sm:px-6 dark:hover:bg-[#162032]"
          >
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              {isDosen ? "Tim Dosen & Peserta" : "Tim Dosen Pengampu"}
            </span>
            <span className="truncate text-sm font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
              {isDosen ? (
                <>
                  <span className="font-mono tabular-nums">
                    {Math.max(teachingLecturers.length, 1)}
                  </span>{" "}
                  Dosen •{" "}
                  <span className="font-mono tabular-nums">
                    {liveStudentCount}
                  </span>{" "}
                  Mahasiswa
                </>
              ) : (
                liveLecturerLabel
              )}
            </span>
          </button>
          <div className="flex flex-col gap-0.5 px-5 py-3.5 sm:px-6">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              Materi &amp; Modul
            </span>
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
              <span className="font-mono tabular-nums">{materials.length}</span>{" "}
              File Modul
            </span>
          </div>
          <div className="flex flex-col gap-0.5 px-5 py-3.5 sm:px-6">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              {isDosen ? "Antrean Evaluasi AI" : "Tugas Kelas"}
            </span>
            {isDosen ? (
              totalPendingAiDrafts > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                  <span className="h-2 w-2 rounded-full bg-[#3288C8] dark:bg-[#38BDF8]" />
                  <span>
                    <span className="font-mono tabular-nums">
                      {totalPendingAiDrafts}
                    </span>{" "}
                    Draf Menunggu Validasi
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#065F46] dark:text-[#34D399]">
                  <span className="h-2 w-2 rounded-full bg-[#059669] dark:bg-[#34D399]" />
                  <span>Semua Tervalidasi</span>
                </span>
              )
            ) : (
              <span className="text-sm font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                <span className="font-mono tabular-nums">
                  {assignmentCount}
                </span>{" "}
                Tugas Aktif
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Feedback Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-5",
            banner.type === "error"
              ? "animate-iee-shake border-[#C81E1E]/30 bg-[#FEF2F2] text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
              : "animate-iee-fade-up border-[#059669]/30 bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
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
              className="animate-iee-check-pop mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Precision Underline 2-Tab Bar + Contextual Single Primary Action */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCE4EE] dark:border-[#1E293B]">
        <div
          className="flex w-full sm:w-auto items-center gap-6 overflow-x-auto [scrollbar-width:none]"
          role="tablist"
          aria-label="Menu Ruang Kelas"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "materi"}
            onClick={() => setActiveTab("materi")}
            className={cn(
              "inline-flex shrink-0 min-h-[40px] md:min-h-0 cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors duration-state-change",
              activeTab === "materi"
                ? "border-[#0B5AA2] text-[#111827] dark:border-[#38BDF8] dark:text-[#F1F5F9]"
                : "border-transparent text-[#606F86] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
            )}
          >
            <span>Materi &amp; Modul</span>
            <span className="rounded bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              {materials.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tugas"}
            onClick={() => setActiveTab("tugas")}
            className={cn(
              "inline-flex shrink-0 min-h-[40px] md:min-h-0 cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors duration-state-change",
              activeTab === "tugas"
                ? "border-[#0B5AA2] text-[#111827] dark:border-[#38BDF8] dark:text-[#F1F5F9]"
                : "border-transparent text-[#606F86] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
            )}
          >
            <span>Tugas &amp; Evaluasi</span>
            <span className="rounded bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              {assignmentCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "anggota"}
            onClick={() => setActiveTab("anggota")}
            className={cn(
              "inline-flex shrink-0 min-h-[40px] md:min-h-0 cursor-pointer items-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[13px] font-medium transition-colors duration-state-change",
              activeTab === "anggota"
                ? "border-[#0B5AA2] text-[#111827] dark:border-[#38BDF8] dark:text-[#F1F5F9]"
                : "border-transparent text-[#606F86] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
            )}
          >
            <span>Anggota</span>
            <span className="rounded bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              {totalPeopleCount}
            </span>
          </button>
        </div>

        {isDosen && activeTab !== "anggota" && (
          <div className="pb-2">
            {activeTab === "materi" ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setPdfCheck(null);
                  setSelectedPdf(null);
                  setUploadModalOpen(true);
                }}
              >
                <FileUp aria-hidden="true" />
                <span>Unggah File Modul</span>
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href={`/dosen/kelas/${cls.id}/tugas/baru`}>
                  <Plus aria-hidden="true" />
                  <span>Buat Tugas Baru</span>
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      {/* ==================================================================
       * TAB 1: MATERI & MODUL PERKULIAHAN (Pertemuan 1–16)
       * ================================================================== */}
      {activeTab === "materi" && (
        <section className="animate-iee-fade-up flex flex-col gap-4">
          {materials.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-[#DCE4EE] bg-white px-6 py-10 text-center dark:border-[#1E293B] dark:bg-[#111827]">
              <BookOpen
                className="h-5 w-5 text-[#606F86] dark:text-[#94A3B8]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                Belum ada file modul perkuliahan yang diunggah pada kelas ini.
              </p>
              {isDosen && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setUploadModalOpen(true)}
                >
                  <FileUp aria-hidden="true" />
                  <span>Unggah Materi Pertama</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {materials.map((mat) => (
                <article
                  key={mat.id}
                  className="hover-lift-subtle flex flex-col justify-between gap-3.5 rounded-lg border border-[#DCE4EE] bg-white p-4 shadow-[0_1px_3px_rgba(17,24,39,0.03)] hover:border-[#3288C8]/45 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-[#38BDF8]/50"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-[#3288C8]/25 bg-[#EAF4FB] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#0B5AA2] dark:border-[#38BDF8]/35 dark:bg-[#0F2942] dark:text-[#38BDF8]">
                        Pertemuan {String(mat.meeting_number ?? 1).padStart(2, "0")}
                      </span>
                      {isDosen && canManageDestructiveActions && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Hapus materi ${mat.title}`}
                          disabled={deletingMaterialId === mat.id}
                          onClick={() => handleDeleteMaterial(mat)}
                          className="text-[#606F86] hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                        >
                          {deletingMaterialId === mat.id ? (
                            <Loader2
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Trash2 aria-hidden="true" />
                          )}
                        </Button>
                      )}
                    </div>
                    <h3 className="text-sm font-semibold leading-5 text-[#111827] dark:text-[#F1F5F9]">
                      {mat.title}
                    </h3>
                    {mat.description && (
                      <p className="text-[13px] leading-5 text-[#606F86] dark:text-[#94A3B8]">
                        {mat.description}
                      </p>
                    )}
                    {mat.uploadedByName && (
                      <p className="text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                        Diunggah oleh:{" "}
                        <span className="font-medium text-[#334155] dark:text-[#CBD5E1]">
                          {mat.uploadedByName}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 border-t border-[#DCE4EE] pt-3 dark:border-[#1E293B]">
                    <button
                      type="button"
                      disabled={!mat.signedUrl}
                      onClick={() => setPreviewMaterial(mat)}
                      className="group/read inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#EEF2F7] px-3 py-2 text-[13px] font-semibold text-[#111827] transition-all duration-150 hover:bg-[#EAF4FB] hover:text-[#0B5AA2] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]"
                    >
                      <Eye
                        className="h-4 w-4 transition-transform duration-150 group-hover/read:scale-110"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Baca Modul</span>
                    </button>

                    {mat.signedUrl && (
                      <a
                        href={mat.signedUrl}
                        download
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Unduh ${mat.title}`}
                        className="group/dl inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#334155] transition-all duration-150 hover:border-[#3288C8]/45 hover:bg-[#EEF2F7] hover:text-[#0B5AA2] active:scale-95 dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:border-[#38BDF8]/45 dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]"
                      >
                        <Download
                          className="h-[18px] w-[18px] transition-transform duration-150 group-hover/dl:translate-y-0.5"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ==================================================================
       * TAB 2: DAFTAR TUGAS & EVALUASI OTOMATIS (Flat Divide-Y List)
       * ================================================================== */}
      {activeTab === "tugas" && (
        <section className="animate-iee-fade-up flex flex-col">
          {isDosen ? (
            lecturerAssignments.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-[#DCE4EE] bg-white px-6 py-10 text-center dark:border-[#1E293B] dark:bg-[#111827]">
                <ClipboardList
                  className="h-5 w-5 text-[#606F86] dark:text-[#94A3B8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="max-w-md text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                  Belum ada tugas berbobot soal di kelas ini. Buat tugas baru
                  beserta file soal dan kunci jawaban privat untuk evaluasi
                  otomatis.
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link href={`/dosen/kelas/${cls.id}/tugas/baru`}>
                    <Plus aria-hidden="true" />
                    <span>Buat Tugas Pertama</span>
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white shadow-sm divide-y divide-[#DCE4EE] dark:border-[#1E293B] dark:bg-[#111827] dark:divide-[#1E293B]">
                {/* Stitch D3: 12-Col Assignment List Header */}
                <div className="hidden lg:grid lg:grid-cols-12 lg:gap-6 bg-[#EEF2F7]/60 px-6 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#606F86] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                  <div className="lg:col-span-6">Daftar Tugas &amp; Rubrik</div>
                  <div className="lg:col-span-3">Progres Pengumpulan</div>
                  <div className="lg:col-span-3 text-right">Tindakan</div>
                </div>

                {lecturerAssignments.map((asg) => {
                  const denom = Math.max(studentCount, asg.submittedCount, 1);
                  const progressPct = Math.min(
                    100,
                    Math.round((asg.submittedCount / denom) * 100)
                  );
                  const allValidated =
                    asg.submittedCount > 0 &&
                    asg.validatedCount === asg.submittedCount;
                  const pendingCount = asg.submittedCount - asg.validatedCount;

                  return (
                    <article
                      key={asg.id}
                      className="grid grid-cols-1 items-center gap-5 px-5 py-5 transition-colors duration-state-change hover:bg-[#F4F7FA]/55 lg:grid-cols-12 lg:gap-6 lg:px-6 dark:hover:bg-[#162032]/75"
                    >
                      <div className="lg:col-span-6 flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {allValidated ? (
                            <Badge variant="success">
                              Semua Nilai Dipublikasikan
                            </Badge>
                          ) : asg.aiGradedCount > 0 ? (
                            <Badge variant="default">
                              {asg.aiGradedCount} Draf AI Siap Validasi
                            </Badge>
                          ) : asg.gradingCount > 0 ? (
                            <Badge variant="default" pulseDot>
                              {asg.gradingCount} Memproses Evaluasi
                            </Badge>
                          ) : (asg.aiFailedCount ?? 0) > 0 ? (
                            <Badge variant="error">
                              {asg.aiFailedCount} Perlu Analisis Ulang
                            </Badge>
                          ) : (
                            <Badge variant="muted">
                              Menunggu Pengumpulan
                            </Badge>
                          )}

                          <span
                            className="text-[#CBD5E1] dark:text-[#475569]"
                            aria-hidden="true"
                          >
                            •
                          </span>
                          <span className="font-mono text-xs tabular-nums font-medium text-[#7A5D13] dark:text-[#FBBF24]">
                            Tenggat: {formatDeadlineWib(asg.due_date)}
                          </span>
                        </div>

                        <h2 className="text-[16px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
                          {asg.title}
                        </h2>

                        <p className="text-[13px] text-[#334155] dark:text-[#CBD5E1]">
                          Bobot{" "}
                          <span className="font-mono font-medium tabular-nums">
                            {asg.question_weights.length} Soal ({asg.max_score}{" "}
                            Poin)
                          </span>{" "}
                          • 9Router{" "}
                          <span className="font-mono uppercase">
                            {asg.preferred_ai_provider}
                          </span>{" "}
                          •{" "}
                          {asg.allow_late_submission
                            ? "Terima lewat tenggat"
                            : "Kunci otomatis saat tenggat"}
                        </p>
                      </div>

                      <div className="lg:col-span-3 flex flex-col gap-1.5">
                        <div className="flex max-w-[220px] items-center justify-between gap-2">
                          <span className="font-mono text-sm font-semibold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                            {asg.submittedCount} / {liveStudentCount}
                          </span>
                          <span
                            className={cn(
                              "font-mono text-xs tabular-nums font-semibold",
                              allValidated
                                ? "text-[#065F46] dark:text-[#34D399]"
                                : "text-[#606F86] dark:text-[#94A3B8]"
                            )}
                          >
                            {progressPct}%
                          </span>
                        </div>
                        <AnimatedProgressBar
                          value={asg.submittedCount}
                          max={denom}
                          tone={allValidated ? "emerald" : "cobalt"}
                          className="h-2 max-w-[220px]"
                        />
                        <span
                          className={cn(
                            "text-xs",
                            allValidated
                              ? "font-medium text-[#065F46] dark:text-[#34D399]"
                              : "text-[#606F86] dark:text-[#94A3B8]"
                          )}
                        >
                          {allValidated && asg.averageFinalScore !== null ? (
                            <>
                              Rata-rata kelas:{" "}
                              <span className="font-mono font-semibold tabular-nums">
                                {asg.averageFinalScore.toFixed(1)}
                              </span>
                            </>
                          ) : (
                            `${asg.validatedCount} Tervalidasi • ${pendingCount} Menunggu`
                          )}
                        </span>
                      </div>

                      <div className="lg:col-span-3 flex lg:justify-end">
                        <Button
                          asChild
                          variant={allValidated ? "outline" : "default"}
                          className="group min-h-[40px] whitespace-nowrap shrink-0"
                        >
                          <Link href={`/dosen/kelas/${cls.id}/tugas/${asg.id}`}>
                            <span>
                              {allValidated
                                ? "Lihat Rekap Nilai"
                                : "Periksa & Validasi"}
                            </span>
                            {!allValidated && (
                              <ArrowRight
                                className="transition-transform duration-150 group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            )}
                          </Link>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : studentAssignments.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-lg border border-[#DCE4EE] bg-white px-6 py-10 text-center dark:border-[#1E293B] dark:bg-[#111827]">
              <ClipboardList
                className="h-5 w-5 text-[#606F86] dark:text-[#94A3B8]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                Belum ada tugas yang diterbitkan pada kelas ini.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] divide-y divide-[#DCE4EE] dark:border-[#1E293B] dark:bg-[#111827] dark:divide-[#1E293B]">
              {studentAssignments.map(({ assignment, submission }) => {
                const isPastDue =
                  serverNowMs > new Date(assignment.due_date).getTime();
                const isLocked =
                  isPastDue &&
                  !assignment.allow_late_submission &&
                  !submission;

                return (
                  <article
                    key={assignment.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 transition-colors hover:bg-[#F4F7FA]/60 sm:px-5 dark:hover:bg-[#162032]/75"
                  >
                    <div className="flex max-w-2xl flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {submission?.status === "validated" ? (
                          <Badge variant="success">
                            Nilai Tervalidasi: {submission.final_score ?? 0} /{" "}
                            {assignment.max_score}
                          </Badge>
                        ) : submission ? (
                          <Badge variant="default">
                            Terkumpul · Menunggu Validasi Dosen
                          </Badge>
                        ) : isLocked ? (
                          <Badge variant="error">Tenggat Terkunci</Badge>
                        ) : (
                          <Badge variant="muted">Belum Mengumpulkan</Badge>
                        )}

                        {submission?.is_late && (
                          <Badge variant="gold">Terlambat</Badge>
                        )}

                        <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                          Tenggat: {formatDeadlineWib(assignment.due_date)}
                        </span>
                      </div>

                      <h2 className="text-[15px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
                        {assignment.title}
                      </h2>

                      <p className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                        <span className="font-mono font-medium tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                          {assignment.question_weights.length} Soal (
                          {assignment.max_score} Poin)
                        </span>{" "}
                        · Maks. {assignment.max_pdf_size_mb} MB /{" "}
                        {assignment.max_pdf_pages} Halaman File
                      </p>
                    </div>

                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full sm:w-auto"
                    >
                      <Link
                        href={`/mahasiswa/kelas/${cls.id}/tugas/${assignment.id}`}
                      >
                        <span>
                          {submission?.status === "validated"
                            ? "Lihat Rapor Nilai"
                            : submission
                              ? "Detail & Ganti File"
                              : "Buka & Kumpulkan File"}
                        </span>
                        <ArrowRight aria-hidden="true" />
                      </Link>
                    </Button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================================================================
       * TAB 3: ANGGOTA KELAS (TIM DOSEN PENGAMPU & MAHASISWA PESERTA)
       * ================================================================== */}
      {activeTab === "anggota" && (
        <ClassMembersTab
          role={role}
          classId={cls.id}
          currentUserId={currentUserId}
          teachingLecturers={teachingLecturers}
          setTeachingLecturers={setTeachingLecturers}
          studentRoster={studentRoster}
          setStudentRoster={setStudentRoster}
          canManageDestructiveActions={canManageDestructiveActions}
          availableProdiLecturers={availableProdiLecturers}
          onBanner={setBanner}
        />
      )}

      {/* PDF Module Preview Modal */}
      <Dialog
        open={Boolean(previewMaterial)}
        onOpenChange={(open) => {
          if (!open) setPreviewMaterial(null);
        }}
      >
        <DialogContent className="h-[92dvh] w-[calc(100vw-1rem)] max-w-5xl p-0 sm:h-[88vh] sm:w-[92vw]">
          {previewMaterial && previewMaterial.signedUrl && (
            <>
              <DialogHeader className="shrink-0 bg-white dark:bg-[#111827]">
                <DialogTitle className="line-clamp-2">
                  Pertemuan{" "}
                  {String(previewMaterial.meeting_number ?? 1).padStart(2, "0")}{" "}
                  — {previewMaterial.title}
                </DialogTitle>
                {previewMaterial.description && (
                  <DialogDescription className="line-clamp-2">
                    {previewMaterial.description}
                  </DialogDescription>
                )}
              </DialogHeader>
              <div className="min-h-0 flex-1 bg-[#F4F7FA] p-3 dark:bg-[#0B1120]">
                <ResponsivePdfViewer
                  fileUrl={previewMaterial.signedUrl}
                  title={previewMaterial.title}
                  className="h-full"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Lecturer Upload Module PDF Modal */}
      {isDosen && (
        <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Unggah File Materi &amp; Modul Perkuliahan</DialogTitle>
              <DialogDescription>
                File diunggah langsung ke penyimpanan kelas (maks. 10 MB,
                tidak terenkripsi).
              </DialogDescription>
            </DialogHeader>

            <form
              onSubmit={handleUploadMaterial}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-5">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="mat-meeting">Pertemuan</Label>
                    <Select
                      id="mat-meeting"
                      value={meetingNumber}
                      onChange={(e) => setMeetingNumber(e.target.value)}
                      className="font-mono tabular-nums"
                    >
                      {Array.from({ length: 16 }, (_, idx) => idx + 1).map(
                        (num) => (
                          <option key={num} value={String(num)}>
                            Pertemuan {String(num).padStart(2, "0")}
                          </option>
                        )
                      )}
                    </Select>
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <Label htmlFor="mat-title">Judul Modul / Topik</Label>
                    <Input
                      id="mat-title"
                      required
                      minLength={3}
                      value={materialTitle}
                      onChange={(e) => setMaterialTitle(e.target.value)}
                      placeholder="Metode Simpleks Tabular & Kasus Khusus"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mat-desc">Deskripsi Singkat (Opsional)</Label>
                  <textarea
                    id="mat-desc"
                    rows={2}
                    maxLength={400}
                    value={materialDesc}
                    onChange={(e) => setMaterialDesc(e.target.value)}
                    placeholder="Slide kuliah & contoh langkah iterasi pivot baris kunci..."
                    className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-[13px] leading-5 text-[#111827] placeholder:text-[#606F86]/75 hover:border-[#94A3B8] focus-visible:border-[#3288C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="mat-pdf">File Modul (Maks. 10 MB)</Label>
                  <input
                    ref={fileInputRef}
                    id="mat-pdf"
                    type="file"
                    accept="application/pdf,.pdf"
                    required
                    onChange={handleSelectMaterialPdf}
                    className="block w-full cursor-pointer rounded-md border border-dashed border-[#CBD5E1] bg-[#F4F7FA] p-2.5 text-xs text-[#334155] file:mr-3 file:h-8 file:cursor-pointer file:rounded file:border file:border-[#DCE4EE] file:bg-white file:px-2.5 file:text-xs file:font-medium file:text-[#334155] hover:border-[#3288C8] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:file:border-[#334155] dark:file:bg-[#162032] dark:file:text-[#E2E8F0] dark:hover:border-[#38BDF8]"
                  />
                  {pdfCheck && (
                    <p
                      className={cn(
                        "flex items-center gap-1.5 pt-0.5 text-xs",
                        pdfCheck.valid
                          ? "text-[#065F46] dark:text-[#34D399]"
                          : "text-[#C81E1E] dark:text-[#F87171]"
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-1.5 w-1.5 shrink-0 rounded-full",
                          pdfCheck.valid ? "bg-[#059669]" : "bg-[#C81E1E]"
                        )}
                      />
                      <span>
                        {pdfCheck.valid
                          ? `File valid · ${pdfCheck.pageCount} halaman · ${pdfCheck.formattedSize}`
                          : pdfCheck.message}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              <DialogFooter className="shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setUploadModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isUploading || !selectedPdf || !pdfCheck?.valid}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      <span>Mengunggah...</span>
                    </>
                  ) : (
                    <span>Simpan File Modul</span>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
