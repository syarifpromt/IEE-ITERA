"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Loader2,
  MapPin,
  QrCode,
} from "lucide-react";
import { TodayScheduleSummaryStrip } from "@/components/academic/TodayScheduleSummaryStrip";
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
import { joinClassByCodeAction } from "@/app/mahasiswa/actions";
import { formatScheduleRange } from "@/lib/academic/filter";
import { resolvePersonalClassSchedules } from "@/lib/academic/personal-schedule";
import { normalizeJoinCode } from "@/lib/classroom/join-code";
import type {
  AcademicScheduleRow,
  ClassRow,
  ExamScheduleRow,
} from "@/types/database";
import { cn } from "@/lib/utils";

export interface StudentClassSummary extends ClassRow {
  lecturerName: string;
  materialCount: number;
  assignmentCount: number;
}

export type QrJoinInvitePreview =
  | {
      status: "found";
      joinCode: string;
      classId: string;
      course_code: string;
      course_name: string;
      class_parallel: string;
      academic_year: string;
      lecturerName: string;
      alreadyJoined: boolean;
    }
  | {
      status: "not_found";
      joinCode: string;
    };

export interface StudentClassListProps {
  initialClasses: StudentClassSummary[];
  studentName: string;
  studentNim: string;
  academicSchedules?: AcademicScheduleRow[];
  examSchedules?: ExamScheduleRow[];
  qrJoinInvite?: QrJoinInvitePreview | null;
}

