"use client";

import * as React from "react";
import {
  AlertCircle,
  BookOpen,
  Building2,
  CalendarDays,
  Clock,
  Database,
  FileSpreadsheet,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { ProdiExcelImportModal } from "@/components/academic/ProdiExcelImportModal";
import {
  ProdiRoomManagementTab,
  RoomAvailabilityPicker,
} from "@/components/academic/ProdiRoomManagementTab";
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
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  deleteProdiExamScheduleAction,
  saveProdiExamScheduleAction,
  seedSampleExamSchedulesAction,
} from "@/app/dosen/prodi/actions";
import { formatScheduleRange, formatScheduleTime } from "@/lib/academic/filter";
import {
  formatIndonesianExamLongDate,
  makeCourseParallelKey,
} from "@/lib/academic/personal-schedule";
import {
  auditExamScheduleDrafts,
  inferCourseSemester,
  normalizeRoomKey,
  type OccupiedSlotBooking,
} from "@/lib/academic/prodi-conflict-engine";
import {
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

export interface ProdiExamManagementTabProps {
  exams: ExamScheduleRow[];
  setExams: React.Dispatch<React.SetStateAction<ExamScheduleRow[]>>;
  schedules: AcademicScheduleRow[];
  campusRooms: CampusRoomRow[];
  setCampusRooms: React.Dispatch<React.SetStateAction<CampusRoomRow[]>>;
  onBanner: (banner: { type: "success" | "error"; text: string } | null) => void;
}

export function ProdiExamManagementTab({
  exams,
  setExams,
  schedules,
  campusRooms,
  setCampusRooms,
  onBanner,
}: ProdiExamManagementTabProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [filterType, setFilterType] = React.useState<"ALL" | ExamType>("ALL");
  const [roomFilter, setRoomFilter] = React.useState<string>("ALL");
  const [isSeeding, setIsSeeding] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [excelModalOpen, setExcelModalOpen] = React.useState(false);
  const [roomModalOpen, setRoomModalOpen] = React.useState(false);

  // Add / Edit Exam Modal State
  const [modalOpen, setModalOpen] = React.useState(false);
  const [draftId, setDraftId] = React.useState<string | undefined>(undefined);
  const [examType, setExamType] = React.useState<ExamType>("UTS");
  const [courseCode, setCourseCode] = React.useState("");
  const [courseName, setCourseName] = React.useState("");
  const [classParallel, setClassParallel] = React.useState("RA");
  const [academicYear, setAcademicYear] = React.useState("2026/2027 Ganjil");
  const [examDate, setExamDate] = React.useState("2026-12-14");
  const [startTime, setStartTime] = React.useState("08:00");
  const [endTime, setEndTime] = React.useState("10:00");
  const [room, setRoom] = React.useState("GK2-304");
  const [examMode, setExamMode] = React.useState<ExamMode>("Close Book");
  const [notes, setNotes] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [isSaving, setIsSaving] = React.useState(false);

  const roomByKey = React.useMemo(() => {
    const map = new Map<string, CampusRoomRow>();
    for (const r of campusRooms) {
      map.set(normalizeRoomKey(r.room_code), r);
    }
    return map;
  }, [campusRooms]);

  const activeRooms = React.useMemo(
    () => campusRooms.filter((r) => r.is_active),
    [campusRooms]
  );

  const hasSeedFallbackRows = React.useMemo(
    () =>
      exams.length === 0 ||
      exams.some((row) => !/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(row.id)),
    [exams]
  );

  const filteredExams = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const targetRoomKey =
      roomFilter === "ALL" ? null : normalizeRoomKey(roomFilter);

    return [...exams]
      .filter((item) => {
        if (filterType !== "ALL" && item.exam_type !== filterType) return false;
        if (targetRoomKey && normalizeRoomKey(item.room) !== targetRoomKey) {
          return false;
        }
        if (!q) return true;
        const matchedRoom = roomByKey.get(normalizeRoomKey(item.room));
        return (
          item.course_code.toLowerCase().includes(q) ||
          item.course_name.toLowerCase().includes(q) ||
          item.class_parallel.toLowerCase().includes(q) ||
          item.room.toLowerCase().includes(q) ||
          (matchedRoom?.building.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const d = a.exam_date.localeCompare(b.exam_date);
        if (d !== 0) return d;
        const t = formatScheduleTime(a.start_time).localeCompare(
          formatScheduleTime(b.start_time)
        );
        if (t !== 0) return t;
        return a.course_code.localeCompare(b.course_code);
      });
  }, [exams, searchQuery, filterType, roomFilter, roomByKey]);

  const openCreateModal = () => {
    setDraftId(undefined);
    setExamType(filterType === "UAS" ? "UAS" : "UTS");
    const firstSch = schedules[0];
    setCourseCode(firstSch?.course_code ?? "TI2103");
    setCourseName(firstSch?.course_name ?? "Penelitian Operasional I");
    setClassParallel(firstSch?.class_parallel ?? "RA");
    setAcademicYear("2026/2027 Ganjil");
    setExamDate(filterType === "UAS" ? "2027-01-14" : "2026-12-14");
    setStartTime("08:00");
    setEndTime("10:00");
    setRoom(firstSch?.room ?? activeRooms[0]?.room_code ?? "GK2-304");
    setExamMode("Close Book");
    setNotes("");
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEditModal = (row: ExamScheduleRow) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(row.id);
    setDraftId(isUuid ? row.id : undefined);
    setExamType(row.exam_type);
    setCourseCode(row.course_code);
    setCourseName(row.course_name);
    setClassParallel(row.class_parallel);
    setAcademicYear(row.academic_year);
    setExamDate(row.exam_date);
    setStartTime(formatScheduleTime(row.start_time));
    setEndTime(formatScheduleTime(row.end_time));
    setRoom(row.room);
    setExamMode(row.exam_mode);
    setNotes(row.notes ?? "");
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleQuickFillFromCourse = (scheduleKey: string) => {
    if (!scheduleKey) return;
    const found = schedules.find(
      (s) =>
        makeCourseParallelKey(s.course_code, s.class_parallel) === scheduleKey
    );
    if (!found) return;
    setCourseCode(found.course_code);
    setCourseName(found.course_name);
    setClassParallel(found.class_parallel);
    setRoom(found.room);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setFieldErrors({});
    onBanner(null);

    try {
      const result = await saveProdiExamScheduleAction({
        id: draftId,
        exam_type: examType,
        course_code: courseCode,
        course_name: courseName,
        class_parallel: classParallel,
        academic_year: academicYear,
        exam_date: examDate,
        start_time: startTime,
        end_time: endTime,
        room,
        exam_mode: examMode,
        notes,
      });

      if (!result.ok || !result.data) {
        setFieldErrors(result.fieldErrors ?? {});
        onBanner({ type: "error", text: result.message });
        return;
      }

      const saved = result.data;
      setExams((prev) => {
        const rest = prev.filter(
          (item) =>
            item.id !== saved.id &&
            !(
              item.exam_type === saved.exam_type &&
              makeCourseParallelKey(item.course_code, item.class_parallel) ===
                makeCourseParallelKey(saved.course_code, saved.class_parallel)
            )
        );
        return [...rest, saved];
      });
      setModalOpen(false);
      onBanner({ type: "success", text: result.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (row: ExamScheduleRow) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(row.id)) {
      onBanner({
        type: "error",
        text: "Data contoh bawaan belum disimpan ke database. Klik Muat Contoh terlebih dahulu.",
      });
      return;
    }

    const confirmed = window.confirm(
      `Hapus jadwal ${row.exam_type} ${row.course_code} (${row.class_parallel})?`
    );
    if (!confirmed) return;

    setDeletingId(row.id);
    onBanner(null);
    try {
      const result = await deleteProdiExamScheduleAction(row.id);
      if (!result.ok) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      setExams((prev) => prev.filter((item) => item.id !== row.id));
      onBanner({ type: "success", text: result.message });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSeedExams = async () => {
    setIsSeeding(true);
    onBanner(null);
    try {
      const result = await seedSampleExamSchedulesAction();
      if (!result.ok) {
        onBanner({ type: "error", text: result.message });
        return;
      }
      if (result.data && result.data.length > 0) {
        setExams(result.data);
      }
      onBanner({ type: "success", text: result.message });
    } finally {
      setIsSeeding(false);
    }
  };

  const examBookings = React.useMemo<OccupiedSlotBooking[]>(
    () =>
      exams.map((e) => ({
        id: e.id,
        dayOrDate: e.exam_date,
        start_time: e.start_time,
        end_time: e.end_time,
        room: e.room,
        label: `${e.exam_type} ${e.course_code} (${e.class_parallel})`,
      })),
    [exams]
  );

  const manualDraftAudit = React.useMemo(() => {
    if (!modalOpen || !courseCode.trim() || !examDate) return null;
    const peerExams = exams.filter((e) => e.id !== draftId);
    const report = auditExamScheduleDrafts(
      [
        {
          draftId: draftId ?? "manual-exam",
          rowNumber: 1,
          exam_type: examType,
          course_code: courseCode.trim().toUpperCase(),
          course_name: courseName.trim() || courseCode.trim(),
          semester: inferCourseSemester(courseCode, null, schedules),
          class_parallel: classParallel.trim().toUpperCase(),
          academic_year: academicYear,
          exam_date: examDate,
          start_time: startTime,
          end_time: endTime,
          room: room.trim().toUpperCase(),
          exam_mode: examMode,
          notes,
          lecturer_name: "",
        },
      ],
      schedules,
      peerExams
    );
    return report.rows[0] ?? null;
  }, [
    modalOpen,
    courseCode,
    courseName,
    examType,
    classParallel,
    academicYear,
    examDate,
    startTime,
    endTime,
    room,
    examMode,
    notes,
    exams,
    draftId,
    schedules,
  ]);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Simplified Unified Toolbar (Jadwal Ujian + Ruangan in One Place) */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] sm:w-60 sm:flex-initial">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              aria-label="Cari jadwal ujian atau ruangan"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari MK, kelas, ruang, gedung..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-1">
            {(["ALL", "UTS", "UAS"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilterType(t)}
                className={cn(
                  "min-h-[36px] cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors",
                  filterType === t
                    ? "border-[#0B5AA2] bg-[#0B5AA2] text-white dark:border-[#38BDF8] dark:bg-[#1D6FBF]"
                    : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#F4F7FA] dark:border-[#334155] dark:bg-[#111827] dark:text-[#CBD5E1]"
                )}
              >
                {t === "ALL" ? "Semua" : t}
              </button>
            ))}
          </div>

          <Select
            aria-label="Filter ruangan ujian"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            wrapperClassName="w-full sm:w-48"
          >
            <option value="ALL">
              Semua Ruangan ({activeRooms.length} aktif)
            </option>
            {activeRooms.map((r) => (
              <option key={r.id} value={r.room_code}>
                {r.room_code} — {r.capacity} kursi
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRoomModalOpen(true)}
          >
            <Building2 aria-hidden="true" />
            <span>Ruangan ({activeRooms.length})</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExcelModalOpen(true)}
          >
            <FileSpreadsheet aria-hidden="true" />
            <span>Perbarui via Excel</span>
          </Button>
          {hasSeedFallbackRows && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSeeding}
              onClick={handleSeedExams}
            >
              {isSeeding ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Database aria-hidden="true" />
              )}
              <span>Muat Contoh</span>
            </Button>
          )}
          <Button type="button" size="sm" onClick={openCreateModal}>
            <Plus aria-hidden="true" />
            <span>Tambah Ujian</span>
          </Button>
        </div>
      </div>

      {/* Unified Exam & Room Table / Mobile Cards */}
      {filteredExams.length === 0 ? (
        <div className="rounded-xl border border-[#DCE4EE] bg-white px-6 py-10 text-center text-[13px] text-slate-500 dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
          Belum ada jadwal ujian UTS/UAS untuk filter pencarian atau ruangan
          ini.
        </div>
      ) : (
        <>
          <div className="hidden md:block">
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipe</TableHead>
                    <TableHead>Mata Kuliah &amp; Kelas</TableHead>
                    <TableHead>Jadwal &amp; Ruangan</TableHead>
                    <TableHead>Sifat Ujian</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredExams.map((row) => {
                    const roomMeta = roomByKey.get(normalizeRoomKey(row.room));
                    return (
                      <TableRow key={row.id}>
                        <TableCell className="whitespace-nowrap">
                          <Badge
                            variant={row.exam_type === "UTS" ? "primary" : "gold"}
                          >
                            {row.exam_type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded border border-slate-200/80 bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-slate-800 dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#38BDF8]">
                                {row.course_code}
                              </span>
                              <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#111827] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]">
                                Kelas {row.class_parallel}
                              </span>
                            </div>
                            <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                              {row.course_name}
                            </span>
                            {row.notes && (
                              <span className="text-[11px] text-slate-500 dark:text-[#94A3B8] line-clamp-1">
                                {row.notes}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5 text-slate-800 dark:text-[#F1F5F9]">
                              <span className="font-medium">
                                {formatIndonesianExamLongDate(row.exam_date)}
                              </span>
                              <span className="text-slate-300 dark:text-[#475569]">
                                ·
                              </span>
                              <span className="font-mono tabular-nums text-slate-600 dark:text-[#CBD5E1]">
                                {formatScheduleRange(
                                  row.start_time,
                                  row.end_time
                                )}{" "}
                                WIB
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded border border-[#3288C8]/25 bg-[#EAF4FB]/70 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0B5AA2] dark:border-[#38BDF8]/30 dark:bg-[#0F2942] dark:text-[#7DD3FC]">
                                <MapPin
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{row.room}</span>
                              </span>
                              {roomMeta && (
                                <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                                  {roomMeta.building} · {roomMeta.capacity} kursi
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          <Badge variant="muted">{row.exam_mode}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${row.exam_type} ${row.course_code}`}
                              onClick={() => openEditModal(row)}
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Hapus ${row.exam_type} ${row.course_code}`}
                              disabled={deletingId === row.id}
                              onClick={() => handleDelete(row)}
                              className="text-slate-500 hover:bg-[#FEF2F2] hover:text-[#C81E1E] dark:hover:bg-[#2C1215] dark:hover:text-[#F87171]"
                            >
                              {deletingId === row.id ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          </div>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredExams.map((row) => {
              const roomMeta = roomByKey.get(normalizeRoomKey(row.room));
              return (
                <article
                  key={row.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-[#DCE4EE] bg-white p-4 dark:border-[#1E293B] dark:bg-[#111827]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={row.exam_type === "UTS" ? "primary" : "gold"}
                      >
                        {row.exam_type}
                      </Badge>
                      <Badge variant="code">
                        {row.course_code} • {row.class_parallel}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openEditModal(row)}
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={deletingId === row.id}
                        onClick={() => handleDelete(row)}
                        className="text-[#C81E1E] dark:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
                    {row.course_name}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-[#CBD5E1]">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
                      <span>{formatIndonesianExamLongDate(row.exam_date)}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
                      <span>
                        {formatScheduleRange(row.start_time, row.end_time)} WIB
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                      <MapPin className="h-3.5 w-3.5" />
                      <span>
                        {row.room}
                        {roomMeta ? ` (${roomMeta.capacity} kursi)` : ""}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
                      <span>{row.exam_mode}</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {/* Create / Edit Prodi Exam & Room Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {draftId
                ? "Edit Jadwal & Ruangan Ujian"
                : "Tambah Jadwal & Ruangan Ujian Prodi"}
            </DialogTitle>
            <DialogDescription>
              Pilih tanggal dan jam ujian untuk melihat rekomendasi ruangan yang
              kosong secara otomatis.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSave}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 overflow-y-auto px-4 py-4 sm:grid-cols-2 sm:px-5">
              {schedules.length > 0 && !draftId && (
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <Label htmlFor="prodi-exam-prefill">
                    Isi Cepat dari Daftar Jadwal Kuliah Prodi
                  </Label>
                  <Select
                    id="prodi-exam-prefill"
                    defaultValue=""
                    onChange={(e) => handleQuickFillFromCourse(e.target.value)}
                  >
                    <option value="">— Pilih MK &amp; Kelas Paralel —</option>
                    {schedules.map((s) => {
                      const k = makeCourseParallelKey(
                        s.course_code,
                        s.class_parallel
                      );
                      return (
                        <option key={s.id} value={k}>
                          {s.course_code} ({s.class_parallel}) — {s.course_name}
                        </option>
                      );
                    })}
                  </Select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prodi-exam-type">Jenis Ujian</Label>
                <Select
                  id="prodi-exam-type"
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as ExamType)}
                >
                  {EXAM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prodi-exam-mode">Sifat Ujian</Label>
                <Select
                  id="prodi-exam-mode"
                  value={examMode}
                  onChange={(e) => setExamMode(e.target.value as ExamMode)}
                >
                  {EXAM_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prodi-exam-code">Kode Mata Kuliah</Label>
                <Input
                  id="prodi-exam-code"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                  placeholder="TI2103"
                  className="font-mono uppercase"
                />
                {fieldErrors.course_code && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.course_code}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prodi-exam-parallel">Kelas Paralel</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="prodi-exam-parallel"
                    required
                    value={classParallel}
                    onChange={(e) =>
                      setClassParallel(e.target.value.toUpperCase())
                    }
                    placeholder="RA"
                    className="font-mono uppercase"
                  />
                  <div className="flex items-center gap-1 shrink-0">
                    {DEFAULT_PARALLEL_CLASSES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setClassParallel(c)}
                        className={cn(
                          "h-9 min-w-[32px] cursor-pointer rounded-md border px-1.5 font-mono text-xs",
                          classParallel === c
                            ? "border-[#3288C8]/50 bg-[#EAF4FB] font-semibold text-[#0B5AA2] dark:border-[#38BDF8]/50 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                            : "border-[#DCE4EE] bg-white text-[#606F86] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]"
                        )}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="prodi-exam-name">Nama Mata Kuliah</Label>
                <Input
                  id="prodi-exam-name"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Penelitian Operasional I"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="prodi-exam-date">Tanggal Ujian</Label>
                <Input
                  id="prodi-exam-date"
                  type="date"
                  required
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="font-mono tabular-nums"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="prodi-exam-start">Jam Mulai</Label>
                  <Input
                    id="prodi-exam-start"
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="prodi-exam-end">Jam Selesai</Label>
                  <Input
                    id="prodi-exam-end"
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </div>
              </div>
              {fieldErrors.end_time && (
                <p className="sm:col-span-2 text-xs text-[#C81E1E]">
                  {fieldErrors.end_time}
                </p>
              )}

              {/* Unified Room Input + 1-Click Empty Room Suggestions */}
              <div className="sm:col-span-2 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="prodi-exam-room">Ruang Ujian</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      setRoomModalOpen(true);
                    }}
                    className="cursor-pointer text-[11px] font-medium text-[#0B5AA2] hover:underline dark:text-[#38BDF8]"
                  >
                    + Kelola Daftar Ruangan
                  </button>
                </div>
                <Input
                  id="prodi-exam-room"
                  required
                  value={room}
                  onChange={(e) => setRoom(e.target.value.toUpperCase())}
                  placeholder="GK2-304"
                  className="font-mono uppercase"
                />
                <RoomAvailabilityPicker
                  campusRooms={campusRooms}
                  bookings={examBookings}
                  dayOrDate={examDate}
                  startTime={startTime}
                  endTime={endTime}
                  selectedRoom={room}
                  excludeBookingId={draftId}
                  onSelectRoom={(code) => setRoom(code)}
                />
              </div>

              {manualDraftAudit && manualDraftAudit.issues.length > 0 && (
                <div className="sm:col-span-2 rounded-lg border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]">
                  <p className="font-semibold">
                    Peringatan Potensi Tabrakan Jadwal / Ruangan:
                  </p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {manualDraftAudit.issues.map((iss, idx) => (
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
                <Label htmlFor="prodi-exam-notes">
                  Ketentuan / Catatan Ujian (Opsional)
                </Label>
                <Input
                  id="prodi-exam-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Wajib membawa KTM asli dan kalkulator saintifik"
                />
              </div>
            </div>

            <DialogFooter className="shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Jadwal Ujian</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Integrated Room Management Dialog inside Jadwal UTS / UAS */}
      <Dialog open={roomModalOpen} onOpenChange={setRoomModalOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1rem)] max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2
                className="h-5 w-5 text-[#0B5AA2] dark:text-[#38BDF8]"
                aria-hidden="true"
              />
              <span>Daftar &amp; Kapasitas Ruangan Ujian / Kuliah</span>
            </DialogTitle>
            <DialogDescription>
              Kelola ketersediaan ruangan gedung kuliah dan laboratorium ITERA
              yang dipakai otomatis pada penjadwalan ujian &amp; template Excel.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            <ProdiRoomManagementTab
              rooms={campusRooms}
              setRooms={setCampusRooms}
              schedules={schedules}
              exams={exams}
              onBanner={onBanner}
            />
          </div>
        </DialogContent>
      </Dialog>

      <ProdiExcelImportModal
        open={excelModalOpen}
        onOpenChange={setExcelModalOpen}
        variant="exam"
        campusRooms={campusRooms}
        existingSchedules={schedules}
        existingExams={exams}
        onPublishedExamSchedules={(rows, message) => {
          setExams(rows);
          onBanner({ type: "success", text: message });
        }}
      />
    </div>
  );
}
