"use client";

import * as React from "react";
import Link from "next/link";
import { PDFDocument } from "pdf-lib";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CopyPlus,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileUp,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { IeeIteraLogo } from "@/components/brand/IeeIteraLogo";
import { ProdiExamManagementTab } from "@/components/academic/ProdiExamManagementTab";
import { ProdiExcelImportModal } from "@/components/academic/ProdiExcelImportModal";
import { RoomAvailabilityPicker } from "@/components/academic/ProdiRoomManagementTab";
import { ResponsivePdfViewer } from "@/components/pdf/ResponsivePdfViewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ShimmerBar } from "@/components/ui/motion-primitives";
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  createBeritaAcaraRecordAction,
  deleteBeritaAcaraAction,
  deleteScheduleAction,
  saveScheduleAction,
  seedSampleSchedulesAction,
} from "@/app/dosen/prodi/actions";
import { sanitizeDocumentUrl } from "@/lib/security/validation";
import {
  filterSchedules,
  formatIndonesianDate,
  formatScheduleRange,
  formatScheduleTime,
  normalizeCategoryLabel,
  sortSchedules,
  suggestNextParallelClass,
} from "@/lib/academic/filter";
import {
  auditClassScheduleDrafts,
  type OccupiedSlotBooking,
} from "@/lib/academic/prodi-conflict-engine";
import {
  ACADEMIC_DAYS,
  ACADEMIC_SEMESTERS,
  BERITA_ACARA_CATEGORIES,
  DEFAULT_PARALLEL_CLASSES,
  SEED_CAMPUS_ROOMS,
  type BeritaAcaraCategory,
} from "@/lib/academic/seed-data";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  AcademicScheduleRow,
  BeritaAcaraRow,
  CampusRoomRow,
  ExamScheduleRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB (matching academic-public bucket limit)

export interface ProdiManagementWorkspaceProps {
  initialSchedules: AcademicScheduleRow[];
  initialBeritaAcara: BeritaAcaraRow[];
  initialExamSchedules?: ExamScheduleRow[];
  initialCampusRooms?: CampusRoomRow[];
  adminName: string;
  embeddedInAppShell?: boolean;
}

interface ScheduleFormDraft {
  id?: string;
  mode: "create" | "edit" | "duplicate";
  duplicateSourceLabel?: string;
  course_code: string;
  course_name: string;
  sks: string;
  semester: string;
  class_parallel: string;
  day_of_week: (typeof ACADEMIC_DAYS)[number];
  start_time: string;
  end_time: string;
  room: string;
  lecturer_name: string;
}

function createEmptyDraft(): ScheduleFormDraft {
  return {
    mode: "create",
    course_code: "",
    course_name: "",
    sks: "3",
    semester: "3",
    class_parallel: "RA",
    day_of_week: "Senin",
    start_time: "07:30",
    end_time: "10:00",
    room: "",
    lecturer_name: "",
  };
}

function slugifyFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.pdf$/i, "");
  const clean = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 64);
  return `${clean || "dokumen-prodi"}.pdf`;
}

