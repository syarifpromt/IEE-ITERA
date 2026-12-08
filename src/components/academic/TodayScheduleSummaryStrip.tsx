"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Clock,
  GraduationCap,
  MapPin,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatScheduleRange } from "@/lib/academic/filter";
import {
  resolvePersonalClassSchedules,
  resolvePersonalExamSchedules,
  resolveTodayHighlight,
  type PersonalClassContext,
} from "@/lib/academic/personal-schedule";
import type {
  AcademicScheduleRow,
  ExamScheduleRow,
  UserRole,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface TodayScheduleSummaryStripProps {
  role: UserRole;
  classes: PersonalClassContext[];
  academicSchedules: AcademicScheduleRow[];
  examSchedules: ExamScheduleRow[];
}

export function TodayScheduleSummaryStrip({
  role,
  classes,
  academicSchedules,
  examSchedules,
}: TodayScheduleSummaryStripProps) {
  const [now, setNow] = React.useState<Date>(() => new Date());

  React.useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const scheduleSummary = React.useMemo(
    () => resolvePersonalClassSchedules(classes, academicSchedules),
    [classes, academicSchedules]
  );

  const personalExams = React.useMemo(
    () =>
      resolvePersonalExamSchedules(
        classes,
        examSchedules,
        academicSchedules,
        now
      ),
    [classes, examSchedules, academicSchedules, now]
  );

  const highlight = React.useMemo(
    () => resolveTodayHighlight(scheduleSummary, personalExams, now),
    [scheduleSummary, personalExams, now]
  );

  if (classes.length === 0) {
    return null;
  }

  const baseScheduleHref =
    role === "dosen" ? "/dosen/jadwal" : "/mahasiswa/jadwal";
  const baseClassHref = role === "dosen" ? "/dosen/kelas" : "/mahasiswa/kelas";

  return (
    <section
      aria-label="Ringkasan jadwal pribadi"
      className="flex flex-col gap-3 rounded-xl border border-[#DCE4EE] bg-white p-4 shadow-[0_1px_3px_rgba(17,24,39,0.03)] sm:p-5 dark:border-[#1E293B] dark:bg-[#111827]"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF4FB] text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
            <CalendarDays className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                {highlight.isShowingToday
                  ? `Jadwal Hari Ini — ${highlight.displayDayName}`
                  : highlight.sessions.length > 0
                    ? `Sesi Berikutnya — ${highlight.displayDayName}`
                    : "Jadwal Mingguan Saya"}
              </h2>
              {highlight.isShowingToday && (
                <Badge variant="success">Hari Ini</Badge>
              )}
              {scheduleSummary.totalSks > 0 && (
                <span className="rounded-md border border-[#DCE4EE] bg-[#F4F7FA] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#334155] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1]">
                  {scheduleSummary.totalSks} SKS
                </span>
              )}
              {scheduleSummary.conflictCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#C81E1E] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  <span>Ada Jam Bentrok</span>
                </span>
              )}
            </div>
            {!highlight.isShowingToday && highlight.sessions.length > 0 && (
              <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
                Tidak ada jadwal di hari {highlight.wibDayName}; menampilkan sesi
                terdekat berikutnya.
              </span>
            )}
          </div>
        </div>

        <Button asChild variant="outline" size="sm" className="group">
          <Link href={baseScheduleHref}>
            <span>{role === "mahasiswa" ? "Jadwal & UTS/UAS" : "Buka Jadwal Saya"}</span>
            <ArrowRight
              className="transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </Button>
      </div>

      {/* Today / Next Day Session Cards */}
      {highlight.sessions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#DCE4EE] bg-[#F4F7FA]/60 px-3.5 py-2.5 text-xs text-[#606F86] dark:border-[#334155] dark:bg-[#0F172A]/70 dark:text-[#94A3B8]">
          {role === "dosen"
            ? "Belum ada jam pertemuan pada kelas yang Anda ampu. Klik Buka Jadwal Saya untuk mengatur hari & ruangan."
            : "Jadwal ruangan untuk kelas Anda sedang disinkronkan oleh dosen pengampu / Prodi."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {highlight.sessions.map((session) => (
            <Link
              key={session.classId}
              href={`${baseClassHref}/${session.classId}`}
              className={cn(
                "group flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-all duration-150 hover:border-[#3288C8]/60 dark:hover:border-[#38BDF8]/55",
                session.liveState === "ongoing"
                  ? "border-[#059669]/40 bg-[#ECFDF5]/65 dark:border-[#34D399]/40 dark:bg-[#0A2920]/55"
                  : "border-[#E4ECF4] bg-[#F4F7FA]/75 hover:bg-white dark:border-[#1E293B] dark:bg-[#0F172A]/85 dark:hover:bg-[#162032]"
              )}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {formatScheduleRange(
                        session.start_time ?? "",
                        session.end_time ?? ""
                      )}
                    </span>
                  </span>
                  <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#111827] ring-1 ring-[#DCE4EE] dark:bg-[#162032] dark:text-[#F1F5F9] dark:ring-[#334155]">
                    {session.course_code} • {session.class_parallel}
                  </span>
                  {session.liveState === "ongoing" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] px-2 py-0.5 text-[10.5px] font-semibold text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                      <span>Berlangsung</span>
                    </span>
                  )}
                </div>
                <span className="truncate text-[13px] font-semibold text-[#111827] group-hover:text-[#0B5AA2] dark:text-[#F1F5F9] dark:group-hover:text-[#38BDF8]">
                  {session.course_name}
                </span>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#DCE4EE] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#334155] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1]">
                  <MapPin className="h-3 w-3 text-[#0B5AA2] dark:text-[#38BDF8]" aria-hidden="true" />
                  <span>{session.room}</span>
                </span>
                {typeof session.sks === "number" && (
                  <span className="font-mono text-[10.5px] text-[#606F86] dark:text-[#94A3B8]">
                    {session.sks} SKS
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Nearest Upcoming UTS / UAS Alert Strip */}
      {highlight.nextExam && (
        <Link
          href={`${baseScheduleHref}?tab=ujian`}
          className="group flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C9A236]/35 bg-[#FDF8E8]/85 px-3.5 py-2 text-xs transition-colors hover:border-[#C9A236]/65 dark:border-[#FBBF24]/30 dark:bg-[#241D0E] dark:hover:border-[#FBBF24]/55"
        >
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 rounded bg-[#C9A236] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white dark:bg-[#D97706]">
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{highlight.nextExam.exam_type} Terdekat</span>
            </span>
            <span className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
              {highlight.nextExam.course_name} ({highlight.nextExam.class_parallel})
            </span>
            <span className="text-[#606F86] dark:text-[#CBD5E1]">
              • {highlight.nextExam.formattedLongDate},{" "}
              {formatScheduleRange(
                highlight.nextExam.start_time,
                highlight.nextExam.end_time
              )}{" "}
              di <strong className="font-mono">{highlight.nextExam.room}</strong>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[#7A5D13] dark:text-[#FBBF24]">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{highlight.nextExam.countdownLabel}</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>
      )}
    </section>
  );
}
