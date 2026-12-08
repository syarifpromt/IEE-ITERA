"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  Clock,
  FileCheck2,
  GraduationCap,
  Info,
  MapPin,
  Printer,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatScheduleRange } from "@/lib/academic/filter";
import {
  resolvePersonalClassSchedules,
  resolvePersonalExamSchedules,
  resolveTodayHighlight,
  type PersonalClassContext,
  type ResolvedPersonalExamItem,
} from "@/lib/academic/personal-schedule";
import { ACADEMIC_DAYS } from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  ExamScheduleRow,
  ExamType,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface StudentScheduleWorkspaceProps {
  studentName: string;
  studentNim: string;
  enrolledClasses: PersonalClassContext[];
  academicSchedules: AcademicScheduleRow[];
  examSchedules: ExamScheduleRow[];
  initialTab?: "kuliah" | "ujian";
}

export function StudentScheduleWorkspace({
  studentName,
  studentNim,
  enrolledClasses,
  academicSchedules,
  examSchedules,
  initialTab = "kuliah",
}: StudentScheduleWorkspaceProps) {
  const [activeTab, setActiveTab] = React.useState<"kuliah" | "ujian">(
    initialTab
  );
  const [prevInitialTab, setPrevInitialTab] = React.useState(initialTab);
  if (prevInitialTab !== initialTab) {
    setPrevInitialTab(initialTab);
    setActiveTab(initialTab);
  }
  const [selectedDay, setSelectedDay] = React.useState<string>("all");
  const [examFilter, setExamFilter] = React.useState<"ALL" | ExamType>("ALL");
  const [now, setNow] = React.useState<Date>(() => new Date());

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const scheduleSummary = React.useMemo(
    () => resolvePersonalClassSchedules(enrolledClasses, academicSchedules),
    [enrolledClasses, academicSchedules]
  );

  const personalExams = React.useMemo(
    () =>
      resolvePersonalExamSchedules(
        enrolledClasses,
        examSchedules,
        academicSchedules,
        now
      ),
    [enrolledClasses, examSchedules, academicSchedules, now]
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

  const utsCount = personalExams.filter((e) => e.exam_type === "UTS").length;
  const uasCount = personalExams.filter((e) => e.exam_type === "UAS").length;
  const upcomingExamsCount = personalExams.filter(
    (e) => e.countdownState !== "completed"
  ).length;
  const examConflictCount = personalExams.filter((e) => e.hasConflict).length;

  const filteredExams = React.useMemo(() => {
    if (examFilter === "ALL") return personalExams;
    return personalExams.filter((e) => e.exam_type === examFilter);
  }, [personalExams, examFilter]);

  const visibleDays = React.useMemo(() => {
    if (selectedDay === "today") {
      return ACADEMIC_DAYS.filter(
        (d) => d.toLowerCase() === todayHighlight.wibDayName.toLowerCase()
      );
    }
    if (selectedDay !== "all") {
      return ACADEMIC_DAYS.filter(
        (d) => d.toLowerCase() === selectedDay.toLowerCase()
      );
    }
    return ACADEMIC_DAYS.filter(
      (day) => (scheduleSummary.byDay[day]?.length ?? 0) > 0
    );
  }, [selectedDay, scheduleSummary.byDay, todayHighlight.wibDayName]);

  const todayDirectCount = todayHighlight.isShowingToday
    ? todayHighlight.sessions.length
    : 0;

  return (
    <>
      {/* ====================================================================
       * INTERACTIVE SCREEN WORKSPACE (Hidden when printing Exam Card)
       * ==================================================================== */}
      <div className="iee-no-print flex flex-col gap-5">
        {/* Page Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
              Jadwal Kuliah &amp; Ujian UTS/UAS Saya
            </h1>
            <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
              <span className="font-medium text-[#334155] dark:text-[#CBD5E1]">
                {studentName}
              </span>{" "}
              (NIM{" "}
              <span className="font-mono tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                {studentNim}
              </span>
              ) · Tersinkronisasi otomatis berdasarkan mata kuliah dan kelas
              paralel yang Anda ikuti.
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="group">
            <Link href="/mahasiswa">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              <span>Daftar Kelas Saya</span>
            </Link>
          </Button>
        </div>

        {/* 4 Summary Metric Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              Kelas Diikuti
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-bold tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                {scheduleSummary.totalClasses}
              </span>
              <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                Mata Kuliah
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              Beban Studi Terjadwal
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-bold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                {scheduleSummary.totalSks}
              </span>
              <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                SKS Aktif
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              Sesi Hari Ini ({todayHighlight.wibDayName})
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-bold tabular-nums text-[#059669] dark:text-[#34D399]">
                {todayDirectCount}
              </span>
              <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                Perkuliahan
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1 rounded-xl border border-[#DCE4EE] bg-white p-3.5 sm:p-4 dark:border-[#1E293B] dark:bg-[#111827]">
            <span className="text-xs font-medium text-[#606F86] dark:text-[#94A3B8]">
              Agenda Ujian UTS / UAS
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-xl font-bold tabular-nums text-[#C9A236] dark:text-[#FBBF24]">
                {upcomingExamsCount}
              </span>
              <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                Mendatang ({personalExams.length} total)
              </span>
            </div>
          </div>
        </div>

        {/* Empty Enrolled State */}
        {enrolledClasses.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-[#DCE4EE] bg-white px-6 py-12 text-center dark:border-[#1E293B] dark:bg-[#111827]">
            <CalendarDays
              className="h-7 w-7 text-[#606F86] dark:text-[#94A3B8]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                Belum Ada Kelas yang Diikuti
              </h2>
              <p className="max-w-md text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                Gabung ke kelas terlebih dahulu menggunakan kode 6 karakter dari
                dosen pengampu agar jadwal kuliah mingguan serta jadwal UTS/UAS
                Anda otomatis tersusun di sini.
              </p>
            </div>
            <Button asChild size="sm">
              <Link href="/mahasiswa">Gabung Kelas Sekarang</Link>
            </Button>
          </div>
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "kuliah" | "ujian")}
            className="flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex">
                <TabsTrigger value="kuliah" className="gap-1.5">
                  <CalendarDays className="h-4 w-4" aria-hidden="true" />
                  <span>Jadwal Kuliah</span>
                  <span className="rounded bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]">
                    {scheduleSummary.scheduledItems.length}
                  </span>
                </TabsTrigger>
                <TabsTrigger value="ujian" className="gap-1.5">
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                  <span>Ujian UTS / UAS</span>
                  <span className="rounded bg-[#FDF8E8] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#7A5D13] dark:bg-[#2A2210] dark:text-[#FBBF24]">
                    {personalExams.length}
                  </span>
                </TabsTrigger>
              </TabsList>

              {activeTab === "ujian" && personalExams.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="w-full sm:w-auto"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>Cetak Kartu Jadwal Ujian</span>
                </Button>
              )}
            </div>

            {/* ==============================================================
             * TAB 1: JADWAL KULIAH MINGGUAN PRIBADI
             * ============================================================== */}
            <TabsContent value="kuliah" className="flex flex-col gap-4">
              {/* Day Filter Pill Strip */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
                role="tablist"
                aria-label="Filter hari perkuliahan"
              >
                {[
                  { key: "all", label: "Semua Hari" },
                  ...(todayHighlight.isSunday
                    ? []
                    : [
                        {
                          key: "today",
                          label: `Hari Ini (${todayHighlight.wibDayName})`,
                        },
                      ]),
                  ...ACADEMIC_DAYS.map((d) => ({ key: d, label: d })),
                ].map((pill) => {
                  const active = selectedDay === pill.key;
                  const count =
                    pill.key === "all"
                      ? scheduleSummary.scheduledItems.length
                      : pill.key === "today"
                        ? todayDirectCount
                        : (scheduleSummary.byDay[pill.key]?.length ?? 0);

                  return (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setSelectedDay(pill.key)}
                      className={cn(
                        "inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150",
                        active
                          ? "border-[#0B5AA2] bg-[#0B5AA2] font-semibold text-white shadow-xs dark:border-[#38BDF8] dark:bg-[#1D6FBF]"
                          : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#F4F7FA] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#CBD5E1] dark:hover:bg-[#162032]"
                      )}
                    >
                      <span>{pill.label}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums",
                          active
                            ? "bg-white/20 text-white"
                            : "bg-[#EEF2F7] text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]"
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Conflict Warning Banner */}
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
                      Terdeteksi Bentrok Jam Perkuliahan:
                    </strong>{" "}
                    Terdapat {scheduleSummary.conflictCount} kelas dengan waktu
                    pertemuan yang saling beririsan di hari yang sama. Periksa
                    kembali kelas paralel Anda bersama dosen wali / pengampu.
                  </div>
                </div>
              )}

              {/* Grouped Weekly Cards */}
              {visibleDays.length === 0 ||
              visibleDays.every(
                (d) => (scheduleSummary.byDay[d]?.length ?? 0) === 0
              ) ? (
                <div className="rounded-xl border border-[#DCE4EE] bg-white px-5 py-10 text-center text-[13px] text-[#606F86] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#94A3B8]">
                  Tidak ada jadwal perkuliahan pada filter hari yang dipilih.
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {visibleDays.map((day) => {
                    const dayItems = scheduleSummary.byDay[day] ?? [];
                    if (dayItems.length === 0) return null;
                    const isTodayGroup =
                      day.toLowerCase() ===
                      todayHighlight.wibDayName.toLowerCase();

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
                            {dayItems.length} Sesi
                          </span>
                        </div>

                        <div className="divide-y divide-[#EEF2F7] dark:divide-[#1E293B]">
                          {dayItems.map((item) => {
                            const liveState = todaySessionIds.get(item.classId);
                            return (
                              <div
                                key={item.classId}
                                className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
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
                                      {item.course_code} • Kelas{" "}
                                      {item.class_parallel}
                                    </span>

                                    {typeof item.sks === "number" && (
                                      <span className="font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
                                        {item.sks} SKS
                                      </span>
                                    )}

                                    {liveState === "ongoing" && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                        <span>Sedang Berlangsung</span>
                                      </span>
                                    )}

                                    {item.hasConflict && (
                                      <span className="inline-flex items-center gap-1 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]">
                                        <AlertTriangle
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        <span>
                                          Bentrok dgn{" "}
                                          {item.conflictCourseLabels.join(", ")}
                                        </span>
                                      </span>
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
                                    <span className="inline-flex items-center gap-1">
                                      <User
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>{item.lecturerName}</span>
                                    </span>
                                  </div>
                                </div>

                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                  className="group shrink-0 w-full sm:w-auto"
                                >
                                  <Link href={`/mahasiswa/kelas/${item.classId}`}>
                                    <span>Masuk Kelas</span>
                                    <ArrowRight
                                      className="transition-transform duration-150 group-hover:translate-x-0.5"
                                      aria-hidden="true"
                                    />
                                  </Link>
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}

              {/* Unscheduled Classes Notice */}
              {scheduleSummary.unscheduledItems.length > 0 && (
                <section className="rounded-xl border border-dashed border-[#DCE4EE] bg-white/80 p-4 dark:border-[#334155] dark:bg-[#111827]/70">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
                    <Info className="h-4 w-4 text-[#0B5AA2] dark:text-[#38BDF8]" aria-hidden="true" />
                    <span>
                      Kelas Menunggu Penetapan Hari &amp; Ruangan (
                      {scheduleSummary.unscheduledItems.length})
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {scheduleSummary.unscheduledItems.map((u) => (
                      <Link
                        key={u.classId}
                        href={`/mahasiswa/kelas/${u.classId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#3288C8] dark:border-[#334155] dark:bg-[#162032] dark:text-[#F1F5F9]"
                      >
                        <span className="font-mono font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                          {u.course_code} ({u.class_parallel})
                        </span>
                        <span>— {u.course_name}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </TabsContent>

            {/* ==============================================================
             * TAB 2: JADWAL UJIAN UTS & UAS MAHASISWA
             * ============================================================== */}
            <TabsContent value="ujian" className="flex flex-col gap-4">
              {/* Filter Bar UTS / UAS */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  className="flex items-center gap-1.5"
                  role="tablist"
                  aria-label="Filter tipe ujian"
                >
                  {(
                    [
                      { key: "ALL", label: "Semua Ujian", count: personalExams.length },
                      { key: "UTS", label: "UTS (Tengah Semester)", count: utsCount },
                      { key: "UAS", label: "UAS (Akhir Semester)", count: uasCount },
                    ] as const
                  ).map((item) => {
                    const active = examFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setExamFilter(item.key)}
                        className={cn(
                          "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150",
                          active
                            ? "border-[#0B5AA2] bg-[#0B5AA2] font-semibold text-white shadow-xs dark:border-[#38BDF8] dark:bg-[#1D6FBF]"
                            : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#F4F7FA] dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#CBD5E1] dark:hover:bg-[#162032]"
                        )}
                      >
                        <span>{item.label}</span>
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums",
                            active
                              ? "bg-white/20 text-white"
                              : "bg-[#EEF2F7] text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]"
                          )}
                        >
                          {item.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {examConflictCount > 0 && (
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
                      Peringatan Jadwal Ujian Beririsan:
                    </strong>{" "}
                    Terdapat jadwal ujian di tanggal dan waktu yang bertabrakan.
                    Segera laporkan ke sekretariat Prodi Teknik Industri untuk
                    jadwal ujian susulan/penyesuaian ruang.
                  </div>
                </div>
              )}

              {filteredExams.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-[#DCE4EE] bg-white px-6 py-12 text-center dark:border-[#1E293B] dark:bg-[#111827]">
                  <CalendarCheck2
                    className="h-6 w-6 text-[#606F86] dark:text-[#94A3B8]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Belum Ada Jadwal Ujian Diterbitkan
                  </h3>
                  <p className="max-w-md text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                    Jadwal resmi UTS dan UAS untuk mata kuliah yang Anda ikuti
                    akan otomatis tampil di sini begitu diterbitkan oleh Prodi
                    atau dosen pengampu.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5">
                  {filteredExams.map((exam) => (
                    <ExamScheduleCard key={exam.id} exam={exam} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* ====================================================================
       * OFFICIAL PRINT-ONLY EXAM SCHEDULE CARD (KARTU JADWAL UJIAN TI ITERA)
       * ==================================================================== */}
      <div className="iee-print-only text-[#111827]">
        <div className="border-b-2 border-[#0B5AA2] pb-3 mb-4 flex items-start justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B5AA2]">
              Institut Teknologi Sumatera • Fakultas Teknologi Industri
            </p>
            <h1 className="text-base font-bold text-[#111827]">
              KARTU JADWAL UJIAN (UTS &amp; UAS) — PROGRAM STUDI TEKNIK INDUSTRI
            </h1>
          </div>
          <span className="font-mono text-[11px] font-semibold border border-[#CBD5E1] px-2 py-0.5 rounded">
            IEE ITERA
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs border border-[#CBD5E1] rounded p-3 mb-4">
          <div>
            <span className="text-[#64748B]">Nama Mahasiswa:</span>{" "}
            <strong className="font-semibold">{studentName}</strong>
          </div>
          <div>
            <span className="text-[#64748B]">NIM:</span>{" "}
            <strong className="font-mono font-semibold">{studentNim}</strong>
          </div>
          <div>
            <span className="text-[#64748B]">Program Studi:</span>{" "}
            <strong>Teknik Industri (S1)</strong>
          </div>
          <div>
            <span className="text-[#64748B]">Total Mata Kuliah / SKS:</span>{" "}
            <strong className="font-mono">
              {scheduleSummary.totalClasses} MK ({scheduleSummary.totalSks} SKS)
            </strong>
          </div>
        </div>

        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-[#F1F5F9] text-left">
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Ujian
              </th>
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Kode &amp; Mata Kuliah
              </th>
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Kelas
              </th>
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Hari &amp; Tanggal
              </th>
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Waktu (WIB)
              </th>
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Ruang
              </th>
              <th className="border border-[#CBD5E1] px-2.5 py-2 font-semibold">
                Sifat Ujian
              </th>
            </tr>
          </thead>
          <tbody>
            {personalExams.map((ex) => (
              <tr key={ex.id}>
                <td className="border border-[#CBD5E1] px-2.5 py-2 font-mono font-bold">
                  {ex.exam_type}
                </td>
                <td className="border border-[#CBD5E1] px-2.5 py-2">
                  <strong className="font-mono">{ex.course_code}</strong> —{" "}
                  {ex.course_name}
                  {ex.notes && (
                    <div className="text-[10.5px] text-[#475569] mt-0.5">
                      Catatan: {ex.notes}
                    </div>
                  )}
                </td>
                <td className="border border-[#CBD5E1] px-2.5 py-2 font-mono">
                  {ex.class_parallel}
                </td>
                <td className="border border-[#CBD5E1] px-2.5 py-2">
                  {ex.formattedLongDate}
                </td>
                <td className="border border-[#CBD5E1] px-2.5 py-2 font-mono">
                  {formatScheduleRange(ex.start_time, ex.end_time)}
                </td>
                <td className="border border-[#CBD5E1] px-2.5 py-2 font-mono font-semibold">
                  {ex.room}
                </td>
                <td className="border border-[#CBD5E1] px-2.5 py-2">
                  {ex.exam_mode}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="mt-4 text-[10.5px] text-[#64748B]">
          Wajib membawa Kartu Tanda Mahasiswa (KTM) asli saat menghadiri ujian di
          ruangan. Dicetak melalui portal IEE ITERA.
        </p>
      </div>
    </>
  );
}

function ExamScheduleCard({ exam }: { exam: ResolvedPersonalExamItem }) {
  const isUts = exam.exam_type === "UTS";

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-[0_1px_3px_rgba(17,24,39,0.03)] sm:p-5 dark:bg-[#111827]",
        exam.countdownState === "today"
          ? "border-[#059669]/50 ring-1 ring-[#059669]/20 dark:border-[#34D399]/45"
          : exam.hasConflict
            ? "border-[#C81E1E]/45 dark:border-[#F87171]/45"
            : "border-[#DCE4EE] dark:border-[#1E293B]"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-md px-2.5 py-0.5 font-mono text-xs font-bold tracking-wide text-white",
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
              <BookOpen className="h-3 w-3" aria-hidden="true" />
              <span>{exam.exam_mode}</span>
            </span>
            {exam.hasConflict && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>Bentrok dgn {exam.conflictExamLabels.join(", ")}</span>
              </span>
            )}
          </div>

          <h3 className="text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
            {exam.course_name}
          </h3>
          {exam.lecturerName && (
            <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              Pengampu: {exam.lecturerName}
            </span>
          )}
        </div>

        {/* Countdown Badge */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-bold tabular-nums",
              exam.countdownState === "today"
                ? "bg-[#059669] text-white"
                : exam.countdownState === "tomorrow"
                  ? "border border-[#C9A236]/45 bg-[#FDF8E8] text-[#7A5D13] dark:border-[#FBBF24]/40 dark:bg-[#2A2210] dark:text-[#FBBF24]"
                  : exam.countdownState === "upcoming"
                    ? "border border-[#3288C8]/30 bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/35 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                    : "border border-[#DCE4EE] bg-[#F4F7FA] text-[#606F86] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]"
            )}
          >
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exam.countdownLabel}</span>
          </span>
        </div>
      </div>

      {/* Date / Time / Room Metadata Row */}
      <div className="grid grid-cols-1 gap-2 rounded-lg border border-[#E4ECF4] bg-[#F4F7FA]/75 px-3.5 py-2.5 text-xs sm:grid-cols-3 dark:border-[#1E293B] dark:bg-[#0F172A]">
        <div className="flex items-center gap-2 text-[#111827] dark:text-[#F1F5F9]">
          <CalendarDays
            className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
            aria-hidden="true"
          />
          <span className="font-medium">{exam.formattedLongDate}</span>
        </div>
        <div className="flex items-center gap-2 font-mono tabular-nums text-[#111827] dark:text-[#F1F5F9]">
          <Clock
            className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
            aria-hidden="true"
          />
          <span>
            {formatScheduleRange(exam.start_time, exam.end_time)} WIB
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 sm:justify-start">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#111827] dark:text-[#F1F5F9]">
            <MapPin
              className="h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
              aria-hidden="true"
            />
            <span>Ruang {exam.room}</span>
          </span>
        </div>
      </div>

      {/* Notes & Classroom Link */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {exam.notes ? (
          <p className="text-xs leading-5 text-[#475569] dark:text-[#CBD5E1]">
            <strong className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Ketentuan:
            </strong>{" "}
            {exam.notes}
          </p>
        ) : (
          <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
            Hadir 15 menit sebelum ujian dimulai dengan membawa KTM asli.
          </span>
        )}

        {exam.classId && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="group shrink-0 w-full sm:w-auto"
          >
            <Link href={`/mahasiswa/kelas/${exam.classId}`}>
              <span>Buka Materi Kelas</span>
              <ArrowRight
                className="transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Button>
        )}
      </div>
    </article>
  );
}
