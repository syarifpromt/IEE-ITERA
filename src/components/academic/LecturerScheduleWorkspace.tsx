"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Users,
} from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { updateLecturerExamNotesAction } from "@/app/dosen/actions";
import { formatScheduleRange } from "@/lib/academic/filter";
import {
  resolvePersonalClassSchedules,
  resolvePersonalExamSchedules,
  resolveTodayHighlight,
  type PersonalClassContext,
  type ResolvedPersonalExamItem,
} from "@/lib/academic/personal-schedule";
import { ACADEMIC_DAYS, EXAM_MODES } from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  ExamMode,
  ExamScheduleRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface LecturerScheduleWorkspaceProps {
  lecturerName: string;
  isProdiAdmin: boolean;
  initialClasses: PersonalClassContext[];
  academicSchedules: AcademicScheduleRow[];
  initialExamSchedules: ExamScheduleRow[];
  initialTab?: "mengajar" | "ujian";
}

export function LecturerScheduleWorkspace({
  lecturerName,
  isProdiAdmin,
  initialClasses,
  academicSchedules,
  initialExamSchedules,
  initialTab = "mengajar",
}: LecturerScheduleWorkspaceProps) {
  const [examRows, setExamRows] =
    React.useState<ExamScheduleRow[]>(initialExamSchedules);
  const [activeTab, setActiveTab] = React.useState<"mengajar" | "ujian">(
    initialTab
  );
  const [now, setNow] = React.useState<Date>(() => new Date());

  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Exam Notes & Mode Dialog State (Strictly Locked Date, Time & Room to Prodi)
  const [editingExam, setEditingExam] =
    React.useState<ResolvedPersonalExamItem | null>(null);
  const [examMode, setExamMode] = React.useState<ExamMode>("Close Book");
  const [examNotes, setExamNotes] = React.useState("");
  const [isSavingExam, setIsSavingExam] = React.useState(false);

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const scheduleSummary = React.useMemo(
    () => resolvePersonalClassSchedules(initialClasses, academicSchedules),
    [initialClasses, academicSchedules]
  );

  const personalExams = React.useMemo(
    () =>
      resolvePersonalExamSchedules(
        initialClasses,
        examRows,
        academicSchedules,
        now
      ),
    [initialClasses, examRows, academicSchedules, now]
  );

  const todayHighlight = React.useMemo(
    () => resolveTodayHighlight(scheduleSummary, personalExams, now),
    [scheduleSummary, personalExams, now]
  );

  const todaySessionIds = React.useMemo(() => {
    const map = new Map<string, "ongoing" | "upcoming" | "finished">();
    if (todayHighlight.isShowingToday) {
      for (const s of todayHighlight.sessions) {
        map.set(s.classId, s.liveState);
      }
    }
    return map;
  }, [todayHighlight]);

  const openExamNotesModal = (exam: ResolvedPersonalExamItem) => {
    setEditingExam(exam);
    setExamMode(exam.exam_mode);
    setExamNotes(exam.notes ?? "");
    setBanner(null);
  };

  const isEditingExamPersisted = Boolean(
    editingExam && /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(editingExam.id)
  );

  const handleSaveExamNotes = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingExam) return;

    if (!isEditingExamPersisted) {
      setBanner({
        type: "error",
        text: "Jadwal ujian ini masih berupa data contoh bawaan dan belum diterbitkan ke database oleh Pengelola Prodi.",
      });
      setEditingExam(null);
      return;
    }

    setIsSavingExam(true);
    setBanner(null);

    try {
      const result = await updateLecturerExamNotesAction({
        exam_id: editingExam.id,
        exam_mode: examMode,
        notes: examNotes,
      });

      if (!result.ok || !result.data) {
        setBanner({ type: "error", text: result.message });
        return;
      }

      const saved = result.data;
      setExamRows((prev) =>
        prev.map((row) => (row.id === saved.id ? saved : row))
      );
      setEditingExam(null);
      setBanner({
        type: "success",
        text: `Sifat ujian & ketentuan soal ${saved.exam_type} ${saved.course_code} (${saved.class_parallel}) berhasil diperbarui.`,
      });
    } finally {
      setIsSavingExam(false);
    }
  };

  const todayDirectCount = todayHighlight.isShowingToday
    ? todayHighlight.sessions.length
    : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
            Jadwal Mengajar &amp; Ujian Kelas — {lecturerName}
          </h1>
          <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
            Hari, jam, dan ruangan perkuliahan serta ujian ditetapkan terpusat
            oleh Pengelola Prodi agar bebas tabrakan antar angkatan; Anda dapat
            melengkapi sifat &amp; ketentuan soal ujian pada kelas yang diampu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isProdiAdmin && (
            <Button asChild variant="outline" size="sm">
              <Link href="/dosen/prodi">Kelola Jadwal Seluruh Prodi</Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href="/dosen">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              <span>Kelas Saya</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
          <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
            Kelas Diampu
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-bold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
              {scheduleSummary.totalClasses}
            </span>
            <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              Kelas Aktif
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
          <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
            Total Beban Mengajar
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
              {scheduleSummary.totalSks}
            </span>
            <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              SKS Terjadwal
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
          <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
            Mengajar Hari Ini ({todayHighlight.wibDayName})
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-bold tabular-nums text-[#059669] dark:text-[#34D399]">
              {todayDirectCount}
            </span>
            <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              Sesi Kelas
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
          <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
            Jadwal UTS &amp; UAS Kelas
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-xl font-bold tabular-nums text-[#C9A236] dark:text-[#FBBF24]">
              {personalExams.length}
            </span>
            <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              Sesi Terdaftar
            </span>
          </div>
        </div>
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs leading-5",
            banner.type === "error"
              ? "animate-iee-shake border-[#C81E1E]/30 bg-[#FEF2F2] text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
              : "animate-iee-fade-up border-[#059669]/30 bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
          )}
        >
          {banner.type === "error" ? (
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="animate-iee-check-pop mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {initialClasses.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-[#DCE4EE] bg-white px-6 py-12 text-center dark:border-[#1E293B] dark:bg-[#111827]">
          <CalendarDays
            className="h-7 w-7 text-[#606F86] dark:text-[#94A3B8]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Anda Belum Membuat Ruang Kelas
          </h2>
          <p className="max-w-md text-[13px] text-[#606F86] dark:text-[#94A3B8]">
            Buat ruang kelas terlebih dahulu di halaman Kelas Saya agar jadwal
            mengajar mingguan dan jadwal ujian UTS/UAS resmi dari Prodi otomatis
            tersinkronisasi.
          </p>
          <Button asChild size="sm">
            <Link href="/dosen">Buka Kelas Saya</Link>
          </Button>
        </div>
      ) : (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "mengajar" | "ujian")}
          className="flex flex-col gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex">
              <TabsTrigger value="mengajar" className="gap-1.5">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                <span>Jadwal Mengajar</span>
                <span className="rounded bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]">
                  {scheduleSummary.items.length}
                </span>
              </TabsTrigger>
              <TabsTrigger value="ujian" className="gap-1.5">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>UTS / UAS Kelas Saya</span>
                <span className="rounded bg-[#FDF8E8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#7A5D13] dark:bg-[#2A2210] dark:text-[#FBBF24]">
                  {personalExams.length}
                </span>
              </TabsTrigger>
            </TabsList>

            <span className="inline-flex items-center gap-1.5 text-xs text-[#606F86] dark:text-[#94A3B8]">
              <Lock className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]" />
              <span>Waktu &amp; Ruangan Ditetapkan Terpusat oleh Prodi</span>
            </span>
          </div>

          {/* ================================================================
           * TAB 1: JADWAL MENGAJAR MINGGUAN DOSEN (TERSINKRONISASI PRODI)
           * ================================================================ */}
          <TabsContent value="mengajar" className="flex flex-col gap-4">
            {scheduleSummary.conflictCount > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#C81E1E]/30 bg-[#FEF2F2] px-4 py-3 text-xs leading-5 text-[#991B1B] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <strong className="font-semibold">
                    Terdeteksi Bentrok Jam Mengajar:
                  </strong>{" "}
                  Terdapat {scheduleSummary.conflictCount} kelas yang beririsan
                  jamnya di hari yang sama. Hubungi Pengelola Prodi untuk
                  penyesuaian jadwal terpusat.
                </div>
              </div>
            )}

            {ACADEMIC_DAYS.map((day) => {
              const dayItems = scheduleSummary.byDay[day] ?? [];
              if (dayItems.length === 0) return null;
              const isTodayGroup =
                day.toLowerCase() === todayHighlight.wibDayName.toLowerCase();

              return (
                <section
                  key={day}
                  className={cn(
                    "overflow-hidden rounded-xl border bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] dark:bg-[#111827]",
                    isTodayGroup
                      ? "border-[#059669]/45 ring-1 ring-[#059669]/20 dark:border-[#34D399]/45 dark:ring-[#34D399]/20"
                      : "border-[#DCE4EE] dark:border-[#1E293B]"
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center justify-between gap-2 border-b px-4 py-2.5 sm:px-5",
                      isTodayGroup
                        ? "border-[#059669]/25 bg-[#ECFDF5]/80 dark:border-[#34D399]/25 dark:bg-[#0A2920]/70"
                        : "border-[#EEF2F7] bg-[#F4F7FA]/80 dark:border-[#1E293B] dark:bg-[#0F172A]"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        {day}
                      </span>
                      {isTodayGroup && (
                        <Badge variant="success">Hari Ini</Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                      {dayItems.length} Kelas
                    </span>
                  </div>

                  <div className="divide-y divide-[#EEF2F7] dark:divide-[#1E293B]">
                    {dayItems.map((item) => {
                      const liveState = todaySessionIds.get(item.classId);
                      return (
                        <div
                          key={item.classId}
                          className="flex flex-col gap-3 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between sm:px-5"
                        >
                          <div className="flex flex-col gap-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EAF4FB] px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                                <Clock
                                  className="h-3.5 w-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {formatScheduleRange(
                                    item.start_time ?? "",
                                    item.end_time ?? ""
                                  )}{" "}
                                  WIB
                                </span>
                              </span>

                              <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-2 py-0.5 font-mono text-xs font-semibold text-[#111827] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]">
                                {item.course_code} • Kelas {item.class_parallel}
                              </span>

                              <Badge variant="muted">Jadwal Resmi Prodi</Badge>

                              {liveState === "ongoing" && (
                                <Badge variant="success">
                                  Sedang Berlangsung
                                </Badge>
                              )}

                              {item.hasConflict && (
                                <Badge variant="error">
                                  Bentrok dgn{" "}
                                  {item.conflictCourseLabels.join(", ")}
                                </Badge>
                              )}
                            </div>

                            <h3 className="text-[15px] font-semibold text-[#111827] dark:text-[#F1F5F9]">
                              {item.course_name}
                            </h3>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#606F86] dark:text-[#94A3B8]">
                              <span className="inline-flex items-center gap-1 font-mono font-medium text-[#334155] dark:text-[#CBD5E1]">
                                <MapPin
                                  className="h-3.5 w-3.5 text-[#0B5AA2] dark:text-[#38BDF8]"
                                  aria-hidden="true"
                                />
                                <span>Ruang {item.room}</span>
                              </span>
                              {typeof item.sks === "number" && (
                                <span className="font-mono">
                                  {item.sks} SKS
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 font-mono">
                                <Users
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>{item.studentCount} Mahasiswa</span>
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button
                              asChild
                              variant="default"
                              size="sm"
                              className="group"
                            >
                              <Link href={`/dosen/kelas/${item.classId}`}>
                                <span>Buka Kelas</span>
                                <ArrowRight
                                  className="transition-transform duration-150 group-hover:translate-x-0.5"
                                  aria-hidden="true"
                                />
                              </Link>
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Classes Not Yet Mapped in Official Prodi Schedule */}
            {scheduleSummary.unscheduledItems.length > 0 && (
              <section className="overflow-hidden rounded-xl border border-dashed border-[#3288C8]/45 bg-white shadow-xs dark:border-[#38BDF8]/40 dark:bg-[#111827]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF2F7] bg-[#EAF4FB]/50 px-4 py-2.5 sm:px-5 dark:border-[#1E293B] dark:bg-[#0F2942]/40">
                  <h2 className="text-sm font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                    Menunggu Penetapan Jadwal Resmi Prodi (
                    {scheduleSummary.unscheduledItems.length})
                  </h2>
                  {isProdiAdmin && (
                    <Button asChild variant="outline" size="sm">
                      <Link href="/dosen/prodi">Atur di Panel Prodi</Link>
                    </Button>
                  )}
                </div>
                <div className="divide-y divide-[#EEF2F7] dark:divide-[#1E293B]">
                  {scheduleSummary.unscheduledItems.map((item) => (
                    <div
                      key={item.classId}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-mono text-xs font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                          {item.course_code} • Kelas {item.class_parallel}
                        </span>
                        <span className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                          {item.course_name}
                        </span>
                        <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                          Kode MK &amp; Kelas Paralel ini belum memiliki baris
                          hari/ruang pada tabel Jadwal Kuliah Prodi.
                        </span>
                      </div>
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/dosen/kelas/${item.classId}`}>
                          <span>Buka Kelas</span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </TabsContent>

          {/* ================================================================
           * TAB 2: JADWAL UTS & UAS KELAS DIAMPU DOSEN
           * ================================================================ */}
          <TabsContent value="ujian" className="flex flex-col gap-4">
            {personalExams.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-[#DCE4EE] bg-white px-6 py-12 text-center dark:border-[#1E293B] dark:bg-[#111827]">
                <FileCheck2
                  className="h-6 w-6 text-[#606F86] dark:text-[#94A3B8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Jadwal UTS / UAS Resmi Belum Diterbitkan Prodi
                  </h3>
                  <p className="max-w-md text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                    Pengelola Prodi menyusun jadwal dan ruangan UTS/UAS secara
                    terpusat untuk mencegah tabrakan antar angkatan. Setelah
                    diterbitkan, Anda dapat melengkapi sifat &amp; catatan soal
                    ujian di sini.
                  </p>
                </div>
                {isProdiAdmin && (
                  <Button asChild size="sm">
                    <Link href="/dosen/prodi">
                      Buka Panel Jadwal Ujian Prodi
                    </Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5">
                {personalExams.map((exam) => {
                  const isUts = exam.exam_type === "UTS";
                  return (
                    <article
                      key={exam.id}
                      className="flex flex-col gap-3 rounded-xl border border-[#DCE4EE] bg-white p-4 shadow-[0_1px_3px_rgba(17,24,39,0.03)] sm:p-5 dark:border-[#1E293B] dark:bg-[#111827]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2.5">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "rounded-md px-2.5 py-0.5 font-mono text-xs font-bold text-white",
                                isUts
                                  ? "bg-[#0B5AA2] dark:bg-[#1D6FBF]"
                                  : "bg-[#B8860B] dark:bg-[#D97706]"
                              )}
                            >
                              {exam.exam_type}
                            </span>
                            <span className="rounded border border-[#DCE4EE] bg-[#F4F7FA] px-2 py-0.5 font-mono text-xs font-semibold text-[#111827] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]">
                              {exam.course_code} • Kelas {exam.class_parallel}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#3288C8]/25 bg-[#EAF4FB]/70 px-2 py-0.5 text-xs font-medium text-[#0B5AA2] dark:border-[#38BDF8]/30 dark:bg-[#0F2942] dark:text-[#7DD3FC]">
                              <BookOpen
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>{exam.exam_mode}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE4EE] bg-[#F4F7FA] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1]">
                              <CalendarClock
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>{exam.countdownLabel}</span>
                            </span>
                          </div>
                          <h3 className="text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                            {exam.course_name}
                          </h3>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openExamNotesModal(exam)}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Atur Sifat &amp; Catatan Soal</span>
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#E4ECF4] bg-[#F4F7FA]/75 px-3.5 py-2.5 text-xs sm:grid-cols-3 dark:border-[#1E293B] dark:bg-[#0F172A]">
                        <div className="flex items-center gap-2 text-[#111827] dark:text-[#F1F5F9]">
                          <CalendarDays
                            className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span className="font-medium">
                            {exam.formattedLongDate}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                          <Clock
                            className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span>
                            {formatScheduleRange(
                              exam.start_time,
                              exam.end_time
                            )}{" "}
                            WIB
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-[#111827] dark:text-[#F1F5F9]">
                          <MapPin
                            className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <span>Ruang {exam.room}</span>
                        </div>
                      </div>

                      {exam.notes && (
                        <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                          <strong className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                            Ketentuan Ujian:
                          </strong>{" "}
                          {exam.notes}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* ====================================================================
       * DIALOG: LECTURER EXAM MODE & NOTES EDITOR (TIME & ROOM LOCKED TO PRODI)
       * ==================================================================== */}
      <Dialog
        open={Boolean(editingExam)}
        onOpenChange={(open) => !open && setEditingExam(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Sifat &amp; Ketentuan Soal {editingExam?.exam_type}{" "}
              {editingExam?.course_code} ({editingExam?.class_parallel})
            </DialogTitle>
            <DialogDescription>
              Tanggal, waktu, dan ruang ujian dikunci oleh Pengelola Prodi.
              Perubahan sifat ujian &amp; catatan soal langsung tampil di Kartu
              Ujian mahasiswa.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleSaveExamNotes}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="flex flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Locked Prodi Schedule Summary */}
              {editingExam && (
                <div className="flex flex-col gap-1.5 rounded-lg border border-[#DCE4EE] bg-[#F8FAFC] p-3 text-xs dark:border-[#1E293B] dark:bg-[#0F172A]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Jadwal Resmi Pengelola Prodi (Terkunci)</span>
                  </div>
                  <p className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                    {editingExam.course_name}
                  </p>
                  <p className="font-mono text-slate-600 dark:text-[#CBD5E1]">
                    {editingExam.formattedLongDate} ·{" "}
                    {formatScheduleRange(
                      editingExam.start_time,
                      editingExam.end_time
                    )}{" "}
                    WIB · Ruang {editingExam.room}
                  </p>
                </div>
              )}

              {!isEditingExamPersisted && (
                <div className="rounded-lg border border-[#C9A236]/40 bg-[#FDF8E8] px-3 py-2 text-xs text-[#7A5D13] dark:border-[#FBBF24]/35 dark:bg-[#2A2210] dark:text-[#FBBF24]">
                  Jadwal ini masih berupa data contoh bawaan. Pengelola Prodi
                  perlu menerbitkan jadwal ujian ke database terlebih dahulu
                  sebelum catatan dosen dapat disimpan.
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="lec-exam-mode">Sifat Pelaksanaan Ujian</Label>
                <Select
                  id="lec-exam-mode"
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
                <Label htmlFor="lec-exam-notes">
                  Catatan &amp; Ketentuan Soal Ujian (Opsional)
                </Label>
                <Input
                  id="lec-exam-notes"
                  maxLength={400}
                  value={examNotes}
                  onChange={(e) => setExamNotes(e.target.value)}
                  placeholder="Contoh: Bawa kalkulator saintifik non-program dan tabel distribusi normal"
                />
              </div>
            </div>

            <DialogFooter className="shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingExam(null)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSavingExam || !isEditingExamPersisted}
              >
                {isSavingExam ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan Sifat &amp; Catatan</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
