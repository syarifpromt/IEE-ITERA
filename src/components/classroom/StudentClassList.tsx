"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { joinClassByCodeAction } from "@/app/mahasiswa/actions";
import { normalizeJoinCode } from "@/lib/classroom/join-code";
import type { ClassRow } from "@/types/database";
import { cn } from "@/lib/utils";

export interface StudentClassSummary extends ClassRow {
  lecturerName: string;
  materialCount: number;
  assignmentCount: number;
}

export interface StudentClassListProps {
  initialClasses: StudentClassSummary[];
  studentName: string;
  studentNim: string;
}

export function StudentClassList({
  initialClasses,
  studentName,
  studentNim,
}: StudentClassListProps) {
  const router = useRouter();
  const [joinCodeInput, setJoinCodeInput] = React.useState("");
  const [isJoining, setIsJoining] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleJoinClass = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsJoining(true);
    setBanner(null);

    try {
      const result = await joinClassByCodeAction(joinCodeInput);
      if (!result.ok) {
        setBanner({ type: "error", text: result.message });
        return;
      }

      setJoinCodeInput("");
      setBanner({ type: "success", text: result.message });
      router.refresh();
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">Mahasiswa Teknik Industri</Badge>
          <span className="font-mono text-xs tabular-nums text-[#606F86]">
            NIM: {studentNim}
          </span>
        </div>
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827]">
          Kelas Saya — {studentName}
        </h1>
        <p className="text-[13px] text-[#606F86]">
          Akses file modul perkuliahan, kumpulkan file jawaban tugas, dan pantau
          rapor nilai tervalidasi dosen.
        </p>
      </div>

      {/* Inline Join Class Bar */}
      <section className="flex flex-col gap-3 rounded-lg border border-[#DCE4EE] bg-white px-4 py-3.5 md:flex-row md:items-center md:justify-between sm:px-5">
        <div className="flex items-start gap-2.5">
          <KeyRound
            className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5AA2]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-semibold text-[#111827]">
              Gabung ke Kelas dengan Kode 6 Karakter
            </h2>
            <p className="text-xs text-[#606F86]">
              Masukkan kode kelas dari dosen pengampu (contoh:{" "}
              <code className="font-mono text-[11px] text-[#0B5AA2]">
                TI84K2
              </code>
              ).
            </p>
          </div>
        </div>

        <form
          onSubmit={handleJoinClass}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto"
        >
          <Input
            aria-label="Kode kelas 6 karakter"
            value={joinCodeInput}
            onChange={(e) =>
              setJoinCodeInput(normalizeJoinCode(e.target.value).slice(0, 6))
            }
            maxLength={6}
            required
            placeholder="TI84K2"
            className="font-mono tracking-[0.2em] uppercase tabular-nums sm:w-36 text-center"
          />
          <Button
            type="submit"
            disabled={isJoining || joinCodeInput.length !== 6}
          >
            {isJoining ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                <span>Memeriksa...</span>
              </>
            ) : (
              <span>Gabung Kelas</span>
            )}
          </Button>
        </form>
      </section>

      {/* Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs leading-5",
            banner.type === "error"
              ? "animate-iee-shake border-[#C81E1E]/30 bg-[#FEF2F2] text-[#C81E1E]"
              : "animate-iee-fade-up border-[#059669]/30 bg-[#ECFDF5] text-[#065F46]"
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

      {/* Enrolled Classes Grid */}
      {initialClasses.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 rounded-lg border border-[#DCE4EE] bg-white px-6 py-12 text-center shadow-[0_1px_3px_rgba(17,24,39,0.03)]">
          <GraduationCap
            className="h-6 w-6 text-[#606F86]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-[#111827]">
            Anda belum tergabung di kelas mana pun
          </h2>
          <p className="max-w-md text-[13px] text-[#606F86]">
            Minta kode kelas 6 karakter kepada dosen pengampu mata kuliah Anda
            dan masukkan pada kolom di atas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {initialClasses.map((cls) => (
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

                <p className="text-xs text-[#334155]">{cls.lecturerName}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#606F86]">
                  <span>{cls.materialCount} File Modul</span>
                  <span className="text-[#CBD5E1]">·</span>
                  <span>{cls.assignmentCount} Tugas</span>
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-[#EEF2F7] bg-[#F4F7FA]/60 px-4 py-3 sm:px-5">
                <Button asChild variant="outline" size="sm" className="group w-full sm:w-auto">
                  <Link href={`/mahasiswa/kelas/${cls.id}`}>
                    <span>Buka Ruang Kelas</span>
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
    </div>
  );
}
