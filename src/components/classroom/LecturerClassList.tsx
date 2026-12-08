"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Lock,
  MapPin,
  Plus,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { TodayScheduleSummaryStrip } from "@/components/academic/TodayScheduleSummaryStrip";
import { CopyJoinCodeChip } from "@/components/classroom/CopyJoinCodeChip";
import { ShareClassQrButton } from "@/components/classroom/ShareClassQrModal";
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
  addOrJoinClassLecturerAction,
  createClassAction,
} from "@/app/dosen/actions";
import { formatScheduleRange } from "@/lib/academic/filter";
import { resolvePersonalClassSchedules } from "@/lib/academic/personal-schedule";
import { formatTeachingTeamSummary } from "@/lib/classroom/team-teaching";
import {
  makeCourseParallelKey,
} from "@/lib/academic/personal-schedule";
import { DEFAULT_PARALLEL_CLASSES } from "@/lib/academic/seed-data";
import type {
  AcademicScheduleRow,
  ClassRow,
  ExamScheduleRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface LecturerClassSummary extends ClassRow {
  studentCount: number;
  materialCount: number;
  assignmentCount: number;
  teachingTeamSummary?: string;
  isTeachingMember?: boolean;
}

export interface LecturerClassListProps {
  initialClasses: LecturerClassSummary[];
  lecturerName: string;
  isProdiAdmin: boolean;
  academicSchedules?: AcademicScheduleRow[];
  examSchedules?: ExamScheduleRow[];
}

export function LecturerClassList({
  initialClasses,
  lecturerName,
  isProdiAdmin,
  academicSchedules = [],
  examSchedules = [],
}: LecturerClassListProps) {
  const [classes, setClasses] =
    React.useState<LecturerClassSummary[]>(initialClasses);
  const [scopeFilter, setScopeFilter] = React.useState<"mine" | "all">(() =>
    initialClasses.some((c) => c.isTeachingMember !== false) ? "mine" : "all"
  );
  const [joiningClassId, setJoiningClassId] = React.useState<string | null>(
    null
  );
  const [modalOpen, setModalOpen] = React.useState(false);
  const [courseCode, setCourseCode] = React.useState("");
  const [courseName, setCourseName] = React.useState("");
  const [classParallel, setClassParallel] = React.useState("RA");
  const [academicYear, setAcademicYear] = React.useState("2026/2027 Ganjil");
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const myTeachingClasses = React.useMemo(
    () => classes.filter((c) => c.isTeachingMember !== false),
    [classes]
  );

  const visibleClasses = React.useMemo(
    () => (scopeFilter === "mine" ? myTeachingClasses : classes),
    [scopeFilter, myTeachingClasses, classes]
  );

  const scheduleByClassId = React.useMemo(() => {
    const resolved = resolvePersonalClassSchedules(classes, academicSchedules);
    return new Map(resolved.items.map((item) => [item.classId, item]));
  }, [classes, academicSchedules]);

  const handleJoinTeachingTeam = async (cls: LecturerClassSummary) => {
    setJoiningClassId(cls.id);
    setBanner(null);
    try {
      const result = await addOrJoinClassLecturerAction({ class_id: cls.id });
      if (!result.ok) {
        setBanner({ type: "error", text: result.message });
        return;
      }
      setClasses((prev) =>
        prev.map((item) =>
          item.id === cls.id
            ? {
                ...item,
                isTeachingMember: true,
                teachingTeamSummary: formatTeachingTeamSummary([
                  item.teachingTeamSummary,
                  lecturerName,
                ]),
              }
            : item
        )
      );
      setBanner({ type: "success", text: result.message });
    } finally {
      setJoiningClassId(null);
    }
  };

  const handleCreateClass = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFieldErrors({});
    setBanner(null);

    try {
      const result = await createClassAction({
        course_code: courseCode,
        course_name: courseName,
        class_parallel: classParallel,
        academic_year: academicYear,
      });

      if (!result.ok || !result.data) {
        setFieldErrors(result.fieldErrors ?? {});
        setBanner({ type: "error", text: result.message });
        return;
      }

      const created: LecturerClassSummary = {
        ...result.data,
        studentCount: 0,
        materialCount: 0,
        assignmentCount: 0,
        teachingTeamSummary: lecturerName,
        isTeachingMember: true,
      };
      setClasses((prev) => [created, ...prev]);
      setScopeFilter("mine");
      setCourseCode("");
      setCourseName("");
      setClassParallel("RA");
      setModalOpen(false);
      setBanner({ type: "success", text: result.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
            Kelas Saya — {lecturerName}
          </h1>
          <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
            Kelola ruang kelas, bagikan kode gabung 6 karakter, unggah file
            modul, dan validasi tugas mahasiswa.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setFieldErrors({});
            setModalOpen(true);
          }}
        >
          <Plus aria-hidden="true" />
          <span>Buat Kelas Baru</span>
        </Button>
      </div>

      {/* Compact Today Teaching Schedule Summary Strip */}
      <TodayScheduleSummaryStrip
        role="dosen"
        classes={myTeachingClasses.length > 0 ? myTeachingClasses : classes}
        academicSchedules={academicSchedules}
        examSchedules={examSchedules}
      />

      {/* Feedback Banner */}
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

      {/* Prodi Admin Shortcut Strip */}
      {isProdiAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE4EE] bg-white px-4 py-3.5 dark:border-[#1E293B] dark:bg-[#111827]">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Panel Pengelola Program Studi
            </span>
            <p className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              Kelola jadwal kuliah &amp; ujian UTS/UAS terpusat (Excel .xlsx
              anti-tabrakan), Master Ruangan, serta file Berita Acara resmi.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="group">
            <Link href="/dosen/prodi">
              <span>Kelola Info Prodi</span>
              <ArrowRight
                className="transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Button>
        </div>
      )}

      {/* Scope Filter Bar: Kelas Diampu vs Semua Kelas Prodi (Multi-Dosen) */}
      {classes.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white p-1 dark:border-[#1E293B] dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => setScopeFilter("mine")}
              className={cn(
                "inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors",
                scopeFilter === "mine"
                  ? "bg-[#0B5AA2] text-white dark:bg-[#1D6FBF]"
                  : "text-[#475569] hover:bg-[#F4F7FA] dark:text-[#CBD5E1] dark:hover:bg-[#162032]"
              )}
            >
              <span>Kelas Diampu</span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[11px]",
                  scopeFilter === "mine"
                    ? "bg-white/20 text-white"
                    : "bg-[#EEF2F7] text-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                )}
              >
                {myTeachingClasses.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setScopeFilter("all")}
              className={cn(
                "inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors",
                scopeFilter === "all"
                  ? "bg-[#0B5AA2] text-white dark:bg-[#1D6FBF]"
                  : "text-[#475569] hover:bg-[#F4F7FA] dark:text-[#CBD5E1] dark:hover:bg-[#162032]"
              )}
            >
              <span>Semua Kelas Prodi</span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 font-mono text-[11px]",
                  scopeFilter === "all"
                    ? "bg-white/20 text-white"
                    : "bg-[#EEF2F7] text-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]"
                )}
              >
                {classes.length}
              </span>
            </button>
          </div>

          <span className="text-xs text-[#606F86] dark:text-[#94A3B8]">
            Seluruh akun Dosen Prodi memiliki akses kolaboratif ke setiap ruang
            kelas.
          </span>
        </div>
      )}

      {/* Classes Grid */}
      {classes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-[#DCE4EE] bg-white px-6 py-12 text-center shadow-[0_1px_3px_rgba(17,24,39,0.03)] dark:border-[#1E293B] dark:bg-[#111827]">
          <GraduationCap
            className="h-6 w-6 text-[#606F86] dark:text-[#94A3B8]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex max-w-md flex-col gap-1">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Belum ada ruang kelas yang dibuat
            </h2>
            <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
              Buat ruang kelas pertama Anda untuk mendapatkan{" "}
              <code className="font-mono text-xs text-[#0B5AA2] dark:text-[#38BDF8]">
                join_code
              </code>{" "}
              6 karakter yang dapat dibagikan kepada mahasiswa.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(true)}>
            <Plus aria-hidden="true" />
            <span>Buat Kelas Pertama</span>
          </Button>
        </div>
      ) : visibleClasses.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 rounded-lg border border-[#DCE4EE] bg-white px-6 py-10 text-center dark:border-[#1E293B] dark:bg-[#111827]">
          <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
            Anda belum terdaftar di Tim Pengampu kelas mana pun. Lihat tab{" "}
            <strong className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Semua Kelas Prodi
            </strong>{" "}
            untuk langsung masuk atau ikut mengampu kelas rekan dosen.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setScopeFilter("all")}
          >
            Lihat Semua Kelas Prodi ({classes.length})
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleClasses.map((cls) => (
            <article
              key={cls.id}
              className="hover-lift-subtle flex flex-col justify-between rounded-lg border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] hover:border-[#3288C8]/55 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-[#38BDF8]/50"
            >
              <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-[#DCE4EE] bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#111827] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]">
                      {cls.course_code}
                    </span>
                    <span className="rounded border border-[#3288C8]/25 bg-[#EAF4FB] px-1.5 py-0.5 font-mono text-xs font-medium text-[#0B5AA2] dark:border-[#38BDF8]/35 dark:bg-[#0F2942] dark:text-[#38BDF8]">
                      Kelas {cls.class_parallel}
                    </span>
                    {cls.isTeachingMember !== false && (
                      <Badge variant="success">Tim Pengampu</Badge>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                    {cls.academic_year}
                  </span>
                </div>

                <h2 className="text-[15px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
                  {cls.course_name}
                </h2>

                {cls.teachingTeamSummary && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
                    <UserCheck
                      className="h-3.5 w-3.5 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                      aria-hidden="true"
                    />
                    <span className="line-clamp-1">
                      {cls.teachingTeamSummary}
                    </span>
                  </p>
                )}

                {(() => {
                  const sch = scheduleByClassId.get(cls.id);
                  if (!sch || !sch.isScheduled) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#E4ECF4] bg-[#F4F7FA]/80 px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{sch.day_of_week}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatScheduleRange(
                          sch.start_time ?? "",
                          sch.end_time ?? ""
                        )}
                      </span>
                      <span className="text-[#CBD5E1] dark:text-[#475569]">·</span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <MapPin className="h-3 w-3 text-[#606F86] dark:text-[#94A3B8]" aria-hidden="true" />
                        <span>{sch.room}</span>
                      </span>
                      {typeof sch.sks === "number" && (
                        <>
                          <span className="text-[#CBD5E1] dark:text-[#475569]">·</span>
                          <span className="font-mono">{sch.sks} SKS</span>
                        </>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                  <span>{cls.studentCount} Mahasiswa</span>
                  <span className="text-[#CBD5E1] dark:text-[#475569]">·</span>
                  <span>{cls.materialCount} File Modul</span>
                  <span className="text-[#CBD5E1] dark:text-[#475569]">·</span>
                  <span>{cls.assignmentCount} Tugas</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EEF2F7] bg-[#F4F7FA]/60 px-4 py-3 sm:px-5 dark:border-[#1E293B] dark:bg-[#0F172A]/75">
                <div className="flex items-center gap-1.5">
                  <CopyJoinCodeChip joinCode={cls.join_code} compact />
                  <ShareClassQrButton
                    cls={{
                      ...cls,
                      lecturerName: cls.teachingTeamSummary ?? lecturerName,
                    }}
                    variant="card"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {cls.isTeachingMember === false && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={joiningClassId === cls.id}
                      onClick={() => handleJoinTeachingTeam(cls)}
                    >
                      {joiningClassId === cls.id ? (
                        <Loader2 className="animate-spin" aria-hidden="true" />
                      ) : (
                        <UserPlus aria-hidden="true" />
                      )}
                      <span>Ikut Mengampu</span>
                    </Button>
                  )}
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="group"
                  >
                    <Link href={`/dosen/kelas/${cls.id}`}>
                      <span>Masuk Kelas</span>
                      <ArrowRight
                        className="transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Class Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Buat Ruang Kelas Baru</DialogTitle>
            <DialogDescription>
              Sistem otomatis membangkitkan kode gabung 6 karakter unik tanpa
              karakter ambigu (<code className="font-mono">0/O/1/I</code>).
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={handleCreateClass}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 overflow-y-auto px-4 py-4 sm:grid-cols-2 sm:px-5">
              {academicSchedules.length > 0 && (
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <Label htmlFor="cls-prodi-prefill">
                    Pilih Cepat dari Jadwal Resmi Prodi
                  </Label>
                  <Select
                    id="cls-prodi-prefill"
                    defaultValue=""
                    onChange={(e) => {
                      const key = e.target.value;
                      if (!key) return;
                      const found = academicSchedules.find(
                        (s) =>
                          makeCourseParallelKey(
                            s.course_code,
                            s.class_parallel
                          ) === key
                      );
                      if (!found) return;
                      setCourseCode(found.course_code);
                      setCourseName(found.course_name);
                      setClassParallel(found.class_parallel);
                    }}
                  >
                    <option value="">
                      — Pilih Mata Kuliah &amp; Kelas Paralel —
                    </option>
                    {academicSchedules.map((s) => (
                      <option
                        key={s.id}
                        value={makeCourseParallelKey(
                          s.course_code,
                          s.class_parallel
                        )}
                      >
                        {s.course_code} ({s.class_parallel}) — {s.course_name} ·{" "}
                        {s.day_of_week} ({s.room})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cls-code">Kode Mata Kuliah</Label>
                <Input
                  id="cls-code"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value.toUpperCase())}
                  placeholder="TI2103"
                  className="font-mono uppercase tabular-nums"
                />
                {fieldErrors.course_code && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.course_code}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cls-parallel">Kelas Paralel</Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="cls-parallel"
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
                          "h-11 md:h-9 min-w-[34px] cursor-pointer rounded-md border px-1.5 font-mono text-xs transition-colors",
                          classParallel === c
                            ? "border-[#3288C8]/50 bg-[#EAF4FB] font-medium text-[#0B5AA2] dark:border-[#38BDF8]/50 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                            : "border-[#DCE4EE] bg-white text-[#606F86] hover:bg-[#F4F7FA] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]"
                        )}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                {fieldErrors.class_parallel && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.class_parallel}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="cls-name">Nama Mata Kuliah</Label>
                <Input
                  id="cls-name"
                  required
                  value={courseName}
                  onChange={(e) => setCourseName(e.target.value)}
                  placeholder="Penelitian Operasional I"
                />
                {fieldErrors.course_name && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.course_name}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <Label htmlFor="cls-year">Tahun Akademik</Label>
                <Input
                  id="cls-year"
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="2026/2027 Ganjil"
                />
                {fieldErrors.academic_year && (
                  <p className="text-xs text-[#C81E1E]">
                    {fieldErrors.academic_year}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 flex items-start gap-2 rounded-lg border border-[#DCE4EE] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#475569] dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                <Lock
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                  aria-hidden="true"
                />
                <span>
                  Hari, jam, ruangan perkuliahan, serta jadwal ujian UTS/UAS
                  tersinkronisasi otomatis dari jadwal terpusat{" "}
                  <strong className="font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    Pengelola Prodi
                  </strong>{" "}
                  berdasarkan Kode MK &amp; Kelas Paralel.
                </span>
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
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Membuat Kelas...</span>
                  </>
                ) : (
                  <span>Buat &amp; Generate Kode</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
