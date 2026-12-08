"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { RoomAvailabilityPicker } from "@/components/academic/ProdiRoomManagementTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  bulkPublishClassSchedulesAction,
  bulkPublishExamSchedulesAction,
} from "@/app/dosen/prodi/actions";
import {
  buildClassScheduleTemplateXlsx,
  buildExamScheduleTemplateXlsx,
  parseClassScheduleExcel,
  parseExamScheduleExcel,
  type ParsedClassScheduleExcelRow,
  type ParsedExamScheduleExcelRow,
} from "@/lib/academic/excel-xlsx";
import { formatScheduleRange } from "@/lib/academic/filter";
import { formatIndonesianExamLongDate } from "@/lib/academic/personal-schedule";
import {
  auditClassScheduleDrafts,
  auditExamScheduleDrafts,
  type OccupiedSlotBooking,
} from "@/lib/academic/prodi-conflict-engine";
import {
  ACADEMIC_DAYS,
  ACADEMIC_SEMESTERS,
  DEFAULT_PARALLEL_CLASSES,
  EXAM_MODES,
  EXAM_TYPES,
} from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  CampusRoomRow,
  ExamMode,
  ExamScheduleRow,
  ExamType,
} from "@/types/database";
import { cn } from "@/lib/utils";

export function triggerXlsxDownload(bytes: Uint8Array, fileName: string): void {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadClassScheduleTemplate(
  rooms: CampusRoomRow[],
  existingSchedules: AcademicScheduleRow[] = []
): void {
  const bytes = buildClassScheduleTemplateXlsx(rooms, existingSchedules);
  triggerXlsxDownload(bytes, "Template_Jadwal_Kuliah_TI_ITERA.xlsx");
}

export function downloadExamScheduleTemplate(
  rooms: CampusRoomRow[],
  existingExams: ExamScheduleRow[] = [],
  existingSchedules: AcademicScheduleRow[] = []
): void {
  const bytes = buildExamScheduleTemplateXlsx(
    rooms,
    existingExams,
    existingSchedules
  );
  triggerXlsxDownload(bytes, "Template_Jadwal_UTS_UAS_TI_ITERA.xlsx");
}

export interface ProdiExcelImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variant: "class" | "exam";
  campusRooms: CampusRoomRow[];
  existingSchedules: AcademicScheduleRow[];
  existingExams?: ExamScheduleRow[];
  onPublishedClassSchedules?: (
    rows: AcademicScheduleRow[],
    message: string
  ) => void;
  onPublishedExamSchedules?: (
    rows: ExamScheduleRow[],
    message: string
  ) => void;
}