export function StudentClassList({
  initialClasses,
  studentName,
  studentNim,
  academicSchedules = [],
  examSchedules = [],
  qrJoinInvite = null,
}: StudentClassListProps) {
  const router = useRouter();
  const [joinCodeInput, setJoinCodeInput] = React.useState(() =>
    qrJoinInvite?.status === "found" && !qrJoinInvite.alreadyJoined
      ? qrJoinInvite.joinCode
      : ""
  );
  const [inviteModalOpen, setInviteModalOpen] = React.useState(() =>
    Boolean(qrJoinInvite)
  );
  const [isJoining, setIsJoining] = React.useState(false);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const scheduleByClassId = React.useMemo(() => {
    const resolved = resolvePersonalClassSchedules(
      initialClasses,
      academicSchedules
    );
    return new Map(resolved.items.map((item) => [item.classId, item]));
  }, [initialClasses, academicSchedules]);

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

  const handleConfirmQrInvite = async () => {
    if (!qrJoinInvite || qrJoinInvite.status !== "found") return;
    if (qrJoinInvite.alreadyJoined) {
      setInviteModalOpen(false);
      router.push(`/mahasiswa/kelas/${qrJoinInvite.classId}`);
      return;
    }

    setIsJoining(true);
    setBanner(null);
    try {
      const result = await joinClassByCodeAction(qrJoinInvite.joinCode);
      if (!result.ok) {
        setBanner({ type: "error", text: result.message });
        setInviteModalOpen(false);
        router.replace("/mahasiswa");
        return;
      }

      setInviteModalOpen(false);
      setJoinCodeInput("");
      const targetId = result.joinedClass?.id ?? qrJoinInvite.classId;
      router.push(`/mahasiswa/kelas/${targetId}`);
    } finally {
      setIsJoining(false);
    }
  };

  const dismissInviteModal = (nextOpen: boolean) => {
    setInviteModalOpen(nextOpen);
    if (!nextOpen && qrJoinInvite) {
      router.replace("/mahasiswa");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
          Kelas Saya — {studentName}
        </h1>
        <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
          NIM{" "}
          <span className="font-mono font-medium tabular-nums text-[#334155] dark:text-[#CBD5E1]">
            {studentNim}
          </span>{" "}
          · Akses file modul perkuliahan, kumpulkan file jawaban tugas, dan
          pantau rapor nilai tervalidasi dosen.
        </p>
      </div>

      {/* Compact Today Schedule & Upcoming UTS/UAS Summary Strip */}
      <TodayScheduleSummaryStrip
        role="mahasiswa"
        classes={initialClasses}
        academicSchedules={academicSchedules}
        examSchedules={examSchedules}
      />

      {/* Inline Join Class Bar */}
      <section className="flex flex-col gap-3 rounded-lg border border-[#DCE4EE] bg-white px-4 py-3.5 md:flex-row md:items-center md:justify-between sm:px-5 dark:border-[#1E293B] dark:bg-[#111827]">
        <div className="flex items-start gap-2.5">
          <KeyRound
            className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5">
            <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
              Gabung ke Kelas dengan Kode 6 Karakter atau Pindai QR Dosen
            </h2>
            <p className="text-xs text-[#606F86] dark:text-[#94A3B8]">
              Pindai QR Code kelas menggunakan kamera ponsel atau ketik kode 6
              karakter (contoh:{" "}
              <code className="font-mono text-[11px] text-[#0B5AA2] dark:text-[#38BDF8]">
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

      {/* Enrolled Classes Grid */}
      {initialClasses.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 rounded-lg border border-[#DCE4EE] bg-white px-6 py-12 text-center shadow-[0_1px_3px_rgba(17,24,39,0.03)] dark:border-[#1E293B] dark:bg-[#111827]">
          <GraduationCap
            className="h-6 w-6 text-[#606F86] dark:text-[#94A3B8]"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
            Anda belum tergabung di kelas mana pun
          </h2>
          <p className="max-w-md text-[13px] text-[#606F86] dark:text-[#94A3B8]">
            Pindai QR Code kelas yang ditampilkan dosen pengampu atau masukkan
            kode kelas 6 karakter pada kolom di atas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {initialClasses.map((cls) => (
            <article
              key={cls.id}
              className="hover-lift-subtle flex flex-col justify-between rounded-lg border border-[#DCE4EE] bg-white shadow-[0_1px_3px_rgba(17,24,39,0.03)] hover:border-[#3288C8]/55 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-[#38BDF8]/50"
            >
              <div className="flex flex-col gap-2 px-4 py-4 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded border border-[#DCE4EE] bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#111827] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]">
                      {cls.course_code}
                    </span>
                    <span className="rounded border border-[#3288C8]/25 bg-[#EAF4FB] px-1.5 py-0.5 font-mono text-xs font-medium text-[#0B5AA2] dark:border-[#38BDF8]/35 dark:bg-[#0F2942] dark:text-[#38BDF8]">
                      Kelas {cls.class_parallel}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                    {cls.academic_year}
                  </span>
                </div>

                <h2 className="text-[15px] font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]">
                  {cls.course_name}
                </h2>

                <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                  {cls.lecturerName}
                </p>

                {(() => {
                  const sch = scheduleByClassId.get(cls.id);
                  if (!sch || !sch.isScheduled) return null;
                  return (
                    <div className="flex flex-wrap items-center gap-2 rounded-md border border-[#E4ECF4] bg-[#F4F7FA]/80 px-2.5 py-1.5 text-xs text-[#334155] dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                        <CalendarDays
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>{sch.day_of_week}</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatScheduleRange(
                          sch.start_time ?? "",
                          sch.end_time ?? ""
                        )}
                      </span>
                      <span className="text-[#CBD5E1] dark:text-[#475569]">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <MapPin
                          className="h-3 w-3 text-[#606F86] dark:text-[#94A3B8]"
                          aria-hidden="true"
                        />
                        <span>{sch.room}</span>
                      </span>
                      {typeof sch.sks === "number" && (
                        <>
                          <span className="text-[#CBD5E1] dark:text-[#475569]">
                            ·
                          </span>
                          <span className="font-mono">{sch.sks} SKS</span>
                        </>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                  <span>{cls.materialCount} File Modul</span>
                  <span className="text-[#CBD5E1] dark:text-[#475569]">·</span>
                  <span>{cls.assignmentCount} Tugas</span>
                </div>
              </div>

              <div className="flex items-center justify-end border-t border-[#EEF2F7] bg-[#F4F7FA]/60 px-4 py-3 sm:px-5 dark:border-[#1E293B] dark:bg-[#0F172A]/75">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="group w-full sm:w-auto"
                >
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

      {/* 1-Tap QR / Direct Link Class Invitation Modal */}
      {qrJoinInvite && (
        <Dialog open={inviteModalOpen} onOpenChange={dismissInviteModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode
                  className="h-5 w-5 text-[#0B5AA2] dark:text-[#38BDF8]"
                  aria-hidden="true"
                />
                <span>
                  {qrJoinInvite.status === "found"
                    ? qrJoinInvite.alreadyJoined
                      ? "Anda Sudah Tergabung di Kelas Ini"
                      : "Undangan Gabung Ruang Kelas"
                    : "Kode Undangan Tidak Ditemukan"}
                </span>
              </DialogTitle>
              <DialogDescription>
                {qrJoinInvite.status === "found"
                  ? qrJoinInvite.alreadyJoined
                    ? "Kelas ini sudah terdaftar pada akun Mahasiswa Anda."
                    : "Pastikan mata kuliah dan kelas paralel di bawah sesuai dengan kelas yang Anda ambil."
                  : `Kode kelas "${qrJoinInvite.joinCode}" tidak ditemukan atau sudah tidak berlaku.`}
              </DialogDescription>
            </DialogHeader>

            {qrJoinInvite.status === "found" && (
              <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-2 rounded-xl border border-[#DCE4EE] bg-[#F8FAFC] p-4 dark:border-[#1E293B] dark:bg-[#0F172A]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="code">{qrJoinInvite.course_code}</Badge>
                    <Badge variant="primary">
                      Kelas {qrJoinInvite.class_parallel}
                    </Badge>
                    <Badge variant="muted">{qrJoinInvite.academic_year}</Badge>
                  </div>
                  <h3 className="text-base font-semibold text-[#111827] dark:text-[#F1F5F9]">
                    {qrJoinInvite.course_name}
                  </h3>
                  <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                    Dosen Pengampu:{" "}
                    <span className="font-medium text-[#111827] dark:text-[#F1F5F9]">
                      {qrJoinInvite.lecturerName}
                    </span>
                  </p>
                  <p className="font-mono text-xs text-[#0B5AA2] dark:text-[#38BDF8]">
                    Kode Kelas: {qrJoinInvite.joinCode}
                  </p>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => dismissInviteModal(false)}
              >
                Tutup
              </Button>
              {qrJoinInvite.status === "found" && (
                <Button
                  type="button"
                  disabled={isJoining}
                  onClick={handleConfirmQrInvite}
                >
                  {isJoining ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      <span>Menggabungkan...</span>
                    </>
                  ) : qrJoinInvite.alreadyJoined ? (
                    <>
                      <span>Buka Ruang Kelas</span>
                      <ArrowRight aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <CheckCircle2 aria-hidden="true" />
                      <span>Gabung &amp; Masuk Kelas</span>
                    </>
                  )}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