export function ProdiManagementWorkspace({
  initialSchedules,
  initialBeritaAcara,
  initialExamSchedules = [],
  initialCampusRooms = SEED_CAMPUS_ROOMS,
  adminName,
  embeddedInAppShell = false,
}: ProdiManagementWorkspaceProps) {
  const [schedules, setSchedules] = React.useState<AcademicScheduleRow[]>(() =>
    sortSchedules(initialSchedules)
  );
  const [beritaList, setBeritaList] =
    React.useState<BeritaAcaraRow[]>(initialBeritaAcara);
  const [examList, setExamList] =
    React.useState<ExamScheduleRow[]>(initialExamSchedules);
  const [roomList, setRoomList] =
    React.useState<CampusRoomRow[]>(initialCampusRooms);
  const [classExcelModalOpen, setClassExcelModalOpen] = React.useState(false);

  const [searchQuery, setSearchQuery] = React.useState("");
  const [semesterFilter, setSemesterFilter] = React.useState("all");
  const [feedbackBanner, setFeedbackBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Schedule modal state
  const [scheduleModalOpen, setScheduleModalOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<ScheduleFormDraft>(createEmptyDraft);
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [isSavingSchedule, setIsSavingSchedule] = React.useState(false);
  const [deletingScheduleId, setDeletingScheduleId] = React.useState<
    string | null
  >(null);
  const [isSeeding, setIsSeeding] = React.useState(false);

  // Berita Acara upload form state
  const [docTitle, setDocTitle] = React.useState("");
  const [docCategory, setDocCategory] =
    React.useState<BeritaAcaraCategory>("berita_acara");
  const [docSummary, setDocSummary] = React.useState("");
  const [selectedPdfFile, setSelectedPdfFile] = React.useState<File | null>(
    null
  );
  const [pdfValidationMeta, setPdfValidationMeta] = React.useState<{
    valid: boolean;
    message: string;
  } | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = React.useState(false);
  const [deletingBeritaId, setDeletingBeritaId] = React.useState<string | null>(
    null
  );
  const [previewDoc, setPreviewDoc] = React.useState<BeritaAcaraRow | null>(
    null
  );
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const visibleSchedules = React.useMemo(
    () =>
      filterSchedules(schedules, {
        searchQuery,
        semester: semesterFilter,
        classParallel: "all",
        dayOfWeek: "all",
      }),
    [schedules, searchQuery, semesterFilter]
  );

  const classBookings = React.useMemo<OccupiedSlotBooking[]>(
    () =>
      schedules.map((s) => ({
        id: s.id,
        dayOrDate: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        room: s.room,
        label: `${s.course_code} (${s.class_parallel})`,
      })),
    [schedules]
  );

  const manualClassDraftAudit = React.useMemo(() => {
    if (!scheduleModalOpen || !draft.course_code.trim()) return null;
    const peerSchedules =
      draft.mode === "edit" && draft.id
        ? schedules.filter((s) => s.id !== draft.id)
        : schedules;
    const report = auditClassScheduleDrafts(
      [
        {
          draftId: draft.id ?? "manual-class",
          rowNumber: 1,
          course_code: draft.course_code.trim().toUpperCase(),
          course_name: draft.course_name.trim() || draft.course_code.trim(),
          sks: Number(draft.sks) || 3,
          semester: Number(draft.semester) || 1,
          class_parallel: draft.class_parallel.trim().toUpperCase(),
          day_of_week: draft.day_of_week,
          start_time: draft.start_time,
          end_time: draft.end_time,
          room: draft.room.trim().toUpperCase(),
          lecturer_name: draft.lecturer_name.trim(),
        },
      ],
      peerSchedules
    );
    return report.rows[0] ?? null;
  }, [scheduleModalOpen, draft, schedules]);

  const openCreateModal = () => {
    setFormErrors({});
    setDraft(createEmptyDraft());
    setScheduleModalOpen(true);
  };

  const openEditModal = (row: AcademicScheduleRow) => {
    setFormErrors({});
    const validDay = ACADEMIC_DAYS.includes(
      row.day_of_week as (typeof ACADEMIC_DAYS)[number]
    )
      ? (row.day_of_week as (typeof ACADEMIC_DAYS)[number])
      : "Senin";

    setDraft({
      id: row.id,
      mode: "edit",
      course_code: row.course_code,
      course_name: row.course_name,
      sks: String(row.sks),
      semester: String(row.semester),
      class_parallel: row.class_parallel,
      day_of_week: validDay,
      start_time: formatScheduleTime(row.start_time),
      end_time: formatScheduleTime(row.end_time),
      room: row.room,
      lecturer_name: row.lecturer_name,
    });
    setScheduleModalOpen(true);
  };

  const openDuplicateModal = (row: AcademicScheduleRow) => {
    setFormErrors({});
    const sameCourseRows = schedules.filter(
      (s) => s.course_code.toUpperCase() === row.course_code.toUpperCase()
    );
    const nextClass = suggestNextParallelClass(
      row.class_parallel,
      sameCourseRows
    );
    const validDay = ACADEMIC_DAYS.includes(
      row.day_of_week as (typeof ACADEMIC_DAYS)[number]
    )
      ? (row.day_of_week as (typeof ACADEMIC_DAYS)[number])
      : "Senin";

    setDraft({
      mode: "duplicate",
      duplicateSourceLabel: `${row.course_code} — ${row.course_name} (Kelas ${row.class_parallel})`,
      course_code: row.course_code,
      course_name: row.course_name,
      sks: String(row.sks),
      semester: String(row.semester),
      class_parallel: nextClass,
      day_of_week: validDay,
      start_time: formatScheduleTime(row.start_time),
      end_time: formatScheduleTime(row.end_time),
      room: row.room,
      lecturer_name: row.lecturer_name,
    });
    setScheduleModalOpen(true);
  };

  const handleSaveSchedule = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSavingSchedule(true);
    setFormErrors({});
    setFeedbackBanner(null);

    try {
      const result = await saveScheduleAction({
        id: draft.mode === "edit" ? draft.id : undefined,
        course_code: draft.course_code,
        course_name: draft.course_name,
        sks: Number(draft.sks),
        semester: Number(draft.semester),
        class_parallel: draft.class_parallel,
        day_of_week: draft.day_of_week,
        start_time: draft.start_time,
        end_time: draft.end_time,
        room: draft.room,
        lecturer_name: draft.lecturer_name,
      });

      if (!result.ok || !result.data) {
        setFormErrors(result.fieldErrors ?? {});
        setFeedbackBanner({ type: "error", text: result.message });
        return;
      }

      const saved = result.data;
      setSchedules((prev) =>
        sortSchedules(
          draft.mode === "edit"
            ? prev.map((item) => (item.id === saved.id ? saved : item))
            : [...prev, saved]
        )
      );
      setScheduleModalOpen(false);
      setFeedbackBanner({ type: "success", text: result.message });
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (row: AcademicScheduleRow) => {
    const confirmed = window.confirm(
      `Hapus jadwal ${row.course_code} — ${row.course_name} (Kelas ${row.class_parallel})?`
    );
    if (!confirmed) return;

    setDeletingScheduleId(row.id);
    setFeedbackBanner(null);
    try {
      const result = await deleteScheduleAction(row.id);
      if (!result.ok) {
        setFeedbackBanner({ type: "error", text: result.message });
        return;
      }
      setSchedules((prev) => prev.filter((item) => item.id !== row.id));
      setFeedbackBanner({ type: "success", text: result.message });
    } finally {
      setDeletingScheduleId(null);
    }
  };

  const handleSeedSchedules = async () => {
    setIsSeeding(true);
    setFeedbackBanner(null);
    try {
      const result = await seedSampleSchedulesAction();
      if (!result.ok) {
        setFeedbackBanner({ type: "error", text: result.message });
        return;
      }
      if (result.data && result.data.length > 0) {
        setSchedules((prev) => sortSchedules([...prev, ...result.data!]));
      }
      setFeedbackBanner({ type: "success", text: result.message });
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSelectPdfFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedPdfFile(null);
    setPdfValidationMeta(null);

    if (!file) return;

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setPdfValidationMeta({
        valid: false,
        message: "Format file tidak didukung. Pilih file dokumen yang valid.",
      });
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setPdfValidationMeta({
        valid: false,
        message: `Ukuran file ${sizeMb} MB melebihi batas maksimal 10 MB.`,
      });
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const parsedPdf = await PDFDocument.load(buffer, {
        ignoreEncryption: true,
      });
      const pageCount = parsedPdf.getPageCount();
      const sizeText =
        file.size >= 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`;

      setSelectedPdfFile(file);
      setPdfValidationMeta({
        valid: true,
        message: `File valid · ${pageCount} halaman · ${sizeText} (Siap diunggah)`,
      });
    } catch {
      setPdfValidationMeta({
        valid: false,
        message: "File rusak atau tidak dapat dibaca. Pilih file lain.",
      });
    }
  };

  const handlePublishBeritaAcara = async (event: React.FormEvent) => {
    event.preventDefault();
    setFeedbackBanner(null);

    if (!selectedPdfFile || !pdfValidationMeta?.valid) {
      setFeedbackBanner({
        type: "error",
        text: "Pilih file dokumen resmi yang valid (maksimal 10 MB) terlebih dahulu.",
      });
      return;
    }

    setIsUploadingDoc(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const year = new Date().getFullYear();
      const safeName = slugifyFileName(selectedPdfFile.name);
      const storagePath = `berita-acara/${year}/${Date.now()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("academic-public")
        .upload(storagePath, selectedPdfFile, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        setFeedbackBanner({
          type: "error",
          text: `Gagal mengunggah file ke penyimpanan: ${uploadError.message}`,
        });
        return;
      }

      const { data: urlData } = supabase.storage
        .from("academic-public")
        .getPublicUrl(storagePath);

      const result = await createBeritaAcaraRecordAction({
        title: docTitle,
        category: docCategory,
        summary: docSummary,
        pdf_url: urlData.publicUrl,
        pdf_storage_path: storagePath,
      });

      if (!result.ok || !result.data) {
        // Roll back orphaned file if DB insert failed
        await supabase.storage.from("academic-public").remove([storagePath]);
        setFeedbackBanner({ type: "error", text: result.message });
        return;
      }

      setBeritaList((prev) => [result.data!, ...prev]);
      setDocTitle("");
      setDocSummary("");
      setSelectedPdfFile(null);
      setPdfValidationMeta(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFeedbackBanner({ type: "success", text: result.message });
    } catch (err) {
      setFeedbackBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengunggah Berita Acara.",
      });
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleDeleteBeritaAcara = async (doc: BeritaAcaraRow) => {
    const confirmed = window.confirm(
      `Hapus dokumen "${doc.title}" beserta file lampirannya?`
    );
    if (!confirmed) return;

    setDeletingBeritaId(doc.id);
    setFeedbackBanner(null);
    try {
      const result = await deleteBeritaAcaraAction(
        doc.id,
        doc.pdf_storage_path
      );
      if (!result.ok) {
        setFeedbackBanner({ type: "error", text: result.message });
        return;
      }
      setBeritaList((prev) => prev.filter((item) => item.id !== doc.id));
      setFeedbackBanner({ type: "success", text: result.message });
    } finally {
      setDeletingBeritaId(null);
    }
  };

  return (
    <div
      className={cn(
        "w-full max-w-full overflow-x-clip text-slate-900 flex flex-col dark:text-[#F1F5F9]",
        !embeddedInAppShell && "min-h-screen bg-[#F4F7FA] dark:bg-[#0B1120]"
      )}
    >
      {/* Standalone Topbar (only when not rendered inside AppShell) */}
      {!embeddedInAppShell && (
        <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-[#1E293B] dark:bg-[#111827]/95">
          <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6">
            <IeeIteraLogo
              variant="on-light"
              size="sm"
              subtitleText="Panel Pengelola Prodi"
              href="/dosen"
            />
            <div className="flex items-center gap-2 shrink-0">
              <Button asChild variant="outline" size="sm">
                <Link href="/dosen">
                  <ArrowLeft aria-hidden="true" />
                  <span className="hidden sm:inline">Ruang Dosen</span>
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/">
                  <ExternalLink aria-hidden="true" />
                  <span className="hidden sm:inline">Portal Publik</span>
                </Link>
              </Button>
            </div>
          </div>
        </header>
      )}

      <div
        className={cn(
          "flex w-full flex-1 flex-col gap-5",
          !embeddedInAppShell &&
            "mx-auto max-w-[1280px] px-4 py-5 sm:px-6 sm:py-6"
        )}
      >
        {/* Compact Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
              Kelola Informasi Akademik Publik
            </h1>
            <p className="text-[13px] text-slate-500 dark:text-[#94A3B8]">
              Pengelola aktif:{" "}
              <span className="font-medium text-slate-700 dark:text-[#CBD5E1]">
                {adminName}
              </span>{" "}
              · Perubahan jadwal kuliah, jadwal UTS/UAS, dan dokumen Berita
              Acara langsung tersinkronisasi ke portal publik{" "}
              <code className="font-mono text-xs text-slate-800 dark:text-[#38BDF8]">
                /
              </code>
              .
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/">
              <ExternalLink aria-hidden="true" />
              <span>Lihat Portal Publik</span>
            </Link>
          </Button>
        </div>

        {/* Status Feedback Banner */}
        {feedbackBanner && (
          <div
            role={feedbackBanner.type === "error" ? "alert" : "status"}
            className={cn(
              "flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-5",
              feedbackBanner.type === "error"
                ? "animate-iee-shake border-[#C81E1E]/30 bg-[#FEF2F2] text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
                : "animate-iee-fade-up border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
            )}
          >
            {feedbackBanner.type === "error" ? (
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
            <span>{feedbackBanner.text}</span>
          </div>
        )}

        {/* Precision 3-Tab Underline Navigation */}
        <Tabs defaultValue="jadwal" className="flex flex-col gap-4">
          <TabsList variant="underline" className="overflow-x-auto">
            <TabsTrigger value="jadwal">
              <span>Jadwal Kuliah</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-600 dark:bg-[#1E293B] dark:text-[#94A3B8]">
                {schedules.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="ujian">
              <span>Jadwal UTS / UAS</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-600 dark:bg-[#1E293B] dark:text-[#94A3B8]">
                {examList.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="berita">
              <span>Berita Acara &amp; File</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-slate-600 dark:bg-[#1E293B] dark:text-[#94A3B8]">
                {beritaList.length}
              </span>
            </TabsTrigger>
          </TabsList>

          {/* ==============================================================
           * TAB 1: CRUD JADWAL MATA KULIAH + DUPLIKASI KELAS PARALEL
           * ============================================================== */}
          <TabsContent value="jadwal" className="mt-0 flex flex-col gap-3.5">
            {/* Single-Row Compact Action Toolbar */}
            <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <Search
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kode MK, mata kuliah, ruangan, dosen..."
                    className="pl-9"
                  />
                </div>
                <Select
                  aria-label="Filter semester manajemen jadwal"
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  wrapperClassName="sm:w-44"
                >
                  <option value="all">Semua Semester</option>
                  {ACADEMIC_SEMESTERS.map((sem) => (
                    <option key={sem} value={String(sem)}>
                      Semester {sem}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setClassExcelModalOpen(true)}
                >
                  <FileSpreadsheet aria-hidden="true" />
                  <span>Perbarui via Excel</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSeedSchedules}
                  disabled={isSeeding}
                >
                  {isSeeding ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Database aria-hidden="true" />
                  )}
                  <span>Muat Seed TI ITERA</span>
                </Button>
                <Button type="button" onClick={openCreateModal}>
                  <Plus aria-hidden="true" />
                  <span>Tambah Jadwal</span>
                </Button>
              </div>
            </div>

            {visibleSchedules.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-6 py-10 text-center dark:border-[#1E293B] dark:bg-[#111827]">
                <CalendarDays
                  className="h-5 w-5 text-slate-400 dark:text-[#94A3B8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="text-[13px] text-slate-500 dark:text-[#94A3B8]">
                  Belum ada jadwal untuk filter ini. Tambahkan jadwal baru atau
                  klik{" "}
                  <span className="font-medium text-slate-700 dark:text-[#F1F5F9]">
                    Muat Seed TI ITERA
                  </span>
                  .
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Flat Hairline Schedule List (< 768px) */}
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white divide-y divide-slate-200/80 md:hidden dark:border-[#1E293B] dark:bg-[#111827] dark:divide-[#1E293B]">
                  {visibleSchedules.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-col gap-2.5 px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded border border-slate-200/80 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-slate-800 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#38BDF8]">
                            {row.course_code}
                          </span>
                          <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#111827] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]">
                            {row.class_parallel}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#94A3B8]">
                          {row.sks} SKS · Sem {row.semester}
                        </span>
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <h3 className="text-[13px] font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          {row.course_name}
                        </h3>
                        <p className="font-mono text-xs tabular-nums text-slate-600 dark:text-[#CBD5E1]">
                          {row.day_of_week},{" "}
                          {formatScheduleRange(row.start_time, row.end_time)} ·{" "}
                          {row.room}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                          {row.lecturer_name}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          className="flex-1"
                          onClick={() => openDuplicateModal(row)}
                        >
                          <CopyPlus aria-hidden="true" />
                          <span>Duplikasi</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={`Edit jadwal ${row.course_code} ${row.class_parallel}`}
                          onClick={() => openEditModal(row)}
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="text-slate-600 hover:border-[#C81E1E]/30 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:border-[#F87171]/40 dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                          aria-label={`Hapus jadwal ${row.course_code} ${row.class_parallel}`}
                          disabled={deletingScheduleId === row.id}
                          onClick={() => handleDeleteSchedule(row)}
                        >
                          {deletingScheduleId === row.id ? (
                            <Loader2
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Trash2 aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop High-Density Management Data Grid (>= 768px) */}
                <TableContainer className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent dark:hover:bg-transparent">
                        <TableHead>Kode &amp; Kelas</TableHead>
                        <TableHead>Mata Kuliah</TableHead>
                        <TableHead className="text-center">SKS / Sem</TableHead>
                        <TableHead>Hari, Jam &amp; Ruang</TableHead>
                        <TableHead>Dosen Pengampu</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleSchedules.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded border border-slate-200/80 bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-slate-800 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#38BDF8]">
                                {row.course_code}
                              </span>
                              <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#111827] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]">
                                {row.class_parallel}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                            {row.course_name}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-center font-mono text-xs tabular-nums text-slate-600 dark:text-[#CBD5E1]">
                            {row.sks} SKS · S{row.semester}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <div className="font-mono text-xs tabular-nums text-slate-800 dark:text-[#F1F5F9]">
                              {row.day_of_week},{" "}
                              {formatScheduleRange(
                                row.start_time,
                                row.end_time
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                              {row.room}
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-600 dark:text-[#CBD5E1]">
                            {row.lecturer_name}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => openDuplicateModal(row)}
                                title="Duplikasi baris ini untuk kelas paralel berikutnya (RA/RB/RC/RD)"
                              >
                                <CopyPlus aria-hidden="true" />
                                <span>Duplikasi</span>
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Edit ${row.course_code} ${row.class_parallel}`}
                                onClick={() => openEditModal(row)}
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                                aria-label={`Hapus ${row.course_code} ${row.class_parallel}`}
                                disabled={deletingScheduleId === row.id}
                                onClick={() => handleDeleteSchedule(row)}
                              >
                                {deletingScheduleId === row.id ? (
                                  <Loader2
                                    className="animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Trash2 aria-hidden="true" />
                                )}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            )}
          </TabsContent>

          {/* ==============================================================
           * TAB 2: DIRECT UPLOAD PDF BERITA ACARA KE academic-public
           * ============================================================== */}
          <TabsContent value="berita" className="mt-0">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
              {/* Left: Flat Hairline Upload Panel */}
              <section className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-5 dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="border-b border-slate-200 px-4 py-3 sm:px-5 dark:border-[#1E293B]">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    Terbitkan Berita Acara &amp; Pengumuman
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-[#94A3B8]">
                    Unggah file dokumen resmi prodi (maks. 10 MB).
                  </p>
                </div>

                <form
                  onSubmit={handlePublishBeritaAcara}
                  className="flex flex-col gap-3.5 p-4 sm:p-5"
                >
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="ba-title">Judul Dokumen Resmi</Label>
                    <Input
                      id="ba-title"
                      required
                      minLength={5}
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Contoh: Berita Acara Yudisium Periode II 2026"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="ba-category">Kategori Dokumen</Label>
                    <Select
                      id="ba-category"
                      value={docCategory}
                      onChange={(e) =>
                        setDocCategory(e.target.value as BeritaAcaraCategory)
                      }
                    >
                      {BERITA_ACARA_CATEGORIES.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="ba-summary">
                      Ringkasan Singkat (Opsional)
                    </Label>
                    <textarea
                      id="ba-summary"
                      rows={3}
                      maxLength={400}
                      value={docSummary}
                      onChange={(e) => setDocSummary(e.target.value)}
                      placeholder="Deskripsi 1–2 kalimat yang tampil pada direktori publik..."
                      className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] leading-5 text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-[#0B5AA2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5AA2]/15 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:hover:border-[#475569] dark:focus-visible:border-[#38BDF8]"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="ba-pdf">File Dokumen Resmi</Label>
                    <input
                      ref={fileInputRef}
                      id="ba-pdf"
                      type="file"
                      accept="application/pdf,.pdf"
                      required
                      onChange={handleSelectPdfFile}
                      className="block w-full cursor-pointer rounded-md border border-dashed border-slate-300 bg-slate-50/70 p-2.5 text-xs text-slate-700 file:mr-3 file:h-8 file:cursor-pointer file:rounded file:border file:border-slate-200 file:bg-white file:px-2.5 file:text-xs file:font-medium file:text-slate-700 hover:border-slate-400 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1] dark:file:border-[#334155] dark:file:bg-[#162032] dark:file:text-[#E2E8F0] dark:hover:border-[#38BDF8]"
                    />
                    {pdfValidationMeta && (
                      <p
                        className={cn(
                          "animate-iee-scale-in flex items-center gap-1.5 pt-0.5 text-xs",
                          pdfValidationMeta.valid
                            ? "text-emerald-700 dark:text-[#34D399]"
                            : "text-[#C81E1E] dark:text-[#FCA5A5]"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            pdfValidationMeta.valid
                              ? "bg-emerald-500 dark:bg-[#34D399]"
                              : "bg-[#C81E1E] dark:bg-[#F87171]"
                          )}
                        />
                        <span>{pdfValidationMeta.message}</span>
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={
                      isUploadingDoc ||
                      !selectedPdfFile ||
                      !pdfValidationMeta?.valid
                    }
                    className="mt-1 w-full"
                  >
                    {isUploadingDoc ? (
                      <>
                        <Loader2
                          className="animate-spin"
                          aria-hidden="true"
                        />
                        <span>Mengunggah &amp; Menerbitkan...</span>
                      </>
                    ) : (
                      <>
                        <FileUp aria-hidden="true" />
                        <span>Terbitkan Dokumen</span>
                      </>
                    )}
                  </Button>
                  {isUploadingDoc && <ShimmerBar />}
                </form>
              </section>

              {/* Right: Single Hairline Published Documents List (Zero Stacked Cards) */}
              <section className="overflow-hidden rounded-lg border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-7 dark:border-[#1E293B] dark:bg-[#111827]">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 sm:px-5 dark:border-[#1E293B] dark:bg-[#0F172A]">
                  <h2 className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-[#94A3B8]">
                    Dokumen Terbit
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-[#94A3B8]">
                    {beritaList.length} berkas
                  </span>
                </div>

                {beritaList.length === 0 ? (
                  <div className="px-5 py-10 text-center text-[13px] text-slate-500 dark:text-[#94A3B8]">
                    Belum ada Berita Acara atau Pengumuman yang diterbitkan ke
                    Supabase.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/80 dark:divide-[#1E293B]">
                    {beritaList.map((doc) => (
                      <article
                        key={doc.id}
                        className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-slate-50/60 sm:px-5 dark:hover:bg-[#162032]/75"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge
                            variant={
                              doc.category === "pengumuman" ? "default" : "gold"
                            }
                          >
                            {normalizeCategoryLabel(doc.category)}
                          </Badge>
                          <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-[#94A3B8]">
                            {formatIndonesianDate(doc.published_at)}
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                          {doc.title}
                        </h3>

                        {doc.summary && (
                          <p className="text-[13px] leading-5 text-slate-600 dark:text-[#CBD5E1]">
                            {doc.summary}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setPreviewDoc(doc)}
                            >
                              <Eye aria-hidden="true" />
                              <span>Pratinjau</span>
                            </Button>
                            <Button asChild variant="outline" size="sm">
                              <a
                                href={sanitizeDocumentUrl(doc.pdf_url)}
                                download
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download aria-hidden="true" />
                                <span>Unduh</span>
                              </a>
                            </Button>
                          </div>

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:text-[#94A3B8] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                            disabled={deletingBeritaId === doc.id}
                            onClick={() => handleDeleteBeritaAcara(doc)}
                          >
                            {deletingBeritaId === doc.id ? (
                              <Loader2
                                className="animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Trash2 aria-hidden="true" />
                            )}
                            <span>Hapus</span>
                          </Button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </TabsContent>

          {/* ==============================================================
           * TAB 3: JADWAL UJIAN UTS & UAS TERPADU DENGAN RUANGAN
           * ============================================================== */}
          <TabsContent value="ujian" className="mt-0 flex flex-col gap-3.5">
            <ProdiExamManagementTab
              exams={examList}
              setExams={setExamList}
              schedules={schedules}
              campusRooms={roomList}
              setCampusRooms={setRoomList}
              onBanner={setFeedbackBanner}
            />
          </TabsContent>
        </Tabs>
      </div>

      {/* Create / Edit / Duplicate Schedule Modal */}
      <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {draft.mode === "edit"
                ? "Edit Jadwal Mata Kuliah"
                : draft.mode === "duplicate"
                  ? "Duplikasi Baris ke Kelas Paralel Baru"
                  : "Tambah Jadwal Mata Kuliah Baru"}
            </DialogTitle>
            <DialogDescription>
              {draft.mode === "duplicate" && draft.duplicateSourceLabel
                ? `Menyalin dari ${draft.duplicateSourceLabel}. Sesuaikan kelas paralel, hari, jam, ruangan, atau dosen pengampu.`
                : "Lengkapi data mata kuliah Teknik Industri ITERA untuk ditampilkan di portal jadwal publik."}
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSaveSchedule}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 overflow-y-auto px-4 py-4 sm:grid-cols-2 sm:px-5">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-code">Kode MK</Label>
                <Input
                  id="sch-code"
                  required
                  value={draft.course_code}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      course_code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="TI2103"
                  className="font-mono tabular-nums uppercase"
                />
                {formErrors.course_code && (
                  <p className="text-xs text-[#C81E1E]">
                    {formErrors.course_code}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-parallel">Kelas Paralel</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="sch-parallel"
                    required
                    value={draft.class_parallel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        class_parallel: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="RA"
                    className="font-mono uppercase"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    {DEFAULT_PARALLEL_CLASSES.map((cls) => (
                      <button
                        key={cls}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({ ...prev, class_parallel: cls }))
                        }
                        className={cn(
                          "h-11 md:h-9 min-w-[34px] cursor-pointer rounded-md border px-2 font-mono text-xs transition-colors",
                          draft.class_parallel === cls
                            ? "border-[#3288C8]/50 bg-[#EAF4FB] font-medium text-[#0B5AA2] dark:border-[#38BDF8]/50 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                            : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#F4F7FA] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                        )}
                      >
                        {cls}
                      </button>
                    ))}
                  </div>
                </div>
                {formErrors.class_parallel && (
                  <p className="text-xs text-[#C81E1E]">
                    {formErrors.class_parallel}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="sch-name">Nama Mata Kuliah</Label>
                <Input
                  id="sch-name"
                  required
                  value={draft.course_name}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      course_name: e.target.value,
                    }))
                  }
                  placeholder="Penelitian Operasional I"
                />
                {formErrors.course_name && (
                  <p className="text-xs text-[#C81E1E]">
                    {formErrors.course_name}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-sks">SKS (1–6)</Label>
                <Input
                  id="sch-sks"
                  type="number"
                  min={1}
                  max={6}
                  required
                  value={draft.sks}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, sks: e.target.value }))
                  }
                  className="font-mono tabular-nums"
                />
                {formErrors.sks && (
                  <p className="text-xs text-[#C81E1E]">{formErrors.sks}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-sem">Semester (1–8)</Label>
                <Select
                  id="sch-sem"
                  value={draft.semester}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, semester: e.target.value }))
                  }
                >
                  {ACADEMIC_SEMESTERS.map((sem) => (
                    <option key={sem} value={String(sem)}>
                      Semester {sem}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-day">Hari Kuliah</Label>
                <Select
                  id="sch-day"
                  value={draft.day_of_week}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      day_of_week: e.target
                        .value as (typeof ACADEMIC_DAYS)[number],
                    }))
                  }
                >
                  {ACADEMIC_DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-room">Ruangan</Label>
                <Input
                  id="sch-room"
                  required
                  value={draft.room}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, room: e.target.value }))
                  }
                  placeholder="GK2-304"
                  className="font-mono"
                />
                {formErrors.room && (
                  <p className="text-xs text-[#C81E1E]">{formErrors.room}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-start">Jam Mulai</Label>
                <Input
                  id="sch-start"
                  type="time"
                  required
                  value={draft.start_time}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      start_time: e.target.value,
                    }))
                  }
                  className="font-mono tabular-nums"
                />
                {formErrors.start_time && (
                  <p className="text-xs text-[#C81E1E]">
                    {formErrors.start_time}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sch-end">Jam Selesai</Label>
                <Input
                  id="sch-end"
                  type="time"
                  required
                  value={draft.end_time}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, end_time: e.target.value }))
                  }
                  className="font-mono tabular-nums"
                />
                {formErrors.end_time && (
                  <p className="text-xs text-[#C81E1E]">
                    {formErrors.end_time}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <RoomAvailabilityPicker
                  campusRooms={roomList}
                  bookings={classBookings}
                  dayOrDate={draft.day_of_week}
                  startTime={draft.start_time}
                  endTime={draft.end_time}
                  selectedRoom={draft.room}
                  excludeBookingId={
                    draft.mode === "edit" ? draft.id : undefined
                  }
                  onSelectRoom={(code) =>
                    setDraft((prev) => ({ ...prev, room: code }))
                  }
                />
              </div>

              {manualClassDraftAudit &&
                manualClassDraftAudit.issues.length > 0 && (
                  <div className="sm:col-span-2 rounded-lg border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]">
                    <p className="font-semibold">
                      Peringatan Potensi Tabrakan Jadwal Kuliah:
                    </p>
                    <ul className="mt-1 flex flex-col gap-1">
                      {manualClassDraftAudit.issues.map((iss, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <AlertCircle
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{iss.message}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="sch-lecturer">Dosen Pengampu</Label>
                <Input
                  id="sch-lecturer"
                  required
                  value={draft.lecturer_name}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      lecturer_name: e.target.value,
                    }))
                  }
                  placeholder="Dr. Eng. Ratna Dewi, S.T., M.T."
                />
                {formErrors.lecturer_name && (
                  <p className="text-xs text-[#C81E1E]">
                    {formErrors.lecturer_name}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setScheduleModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSavingSchedule}>
                {isSavingSchedule ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : draft.mode === "edit" ? (
                  <span>Simpan Perubahan</span>
                ) : draft.mode === "duplicate" ? (
                  <span>Simpan Kelas Paralel</span>
                ) : (
                  <span>Terbitkan Jadwal</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* PDF Preview Modal inside Prodi Admin Panel */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      >
        <DialogContent className="h-[92dvh] w-[calc(100vw-1rem)] max-w-5xl p-0 sm:h-[88vh] sm:w-[92vw]">
          {previewDoc && (
            <>
              <DialogHeader className="shrink-0 bg-white dark:bg-[#111827]">
                <DialogTitle className="line-clamp-2">
                  {previewDoc.title}
                </DialogTitle>
                <DialogDescription>
                  {normalizeCategoryLabel(previewDoc.category)} ·{" "}
                  {formatIndonesianDate(previewDoc.published_at)}
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 min-h-0 bg-[#F4F7FA] p-3 dark:bg-[#0B1120]">
                <ResponsivePdfViewer
                  fileUrl={previewDoc.pdf_url}
                  title={previewDoc.title}
                  className="h-full"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <ProdiExcelImportModal
        open={classExcelModalOpen}
        onOpenChange={setClassExcelModalOpen}
        variant="class"
        campusRooms={roomList}
        existingSchedules={schedules}
        existingExams={examList}
        onPublishedClassSchedules={(rows, message) => {
          setSchedules(sortSchedules(rows));
          setFeedbackBanner({ type: "success", text: message });
        }}
      />
    </div>
  );
}