export function ProdiExcelImportModal({
  open,
  onOpenChange,
  variant,
  campusRooms,
  existingSchedules,
  existingExams = [],
  onPublishedClassSchedules,
  onPublishedExamSchedules,
}: ProdiExcelImportModalProps) {
  const [uploadedFileName, setUploadedFileName] = React.useState<string | null>(
    null
  );
  const [parseError, setParseError] = React.useState<string | null>(null);
  const [isParsing, setIsParsing] = React.useState(false);
  const [isPublishing, setIsPublishing] = React.useState(false);
  const [showOnlyConflicts, setShowOnlyConflicts] = React.useState(false);
  const [editingDraftId, setEditingDraftId] = React.useState<string | null>(
    null
  );

  const [classDrafts, setClassDrafts] = React.useState<
    ParsedClassScheduleExcelRow[]
  >([]);
  const [examDrafts, setExamDrafts] = React.useState<
    ParsedExamScheduleExcelRow[]
  >([]);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const resetStaging = () => {
    setUploadedFileName(null);
    setParseError(null);
    setClassDrafts([]);
    setExamDrafts([]);
    setShowOnlyConflicts(false);
    setEditingDraftId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleModalOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetStaging();
    }
    onOpenChange(nextOpen);
  };

  const handleDownloadTemplate = () => {
    if (variant === "class") {
      downloadClassScheduleTemplate(campusRooms, existingSchedules);
    } else {
      downloadExamScheduleTemplate(
        campusRooms,
        existingExams,
        existingSchedules
      );
    }
  };

  const processExcelFile = async (file: File) => {
    setParseError(null);
    setEditingDraftId(null);

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setParseError(
        "Format berkas belum sesuai. Unggah file Excel berformat resmi .xlsx."
      );
      return;
    }

    setIsParsing(true);
    try {
      const buffer = await file.arrayBuffer();
      if (variant === "class") {
        const rows = await parseClassScheduleExcel(buffer);
        if (rows.length === 0) {
          setParseError(
            "Tidak ditemukan baris data jadwal kuliah di dalam file Excel tersebut."
          );
          return;
        }
        setClassDrafts(rows);
        setUploadedFileName(file.name);
      } else {
        const rows = await parseExamScheduleExcel(buffer);
        if (rows.length === 0) {
          setParseError(
            "Tidak ditemukan baris data jadwal ujian UTS/UAS di dalam file Excel tersebut."
          );
          return;
        }
        setExamDrafts(rows);
        setUploadedFileName(file.name);
      }
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : "Gagal membaca isi file Excel (.xlsx). Gunakan template resmi Prodi."
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await processExcelFile(file);
  };

  const handleDrop = async (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    await processExcelFile(file);
  };

  // Single unambiguous Update Schedule audit: checks all uploaded Excel rows for 3-way collisions
  const classAudit = React.useMemo(() => {
    if (variant !== "class") return null;
    return auditClassScheduleDrafts(classDrafts, []);
  }, [variant, classDrafts]);

  const examAudit = React.useMemo(() => {
    if (variant !== "exam") return null;
    return auditExamScheduleDrafts(examDrafts, existingSchedules, []);
  }, [variant, examDrafts, existingSchedules]);

  const totalCount =
    variant === "class"
      ? (classAudit?.totalCount ?? 0)
      : (examAudit?.totalCount ?? 0);
  const safeCount =
    variant === "class"
      ? (classAudit?.safeCount ?? 0)
      : (examAudit?.safeCount ?? 0);
  const conflictCount =
    variant === "class"
      ? (classAudit?.conflictCount ?? 0)
      : (examAudit?.conflictCount ?? 0);
  const isReadyToPublish =
    variant === "class"
      ? Boolean(classAudit?.isReadyToPublish)
      : Boolean(examAudit?.isReadyToPublish);

  const classBookings = React.useMemo<OccupiedSlotBooking[]>(() => {
    if (variant !== "class") return [];
    return classDrafts.map((r) => ({
      id: r.draftId,
      dayOrDate: r.day_of_week,
      start_time: r.start_time,
      end_time: r.end_time,
      room: r.room,
      label: `${r.course_code} (${r.class_parallel})`,
    }));
  }, [variant, classDrafts]);

  const examBookings = React.useMemo<OccupiedSlotBooking[]>(() => {
    if (variant !== "exam") return [];
    return examDrafts.map((r) => ({
      id: r.draftId,
      dayOrDate: r.exam_date,
      start_time: r.start_time,
      end_time: r.end_time,
      room: r.room,
      label: `${r.exam_type} ${r.course_code} (${r.class_parallel})`,
    }));
  }, [variant, examDrafts]);

  const updateClassDraft = (
    draftId: string,
    patch: Partial<ParsedClassScheduleExcelRow>
  ) => {
    setClassDrafts((prev) =>
      prev.map((item) =>
        item.draftId === draftId ? { ...item, ...patch } : item
      )
    );
  };

  const removeClassDraft = (draftId: string) => {
    setClassDrafts((prev) => prev.filter((item) => item.draftId !== draftId));
    if (editingDraftId === draftId) setEditingDraftId(null);
  };

  const updateExamDraft = (
    draftId: string,
    patch: Partial<ParsedExamScheduleExcelRow>
  ) => {
    setExamDrafts((prev) =>
      prev.map((item) =>
        item.draftId === draftId ? { ...item, ...patch } : item
      )
    );
  };

  const removeExamDraft = (draftId: string) => {
    setExamDrafts((prev) => prev.filter((item) => item.draftId !== draftId));
    if (editingDraftId === draftId) setEditingDraftId(null);
  };

  const handleUpdateSchedule = async () => {
    if (!isReadyToPublish) return;
    setIsPublishing(true);
    setParseError(null);

    try {
      if (variant === "class") {
        const result = await bulkPublishClassSchedulesAction(
          classDrafts,
          "replace"
        );
        if (!result.ok || !result.data) {
          setParseError(result.message);
          return;
        }
        onPublishedClassSchedules?.(result.data, result.message);
        handleModalOpenChange(false);
      } else {
        const result = await bulkPublishExamSchedulesAction(
          examDrafts,
          "replace"
        );
        if (!result.ok || !result.data) {
          setParseError(result.message);
          return;
        }
        onPublishedExamSchedules?.(result.data, result.message);
        handleModalOpenChange(false);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const visibleClassRows = React.useMemo(() => {
    const rows = classAudit?.rows ?? [];
    return showOnlyConflicts ? rows.filter((r) => r.hasConflict) : rows;
  }, [classAudit, showOnlyConflicts]);

  const visibleExamRows = React.useMemo(() => {
    const rows = examAudit?.rows ?? [];
    return showOnlyConflicts ? rows.filter((r) => r.hasConflict) : rows;
  }, [examAudit, showOnlyConflicts]);

  return (
    <Dialog open={open} onOpenChange={handleModalOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1rem)] max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet
              className="h-5 w-5 text-[#0B5AA2] dark:text-[#38BDF8]"
              aria-hidden="true"
            />
            <span>
              {variant === "class"
                ? "Perbarui Jadwal Kuliah (.xlsx)"
                : "Perbarui Jadwal UTS / UAS (.xlsx)"}
            </span>
          </DialogTitle>
          <DialogDescription>
            Unggah file Excel jadwal terbaru. Sistem otomatis mendeteksi bila
            ada tabrakan kelas, ruangan, atau dosen sebelum jadwal diperbarui.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Compact Template Helper Bar */}
          <div className="flex flex-col gap-2 rounded-lg border border-[#DCE4EE] bg-[#F8FAFC] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E293B] dark:bg-[#0F172A]/90">
            <span className="text-xs text-slate-600 dark:text-[#CBD5E1]">
              Template otomatis memuat jadwal &amp; daftar ruangan aktif saat
              ini.
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={handleDownloadTemplate}
            >
              <Download aria-hidden="true" />
              <span>Unduh Template (.xlsx)</span>
            </Button>
          </div>

          {/* Direct Excel Upload Dropzone */}
          <label
            htmlFor={`excel-upload-${variant}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#3288C8]/50 bg-white px-4 py-5 text-center transition-colors hover:border-[#0B5AA2] hover:bg-[#EAF4FB]/35 dark:border-[#334155] dark:bg-[#111827] dark:hover:border-[#38BDF8] dark:hover:bg-[#162032]"
          >
            <input
              ref={fileInputRef}
              id={`excel-upload-${variant}`}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={handleFileChange}
              className="sr-only"
            />
            {isParsing ? (
              <Loader2
                className="h-5 w-5 animate-spin text-[#0B5AA2] dark:text-[#38BDF8]"
                aria-hidden="true"
              />
            ) : (
              <Upload
                className="h-5 w-5 text-[#0B5AA2] dark:text-[#38BDF8]"
                aria-hidden="true"
              />
            )}
            <span className="text-xs font-semibold text-slate-800 dark:text-[#F1F5F9]">
              {uploadedFileName
                ? `File terpilih: ${uploadedFileName} (Klik untuk ganti file)`
                : "Upload file Excel (.xlsx) — klik atau tarik berkas ke sini"}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Setelah diunggah, klik tombol Perbarui Jadwal di bawah
            </span>
          </label>

          {/* Error Banner */}
          {parseError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#C81E1E]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{parseError}</span>
            </div>
          )}

          {/* Anti-Collision Check Results */}
          {totalCount > 0 && (
            <div className="flex flex-col gap-3">
              {/* Audit Summary Header */}
              <div
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5",
                  conflictCount > 0
                    ? "border-[#C81E1E]/35 bg-[#FEF2F2]/80 dark:border-[#F87171]/35 dark:bg-[#2C1215]/60"
                    : "border-emerald-300/70 bg-emerald-50/80 dark:border-[#34D399]/35 dark:bg-[#0A2920]/70"
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {conflictCount > 0 ? (
                    <ShieldAlert
                      className="h-4 w-4 shrink-0 text-[#C81E1E] dark:text-[#F87171]"
                      aria-hidden="true"
                    />
                  ) : (
                    <ShieldCheck
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-[#34D399]"
                      aria-hidden="true"
                    />
                  )}
                  <Badge variant="muted">{totalCount} Baris</Badge>
                  {conflictCount > 0 ? (
                    <>
                      <Badge variant="success">{safeCount} Aman</Badge>
                      <Badge variant="error">{conflictCount} Tabrakan</Badge>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-800 dark:text-[#6EE7B7]">
                      Tidak ada jadwal tabrakan — siap diperbarui
                    </span>
                  )}
                </div>

                {conflictCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowOnlyConflicts((prev) => !prev)}
                    className="cursor-pointer rounded-md border border-[#C81E1E]/30 bg-white px-2.5 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] dark:border-[#F87171]/40 dark:bg-[#111827] dark:text-[#FCA5A5]"
                  >
                    {showOnlyConflicts
                      ? `Tampilkan Semua (${totalCount})`
                      : `Lihat yang Tabrakan (${conflictCount})`}
                  </button>
                )}
              </div>

              {/* Staged Rows List (Class Variant) */}
              {variant === "class" && (
                <div className="flex flex-col gap-2">
                  {visibleClassRows.map((row) => {
                    const isEditing = editingDraftId === row.draftId;
                    return (
                      <article
                        key={row.draftId}
                        className={cn(
                          "flex flex-col gap-2 rounded-xl border p-3 transition-colors",
                          row.hasConflict
                            ? "border-[#C81E1E]/40 bg-[#FEF2F2]/60 dark:border-[#F87171]/45 dark:bg-[#2C1215]/45"
                            : "border-[#DCE4EE] bg-white dark:border-[#1E293B] dark:bg-[#111827]"
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] text-slate-400">
                                #{row.rowNumber}
                              </span>
                              <Badge variant="code">
                                {row.course_code || "?"}
                              </Badge>
                              <Badge variant="primary">
                                Kelas {row.class_parallel}
                              </Badge>
                              <Badge variant="muted">
                                Sem {row.semester} · {row.sks} SKS
                              </Badge>
                              {row.hasConflict && (
                                <Badge variant="error">Tabrakan</Badge>
                              )}
                            </div>
                            <h4 className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-[#F1F5F9]">
                              {row.course_name || "(Nama MK kosong)"}
                            </h4>
                            <p className="font-mono text-xs text-slate-600 dark:text-[#CBD5E1]">
                              {row.day_of_week || "-"},{" "}
                              {formatScheduleRange(
                                row.start_time,
                                row.end_time
                              )}{" "}
                              WIB · Ruang{" "}
                              <span className="font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                                {row.room || "-"}
                              </span>
                              {row.lecturer_name
                                ? ` · ${row.lecturer_name}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setEditingDraftId(
                                  isEditing ? null : row.draftId
                                )
                              }
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{isEditing ? "Selesai" : "Ubah"}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Hapus baris ${row.course_code}`}
                              onClick={() => removeClassDraft(row.draftId)}
                              className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        </div>

                        {row.issues.length > 0 && (
                          <ul className="flex flex-col gap-1 rounded-lg border border-[#C81E1E]/25 bg-white/90 px-3 py-2 text-xs text-[#B91C1C] dark:border-[#F87171]/30 dark:bg-[#1A0D10] dark:text-[#FCA5A5]">
                            {row.issues.map((iss, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <AlertCircle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{iss.message}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {isEditing && (
                          <div className="flex flex-col gap-2.5 rounded-lg border border-[#3288C8]/35 bg-white p-3 dark:border-[#38BDF8]/35 dark:bg-[#0F172A]">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Hari</Label>
                                <Select
                                  value={row.day_of_week}
                                  onChange={(e) =>
                                    updateClassDraft(row.draftId, {
                                      day_of_week: e.target.value,
                                    })
                                  }
                                >
                                  {ACADEMIC_DAYS.map((d) => (
                                    <option key={d} value={d}>
                                      {d}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Jam Mulai</Label>
                                <Input
                                  type="time"
                                  value={row.start_time}
                                  onChange={(e) =>
                                    updateClassDraft(row.draftId, {
                                      start_time: e.target.value,
                                    })
                                  }
                                  className="font-mono"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">
                                  Jam Selesai
                                </Label>
                                <Input
                                  type="time"
                                  value={row.end_time}
                                  onChange={(e) =>
                                    updateClassDraft(row.draftId, {
                                      end_time: e.target.value,
                                    })
                                  }
                                  className="font-mono"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">
                                  Kelas &amp; Sem
                                </Label>
                                <div className="flex items-center gap-1">
                                  <Select
                                    value={row.class_parallel}
                                    onChange={(e) =>
                                      updateClassDraft(row.draftId, {
                                        class_parallel: e.target.value,
                                      })
                                    }
                                  >
                                    {DEFAULT_PARALLEL_CLASSES.map((c) => (
                                      <option key={c} value={c}>
                                        {c}
                                      </option>
                                    ))}
                                  </Select>
                                  <Select
                                    value={String(row.semester)}
                                    onChange={(e) =>
                                      updateClassDraft(row.draftId, {
                                        semester: Number(e.target.value),
                                      })
                                    }
                                  >
                                    {ACADEMIC_SEMESTERS.map((s) => (
                                      <option key={s} value={String(s)}>
                                        S{s}
                                      </option>
                                    ))}
                                  </Select>
                                </div>
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Ruangan</Label>
                                <Input
                                  value={row.room}
                                  onChange={(e) =>
                                    updateClassDraft(row.draftId, {
                                      room: e.target.value.toUpperCase(),
                                    })
                                  }
                                  className="font-mono uppercase"
                                />
                              </div>
                            </div>

                            <RoomAvailabilityPicker
                              campusRooms={campusRooms}
                              bookings={classBookings}
                              dayOrDate={row.day_of_week}
                              startTime={row.start_time}
                              endTime={row.end_time}
                              selectedRoom={row.room}
                              excludeBookingId={row.draftId}
                              onSelectRoom={(code) =>
                                updateClassDraft(row.draftId, { room: code })
                              }
                            />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Staged Rows List (Exam Variant) */}
              {variant === "exam" && (
                <div className="flex flex-col gap-2">
                  {visibleExamRows.map((row) => {
                    const isEditing = editingDraftId === row.draftId;
                    return (
                      <article
                        key={row.draftId}
                        className={cn(
                          "flex flex-col gap-2 rounded-xl border p-3 transition-colors",
                          row.hasConflict
                            ? "border-[#C81E1E]/40 bg-[#FEF2F2]/60 dark:border-[#F87171]/45 dark:bg-[#2C1215]/45"
                            : "border-[#DCE4EE] bg-white dark:border-[#1E293B] dark:bg-[#111827]"
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] text-slate-400">
                                #{row.rowNumber}
                              </span>
                              <Badge
                                variant={
                                  row.exam_type === "UTS" ? "primary" : "gold"
                                }
                              >
                                {row.exam_type}
                              </Badge>
                              <Badge variant="code">
                                {row.course_code || "?"}
                              </Badge>
                              <Badge variant="primary">
                                Kelas {row.class_parallel}
                              </Badge>
                              {row.inferredSemester && (
                                <Badge variant="muted">
                                  Sem {row.inferredSemester}
                                </Badge>
                              )}
                              {row.hasConflict && (
                                <Badge variant="error">Tabrakan</Badge>
                              )}
                            </div>
                            <h4 className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-[#F1F5F9]">
                              {row.course_name || "(Nama MK kosong)"}
                            </h4>
                            <p className="font-mono text-xs text-slate-600 dark:text-[#CBD5E1]">
                              {formatIndonesianExamLongDate(row.exam_date)} ·{" "}
                              {formatScheduleRange(
                                row.start_time,
                                row.end_time
                              )}{" "}
                              WIB · Ruang{" "}
                              <span className="font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                                {row.room || "-"}
                              </span>{" "}
                              · {row.exam_mode}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setEditingDraftId(
                                  isEditing ? null : row.draftId
                                )
                              }
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>{isEditing ? "Selesai" : "Ubah"}</span>
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Hapus baris ${row.course_code}`}
                              onClick={() => removeExamDraft(row.draftId)}
                              className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                          </div>
                        </div>

                        {row.issues.length > 0 && (
                          <ul className="flex flex-col gap-1 rounded-lg border border-[#C81E1E]/25 bg-white/90 px-3 py-2 text-xs text-[#B91C1C] dark:border-[#F87171]/30 dark:bg-[#1A0D10] dark:text-[#FCA5A5]">
                            {row.issues.map((iss, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <AlertCircle
                                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{iss.message}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {isEditing && (
                          <div className="flex flex-col gap-2.5 rounded-lg border border-[#3288C8]/35 bg-white p-3 dark:border-[#38BDF8]/35 dark:bg-[#0F172A]">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-6">
                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Tipe</Label>
                                <Select
                                  value={row.exam_type}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      exam_type: e.target.value as ExamType,
                                    })
                                  }
                                >
                                  {EXAM_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="flex flex-col gap-1 sm:col-span-2">
                                <Label className="text-[11px]">
                                  Tanggal Ujian
                                </Label>
                                <Input
                                  type="date"
                                  value={row.exam_date}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      exam_date: e.target.value,
                                    })
                                  }
                                  className="font-mono"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Jam Mulai</Label>
                                <Input
                                  type="time"
                                  value={row.start_time}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      start_time: e.target.value,
                                    })
                                  }
                                  className="font-mono"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">
                                  Jam Selesai
                                </Label>
                                <Input
                                  type="time"
                                  value={row.end_time}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      end_time: e.target.value,
                                    })
                                  }
                                  className="font-mono"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Ruang</Label>
                                <Input
                                  value={row.room}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      room: e.target.value.toUpperCase(),
                                    })
                                  }
                                  className="font-mono uppercase"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">
                                  Kelas Paralel
                                </Label>
                                <Input
                                  value={row.class_parallel}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      class_parallel:
                                        e.target.value.toUpperCase(),
                                    })
                                  }
                                  className="font-mono uppercase"
                                />
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">
                                  Sifat Ujian
                                </Label>
                                <Select
                                  value={row.exam_mode}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      exam_mode: e.target.value as ExamMode,
                                    })
                                  }
                                >
                                  {EXAM_MODES.map((m) => (
                                    <option key={m} value={m}>
                                      {m}
                                    </option>
                                  ))}
                                </Select>
                              </div>

                              <div className="flex flex-col gap-1">
                                <Label className="text-[11px]">Catatan</Label>
                                <Input
                                  value={row.notes}
                                  onChange={(e) =>
                                    updateExamDraft(row.draftId, {
                                      notes: e.target.value,
                                    })
                                  }
                                  placeholder="Ketentuan ujian..."
                                />
                              </div>
                            </div>

                            <RoomAvailabilityPicker
                              campusRooms={campusRooms}
                              bookings={examBookings}
                              dayOrDate={row.exam_date}
                              startTime={row.start_time}
                              endTime={row.end_time}
                              selectedRoom={row.room}
                              excludeBookingId={row.draftId}
                              onSelectRoom={(code) =>
                                updateExamDraft(row.draftId, { room: code })
                              }
                            />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-500 dark:text-[#94A3B8]">
            {totalCount === 0
              ? "Pilih file Excel (.xlsx) untuk memeriksa tabrakan jadwal."
              : conflictCount > 0
                ? `Selesaikan ${conflictCount} baris tabrakan sebelum memperbarui jadwal.`
                : `${totalCount} baris jadwal siap diperbarui.`}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleModalOpenChange(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={!isReadyToPublish || isPublishing}
              onClick={handleUpdateSchedule}
            >
              {isPublishing ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  <span>Memperbarui...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 aria-hidden="true" />
                  <span>Perbarui Jadwal</span>
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
