"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Plus,
} from "lucide-react";
import { CopyJoinCodeChip } from "@/components/classroom/CopyJoinCodeChip";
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
import { createClassAction } from "@/app/dosen/actions";
import { DEFAULT_PARALLEL_CLASSES } from "@/lib/academic/seed-data";
import type { ClassRow } from "@/types/database";
import { cn } from "@/lib/utils";

export interface LecturerClassSummary extends ClassRow {
  studentCount: number;
  materialCount: number;
  assignmentCount: number;
}

export interface LecturerClassListProps {
  initialClasses: LecturerClassSummary[];
  lecturerName: string;
  isProdiAdmin: boolean;
}

export function LecturerClassList({
  initialClasses,
  lecturerName,
  isProdiAdmin,
}: LecturerClassListProps) {
  const [classes, setClasses] =
    React.useState<LecturerClassSummary[]>(initialClasses);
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
      };
      setClasses((prev) => [created, ...prev]);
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
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">Ruang Dosen TI ITERA</Badge>
            {isProdiAdmin && <Badge variant="gold">Pengelola Prodi</Badge>}
          </div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827]">
            Kelas Saya — {lecturerName}
          </h1>
          <p className="text-[13px] text-[#606F86]">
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

      {/* Feedback Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-5",
            banner.type === "error"
              ? "border-[#C81E1E]/30 bg-[#FEF2F2] text-[#C81E1E]"
              : "border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]"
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE4EE] bg-white px-4 py-3.5">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[#111827]">
              Panel Pengelola Program Studi
            </span>
            <p className="text-xs text-[#606F86]">
              Perbarui jadwal kuliah publik TI ITERA (RA–RD) atau terbitkan file
              Berita Acara resmi prodi.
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

      {/* Classes Grid */}
      {classes.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-[#DCE4EE] bg-white px-6 py-12 text-center shadow-[0_1px_3px_rgba(17,24,39,0.03)]">
          <GraduationCap
            className="h-6 w-6 text-[#606F86]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex max-w-md flex-col gap-1">
            <h2 className="text-sm font-semibold text-[#111827]">
              Belum ada ruang kelas yang dibuat
            </h2>
            <p className="text-[13px] text-[#606F86]">
              Buat ruang kelas pertama Anda untuk mendapatkan{" "}
              <code className="font-mono text-xs text-[#0B5AA2]">join_code</code>{" "}
              6 karakter yang dapat dibagikan kepada mahasiswa.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(true)}>
            <Plus aria-hidden="true" />
            <span>Buat Kelas Pertama</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {classes.map((cls) => (
            <article
              key={cls.id}
              className="hover-lift-subtle flex flex-col justify-between rounded-lg border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] hover:border-[#3288C8]/55"
            >
              <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded border border-[#DCE4EE] bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#111827]">
                      {cls.course_code}
                    </span>
                    <span className="rounded border border-[#3288C8]/25 bg-[#EAF4FB] px-1.5 py-0.5 font-mono text-xs font-medium text-[#0B5AA2]">
                      Kelas {cls.class_parallel}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#606F86]">
                    {cls.academic_year}
                  </span>
                </div>

                <h2 className="text-[15px] font-semibold tracking-tight text-[#111827]">
                  {cls.course_name}
                </h2>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#606F86]">
                  <span>{cls.studentCount} Mahasiswa</span>
                  <span className="text-[#CBD5E1]">·</span>
                  <span>{cls.materialCount} File Modul</span>
                  <span className="text-[#CBD5E1]">·</span>
                  <span>{cls.assignmentCount} Tugas</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EEF2F7] bg-[#F4F7FA]/60 px-4 py-3 sm:px-5">
                <CopyJoinCodeChip joinCode={cls.join_code} compact />
                <Button asChild variant="outline" size="sm" className="group">
                  <Link href={`/dosen/kelas/${cls.id}`}>
                    <span>Masuk Kelas</span>
                    <ArrowRight
                      className="transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </Button>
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
                            ? "border-[#3288C8]/50 bg-[#EAF4FB] font-medium text-[#0B5AA2]"
                            : "border-[#DCE4EE] bg-white text-[#606F86] hover:bg-[#F4F7FA]"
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
