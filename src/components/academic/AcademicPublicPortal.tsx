"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  FileText,
  RotateCcw,
  Search,
} from "lucide-react";
import { IeeIteraLogo } from "@/components/brand/IeeIteraLogo";
import { ResponsivePdfViewer } from "@/components/pdf/ResponsivePdfViewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  filterBeritaAcara,
  filterSchedules,
  formatIndonesianDate,
  formatScheduleRange,
  getAvailableParallelClasses,
  normalizeCategoryLabel,
} from "@/lib/academic/filter";
import {
  ACADEMIC_DAYS,
  ACADEMIC_SEMESTERS,
  BERITA_ACARA_CATEGORIES,
} from "@/lib/academic/seed-data";
import { sanitizeDocumentUrl } from "@/lib/security/validation";
import type { AcademicScheduleRow, BeritaAcaraRow } from "@/types/database";
import { cn } from "@/lib/utils";

export interface AcademicPublicPortalProps {
  schedules: AcademicScheduleRow[];
  beritaAcara: BeritaAcaraRow[];
  schedulesSource: "supabase" | "seed";
  beritaAcaraSource: "supabase" | "seed";
}

const DEFAULT_VISIBLE_ROWS = 10;

function getCategoryPillClass(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (normalized === "pengumuman") {
    return "bg-[#EAF4FB] text-[#0B5AA2]";
  }
  return "bg-[#FDF8E8] text-[#7A5D13]";
}

function getCategoryBadgeVariant(category: string): "default" | "gold" {
  return category.trim().toLowerCase() === "pengumuman" ? "default" : "gold";
}

export function AcademicPublicPortal({
  schedules,
  beritaAcara,
}: AcademicPublicPortalProps) {
  const [mobileSection, setMobileSection] = React.useState<"jadwal" | "berita">(
    "jadwal"
  );
  const [activeNav, setActiveNav] = React.useState<"jadwal" | "berita">(
    "jadwal"
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedSemester, setSelectedSemester] = React.useState("all");
  const [selectedClass, setSelectedClass] = React.useState("all");
  const [selectedDay, setSelectedDay] = React.useState("all");
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [showAllRows, setShowAllRows] = React.useState(false);
  const [previewDoc, setPreviewDoc] = React.useState<BeritaAcaraRow | null>(
    null
  );

  const parallelClasses = React.useMemo(
    () => getAvailableParallelClasses(schedules),
    [schedules]
  );

  const filteredSchedules = React.useMemo(
    () =>
      filterSchedules(schedules, {
        searchQuery,
        semester: selectedSemester,
        classParallel: selectedClass,
        dayOfWeek: selectedDay,
      }),
    [schedules, searchQuery, selectedSemester, selectedClass, selectedDay]
  );

  const filteredBerita = React.useMemo(
    () => filterBeritaAcara(beritaAcara, selectedCategory),
    [beritaAcara, selectedCategory]
  );

  const latestBerita = React.useMemo(() => {
    const sorted = filterBeritaAcara(beritaAcara, "all");
    return sorted[0] ?? null;
  }, [beritaAcara]);

  const uniqueCourseCount = React.useMemo(
    () => new Set(schedules.map((s) => s.course_code.toUpperCase())).size,
    [schedules]
  );

  const hasActiveScheduleFilter =
    searchQuery.trim().length > 0 ||
    selectedSemester !== "all" ||
    selectedClass !== "all" ||
    selectedDay !== "all";

  const resetScheduleFilters = () => {
    setSearchQuery("");
    setSelectedSemester("all");
    setSelectedClass("all");
    setSelectedDay("all");
    setShowAllRows(false);
  };

  const displayedSchedules =
    showAllRows || hasActiveScheduleFilter
      ? filteredSchedules
      : filteredSchedules.slice(0, DEFAULT_VISIBLE_ROWS);

  const canToggleExpand =
    !hasActiveScheduleFilter && filteredSchedules.length > DEFAULT_VISIBLE_ROWS;

  const parallelRangeLabel =
    parallelClasses.length > 0
      ? `${parallelClasses[0]} – ${parallelClasses[parallelClasses.length - 1]}`
      : "RA – RD";

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F4F7FA] text-[#111827] flex flex-col">
      {/* ====================================================================
       * STITCH D1 / M1: CRISP INSTITUTIONAL TOP NAVBAR
       * ==================================================================== */}
      <header className="sticky top-0 z-30 border-b border-[#DCE4EE] bg-white/95 backdrop-blur-sm shadow-sm">
        <div className="mx-auto flex h-16 md:h-[68px] max-w-[1280px] items-center justify-between gap-4 px-4 md:px-8">
          {/* Desktop Stitch D1 Brand Lockup (Logo + Hairline Divider + Full Name) */}
          <Link
            href="/"
            className="hidden md:flex items-center gap-3.5 shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/25 rounded-lg"
          >
            <Image
              src="/logo-ti-itera.png"
              alt="Logo Teknik Industri Institut Teknologi Sumatera"
              width={40}
              height={40}
              loading="eager"
              className="h-10 w-10 object-contain shrink-0"
            />
            <span
              className="h-7 w-px bg-[#DCE4EE] shrink-0"
              aria-hidden="true"
            />
            <div className="flex flex-col">
              <span className="text-[16px] font-bold tracking-tight leading-none text-[#111827] whitespace-nowrap">
                Industrial Engineering E-Learning
              </span>
              <span className="mt-1 text-[12px] font-medium text-[#606F86] whitespace-nowrap">
                Teknik Industri Institut Teknologi Sumatera
              </span>
            </div>
          </Link>

          {/* Mobile Stitch M1 Compact Brand */}
          <div className="flex md:hidden min-w-0 items-center">
            <IeeIteraLogo
              variant="on-light"
              size="sm"
              subtitleText="Teknik Industri • ITERA"
              href="/"
              className="min-w-0"
            />
          </div>

          {/* M1 Mobile Single CTA */}
          <div className="flex md:hidden items-center shrink-0">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0B5AA2] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#084782]"
            >
              Masuk
            </Link>
          </div>

          {/* D1 Desktop Action Pair */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#CBD5E1] bg-white px-4 text-[13px] font-semibold text-[#111827] transition-colors duration-state-change hover:bg-[#EEF2F7] whitespace-nowrap"
            >
              Masuk Kelas
            </Link>
            <Link
              href="/register"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0B5AA2] px-4 text-[13px] font-semibold text-white transition-colors duration-state-change hover:bg-[#084782] whitespace-nowrap"
            >
              Daftar Akun
            </Link>
          </div>
        </div>
      </header>

      {/* ====================================================================
       * STITCH D1 (Desktop): ARCHITECTURAL COBALT BLUEPRINT HERO BAND (#0B5AA2)
       * ==================================================================== */}
      <section
        id="top"
        className="relative hidden md:block overflow-hidden border-b border-[#084782] bg-[#0B5AA2] text-white"
      >
        {/* Subtle 32px Architectural Blueprint Grid (SVG Vector) */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.06]"
        >
          <defs>
            <pattern
              id="stitch-d1-grid"
              width="32"
              height="32"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#stitch-d1-grid)" />
        </svg>

        <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col justify-between gap-8 px-8 py-10 lg:flex-row lg:items-end">
          <div className="flex max-w-3xl flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                <span>Semester Ganjil 2026/2027</span>
              </span>
              <span className="text-[13px] font-medium text-white/85">
                Program Studi Teknik Industri • ITERA
              </span>
            </div>

            <h1 className="text-[32px] lg:text-[36px] font-bold leading-[1.22] tracking-[-0.5px] text-white text-balance">
              Pusat Informasi Akademik &amp; Kelas Digital Teknik Industri ITERA
            </h1>

            <p className="max-w-2xl text-[15px] lg:text-base leading-[26px] text-white/90 text-pretty">
              Akses jadwal perkuliahan paralel resmi, arsip Berita Acara program
              studi, dan ruang pengumpulan file tugas terintegrasi evaluasi AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="#jadwal-kuliah"
              onClick={() => setActiveNav("jadwal")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-5 py-2 text-sm font-semibold text-[#0B5AA2] shadow-sm transition-colors duration-state-change hover:bg-[#EAF4FB] whitespace-nowrap"
            >
              <CalendarDays
                className="h-[18px] w-[18px]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Lihat Jadwal Kuliah</span>
            </a>
            <a
              href="#berita-acara"
              onClick={() => setActiveNav("berita")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/40 bg-[#084782]/60 px-5 py-2 text-sm font-semibold text-white transition-colors duration-state-change hover:bg-[#084782] whitespace-nowrap"
            >
              <FileText
                className="h-[18px] w-[18px]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Berita Acara</span>
            </a>
          </div>
        </div>
      </section>

      {/* ====================================================================
       * STITCH D1 (Desktop): DEDICATED PORTAL SECTION NAVIGATION BAR
       * ==================================================================== */}
      <nav
        aria-label="Navigasi Konten Portal"
        className="hidden md:block border-b border-[#DCE4EE] bg-white"
      >
        <div className="mx-auto flex h-12 max-w-[1280px] items-center justify-between gap-6 px-8">
          <div className="flex h-full items-center gap-7">
            <a
              href="#jadwal-kuliah"
              onClick={() => setActiveNav("jadwal")}
              className={cn(
                "inline-flex h-full items-center gap-2 border-b-2 text-[13px] transition-colors duration-state-change whitespace-nowrap",
                activeNav === "jadwal"
                  ? "border-[#0B5AA2] font-semibold text-[#0B5AA2]"
                  : "border-transparent font-medium text-[#334155] hover:text-[#111827]"
              )}
            >
              <CalendarDays
                className="h-[17px] w-[17px]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Jadwal Kuliah</span>
              <span
                className={cn(
                  "rounded-[6px] px-1.5 py-0.5 font-mono text-xs tabular-nums",
                  activeNav === "jadwal"
                    ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2]"
                    : "text-[#606F86]"
                )}
              >
                {schedules.length}
              </span>
            </a>

            <a
              href="#berita-acara"
              onClick={() => setActiveNav("berita")}
              className={cn(
                "inline-flex h-full items-center gap-2 border-b-2 text-[13px] transition-colors duration-state-change whitespace-nowrap",
                activeNav === "berita"
                  ? "border-[#0B5AA2] font-semibold text-[#0B5AA2]"
                  : "border-transparent font-medium text-[#334155] hover:text-[#111827]"
              )}
            >
              <FileText
                className="h-[17px] w-[17px]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Berita Acara</span>
              <span
                className={cn(
                  "rounded-[6px] px-1.5 py-0.5 font-mono text-xs tabular-nums",
                  activeNav === "berita"
                    ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2]"
                    : "text-[#606F86]"
                )}
              >
                {beritaAcara.length}
              </span>
            </a>
          </div>

          <span className="font-mono text-xs text-[#606F86]">
            Kurikulum Aktif • Kelas Paralel {parallelRangeLabel.replace(/\s+/g, "")}
          </span>
        </div>
      </nav>

      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-4 px-4 py-4 md:gap-12 md:px-8 md:py-8">
        {/* ================================================================
         * STITCH M1 (Mobile < 768px): COMPACT COBALT STRIP + 2-WAY TOGGLE
         * ================================================================ */}
        <div className="relative overflow-hidden rounded-xl bg-[#0B5AA2] px-4 py-3 text-white flex items-center justify-between gap-3 md:hidden">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.06]"
          >
            <defs>
              <pattern
                id="stitch-m1-grid"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#stitch-m1-grid)" />
          </svg>
          <div className="relative z-10 flex flex-col">
            <span className="text-xs font-semibold text-[#FDF8E8]">
              Semester Ganjil 2026/2027
            </span>
            <span className="text-sm font-bold text-white">
              Portal Akademik TI ITERA
            </span>
          </div>
          <span className="relative z-10 shrink-0 rounded-[6px] border border-white/20 bg-[#084782] px-2.5 py-1 font-mono text-xs font-semibold text-white">
            {uniqueCourseCount} MK
          </span>
        </div>

        <div
          className="grid grid-cols-2 rounded-lg border border-[#DCE4EE] bg-white p-1 md:hidden"
          role="tablist"
          aria-label="Pilih seksi portal publik"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === "jadwal"}
            onClick={() => setMobileSection("jadwal")}
            className={cn(
              "min-h-[44px] cursor-pointer rounded-[6px] text-[13px] transition-colors",
              mobileSection === "jadwal"
                ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2]"
                : "font-medium text-[#334155]"
            )}
          >
            Jadwal Kuliah
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === "berita"}
            onClick={() => setMobileSection("berita")}
            className={cn(
              "min-h-[44px] cursor-pointer rounded-[6px] text-[13px] transition-colors",
              mobileSection === "berita"
                ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2]"
                : "font-medium text-[#334155]"
            )}
          >
            Berita Acara File
          </button>
        </div>

        {/* ================================================================
         * SECTION 1: JADWAL MATA KULIAH AKTIF (Exact Stitch D1 & M1)
         * ================================================================ */}
        <section
          id="jadwal-kuliah"
          className={cn(
            "scroll-mt-20 flex flex-col gap-4",
            mobileSection !== "jadwal" && "hidden md:flex"
          )}
        >
          {/* Desktop Section Title Row */}
          <div className="hidden md:flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <h2 className="text-[22px] font-bold tracking-[-0.2px] text-[#111827]">
                Jadwal Mata Kuliah Aktif
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#606F86]">
                {filteredSchedules.length} dari {schedules.length} jadwal
                ditampilkan
              </span>
            </div>
            <div className="flex items-center gap-3">
              {hasActiveScheduleFilter && (
                <button
                  type="button"
                  onClick={resetScheduleFilters}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0B5AA2] hover:text-[#084782]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Filter</span>
                </button>
              )}
              <span className="text-xs font-semibold text-[#606F86]">
                Semester Ganjil 2026/2027
              </span>
            </div>
          </div>

          {/* Mobile Search & Horizontal Filter Chips (Exact Stitch M1) */}
          <div className="flex flex-col gap-3 md:hidden">
            <div className="relative flex items-center">
              <Search
                aria-hidden="true"
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-[#606F86]"
              />
              <input
                type="search"
                aria-label="Cari MK, kode, atau dosen"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari MK, kode, atau dosen..."
                className="min-h-[44px] w-full rounded-lg border border-[#DCE4EE] bg-white pl-10 pr-4 py-2 text-[15px] text-[#111827] placeholder:text-[#606F86] focus:border-[#3288C8] focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20"
              />
            </div>

            <div
              className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
              role="group"
              aria-label="Filter Semester, Kelas, dan Hari"
            >
              <select
                aria-label="Filter Semester Mobile"
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="min-h-[44px] shrink-0 cursor-pointer rounded-lg border border-[#DCE4EE] bg-white px-3 text-[13px] font-medium text-[#111827] focus:border-[#3288C8] focus:outline-none"
              >
                <option value="all">Semua Sem</option>
                {ACADEMIC_SEMESTERS.map((sem) => (
                  <option key={sem} value={String(sem)}>
                    Semester {sem}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter Hari Mobile"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="min-h-[44px] shrink-0 cursor-pointer rounded-lg border border-[#DCE4EE] bg-white px-3 text-[13px] font-medium text-[#111827] focus:border-[#3288C8] focus:outline-none"
              >
                <option value="all">Semua Hari</option>
                {ACADEMIC_DAYS.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-pressed={selectedClass === "all"}
                onClick={() => setSelectedClass("all")}
                className={cn(
                  "min-h-[44px] shrink-0 cursor-pointer rounded-lg border px-3.5 text-[13px] font-medium transition-colors",
                  selectedClass === "all"
                    ? "border-[#0B5AA2] bg-[#0B5AA2] font-semibold text-white"
                    : "border-[#DCE4EE] bg-white text-[#334155]"
                )}
              >
                Semua
              </button>
              {parallelClasses.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  aria-pressed={selectedClass === cls}
                  onClick={() => setSelectedClass(cls)}
                  className={cn(
                    "min-h-[44px] shrink-0 cursor-pointer rounded-lg border px-3.5 font-mono text-[13px] font-medium transition-colors",
                    selectedClass === cls
                      ? "border-[#0B5AA2] bg-[#0B5AA2] font-semibold text-white"
                      : "border-[#DCE4EE] bg-white text-[#334155]"
                  )}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          {/* Unified Surface: Desktop Filter + 8-Col Table & Mobile List */}
          <div className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white">
            {/* Desktop Stitch D1 2-Row Filter Toolbar */}
            <div className="hidden md:flex flex-col gap-3 border-b border-[#DCE4EE] bg-white p-4">
              <div className="grid grid-cols-12 items-center gap-3">
                <div className="relative col-span-5 flex items-center">
                  <Search
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-[#606F86]"
                  />
                  <input
                    id="schedule-search"
                    type="search"
                    aria-label="Cari kode MK, mata kuliah, ruangan, atau dosen"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kode MK, mata kuliah, atau dosen..."
                    className="min-h-[40px] w-full rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] pl-9 pr-3 py-1.5 text-sm text-[#111827] placeholder:text-[#606F86] transition-colors focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20"
                  />
                </div>

                <div className="col-span-3">
                  <select
                    id="semester-select"
                    aria-label="Pilih Semester"
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="min-h-[40px] w-full cursor-pointer rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-1.5 text-sm text-[#111827] transition-colors focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20"
                  >
                    <option value="all">Semua Semester (1–8)</option>
                    {ACADEMIC_SEMESTERS.map((sem) => (
                      <option key={sem} value={String(sem)}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>

                <div
                  className="col-span-4 flex flex-wrap items-center justify-end gap-1.5"
                  role="group"
                  aria-label="Filter Kelas Paralel"
                >
                  <span className="mr-1 text-xs font-semibold text-[#606F86]">
                    Kelas
                  </span>
                  <button
                    type="button"
                    aria-pressed={selectedClass === "all"}
                    onClick={() => setSelectedClass("all")}
                    className={cn(
                      "min-h-8 cursor-pointer rounded-[6px] border px-3 text-xs font-semibold transition-colors",
                      selectedClass === "all"
                        ? "border-[#3288C8] bg-[#EAF4FB] text-[#0B5AA2]"
                        : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#EEF2F7]"
                    )}
                  >
                    Semua
                  </button>
                  {parallelClasses.map((cls) => (
                    <button
                      key={cls}
                      type="button"
                      aria-pressed={selectedClass === cls}
                      onClick={() => setSelectedClass(cls)}
                      className={cn(
                        "min-h-8 cursor-pointer rounded-[6px] border px-3 font-mono text-xs font-semibold transition-colors",
                        selectedClass === cls
                          ? "border-[#3288C8] bg-[#EAF4FB] text-[#0B5AA2]"
                          : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#EEF2F7]"
                      )}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5 border-t border-[#DCE4EE] pt-2.5"
                role="group"
                aria-label="Filter Hari"
              >
                <span className="mr-1.5 text-xs font-semibold text-[#606F86]">
                  Hari
                </span>
                <button
                  type="button"
                  aria-pressed={selectedDay === "all"}
                  onClick={() => setSelectedDay("all")}
                  className={cn(
                    "min-h-8 cursor-pointer rounded-[6px] px-3 text-xs font-semibold transition-colors",
                    selectedDay === "all"
                      ? "bg-[#0B5AA2] text-white"
                      : "text-[#334155] hover:bg-[#EEF2F7]"
                  )}
                >
                  Semua
                </button>
                {ACADEMIC_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={selectedDay === day}
                    onClick={() => setSelectedDay(day)}
                    className={cn(
                      "min-h-8 cursor-pointer rounded-[6px] px-3 text-xs font-semibold transition-colors",
                      selectedDay === day
                        ? "bg-[#0B5AA2] text-white"
                        : "text-[#334155] hover:bg-[#EEF2F7]"
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            {/* Empty State */}
            {filteredSchedules.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-[#111827]">
                  Tidak ada jadwal kuliah yang cocok
                </p>
                <p className="text-xs text-[#606F86]">
                  Ubah kata kunci pencarian atau pilih semester, hari, dan kelas
                  paralel lainnya.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetScheduleFilters}
                >
                  <RotateCcw aria-hidden="true" />
                  <span>Reset Filter</span>
                </Button>
              </div>
            ) : (
              <>
                {/* Mobile Stitch M1 Vertical Schedule List (< 768px) */}
                <div
                  className="divide-y divide-[#DCE4EE] md:hidden"
                  aria-label="Daftar Jadwal Kuliah"
                >
                  {displayedSchedules.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col gap-1.5 p-4"
                    >
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="font-semibold text-[#0B5AA2]">
                          {item.course_code} • Kelas {item.class_parallel}
                        </span>
                        <span className="tabular-nums text-[#606F86]">
                          Sem {item.semester} • {item.sks} SKS
                        </span>
                      </div>
                      <h3 className="text-[15px] font-semibold leading-snug text-[#111827]">
                        {item.course_name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 font-mono text-xs tabular-nums text-[#334155]">
                        <span>
                          {item.day_of_week},{" "}
                          {formatScheduleRange(item.start_time, item.end_time)}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span>{item.room}</span>
                      </div>
                      <p className="text-[13px] text-[#606F86]">
                        {item.lecturer_name}
                      </p>
                    </article>
                  ))}
                </div>

                {/* Desktop Stitch D1 Clean Precision 8-Column Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#DCE4EE] bg-[#F4F7FA]">
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86]">
                          Kode MK
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86]">
                          Mata Kuliah
                        </th>
                        <th className="py-3 px-4 text-center text-xs font-semibold text-[#606F86]">
                          SKS
                        </th>
                        <th className="py-3 px-4 text-center text-xs font-semibold text-[#606F86]">
                          Sem
                        </th>
                        <th className="py-3 px-4 text-center text-xs font-semibold text-[#606F86]">
                          Kelas
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86]">
                          Hari &amp; Jam
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86]">
                          Ruangan
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86]">
                          Dosen Pengampu
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE4EE] text-[14px]">
                      {displayedSchedules.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors duration-state-change hover:bg-[#F4F7FA]/60"
                        >
                          <td className="whitespace-nowrap py-3.5 px-5 font-mono text-xs font-semibold tabular-nums text-[#0B5AA2]">
                            {item.course_code}
                          </td>
                          <td className="py-3.5 px-5 font-medium text-[#111827]">
                            {item.course_name}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-sm tabular-nums text-[#334155]">
                            {item.sks}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-sm tabular-nums text-[#334155]">
                            {item.semester}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex rounded-[6px] bg-[#EAF4FB] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2]">
                              {item.class_parallel}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-5 font-mono text-xs tabular-nums text-[#111827]">
                            {item.day_of_week},{" "}
                            {formatScheduleRange(item.start_time, item.end_time)}
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-5 font-mono text-xs text-[#334155]">
                            {item.room}
                          </td>
                          <td className="py-3.5 px-5 text-[#334155]">
                            {item.lecturer_name}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Expand / Collapse Footer Bar */}
                {canToggleExpand && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE4EE] bg-[#F4F7FA] px-4 py-3 md:px-5">
                    <span className="font-mono text-xs tabular-nums text-[#606F86]">
                      Menampilkan {displayedSchedules.length} dari{" "}
                      {filteredSchedules.length} jadwal perkuliahan
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllRows((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0B5AA2] transition-colors hover:text-[#084782]"
                    >
                      {showAllRows ? (
                        <>
                          <span>Ringkas Daftar</span>
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          <span>
                            Tampilkan Semua {filteredSchedules.length} Jadwal
                          </span>
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Mobile Stitch M1 Bottom Preview Card: Berita Acara Terbaru */}
          {latestBerita && (
            <section className="flex flex-col gap-3 rounded-xl border border-[#DCE4EE] bg-white p-4 md:hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-[6px] bg-[#FDF8E8] px-2 py-0.5 text-xs font-semibold text-[#7A5D13]">
                  Berita Acara Terbaru
                </span>
                <span className="font-mono text-xs tabular-nums text-[#606F86]">
                  {formatIndonesianDate(latestBerita.published_at)}
                </span>
              </div>
              <h2 className="text-base font-semibold leading-snug text-[#111827]">
                {latestBerita.title}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewDoc(latestBerita)}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#EEF2F7] px-4 py-2 text-[13px] font-semibold text-[#111827] transition-colors hover:bg-[#EAF4FB] hover:text-[#0B5AA2]"
              >
                <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
                <span>Tinjau &amp; Unduh File</span>
              </button>
            </section>
          )}
        </section>

        {/* ================================================================
         * SECTION 2: BERITA ACARA & PENGUMUMAN RESMI PRODI (Exact Stitch D1)
         * ================================================================ */}
        <section
          id="berita-acara"
          className={cn(
            "scroll-mt-20 flex flex-col gap-4 pb-8",
            mobileSection !== "berita" && "hidden md:flex"
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-lg md:text-[22px] font-bold tracking-[-0.2px] text-[#111827]">
                Berita Acara &amp; Pengumuman Resmi Prodi
              </h2>
              <p className="text-sm text-[#334155]">
                Arsip dokumen resmi Program Studi Teknik Industri ITERA dalam
                format file digital.
              </p>
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#DCE4EE] bg-white p-1"
              role="group"
              aria-label="Kategori Berita Acara"
            >
              <button
                type="button"
                aria-pressed={selectedCategory === "all"}
                onClick={() => setSelectedCategory("all")}
                className={cn(
                  "min-h-8 cursor-pointer rounded-[6px] px-3 text-xs font-semibold transition-colors",
                  selectedCategory === "all"
                    ? "bg-[#0B5AA2] text-white"
                    : "text-[#334155] hover:bg-[#EEF2F7]"
                )}
              >
                Semua
              </button>
              {BERITA_ACARA_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  aria-pressed={selectedCategory === cat.value}
                  onClick={() => setSelectedCategory(cat.value)}
                  className={cn(
                    "min-h-8 cursor-pointer rounded-[6px] px-3 text-xs font-semibold transition-colors",
                    selectedCategory === cat.value
                      ? "bg-[#0B5AA2] text-white"
                      : "text-[#334155] hover:bg-[#EEF2F7]"
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {filteredBerita.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-[#DCE4EE] bg-white px-6 py-10 text-center">
              <FileText
                className="h-5 w-5 text-[#606F86]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-sm text-[#606F86]">
                Belum ada file resmi untuk kategori ini.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedCategory("all")}
              >
                Tampilkan Semua File
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3">
              {filteredBerita.map((doc) => (
                <article
                  key={doc.id}
                  className="flex h-full flex-col justify-between gap-5 rounded-xl border border-[#DCE4EE] bg-white p-5 transition-colors duration-state-change hover:border-[#3288C8]/50"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "rounded-[6px] px-2 py-0.5 text-xs font-semibold",
                          getCategoryPillClass(doc.category)
                        )}
                      >
                        {normalizeCategoryLabel(doc.category)}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-[#606F86]">
                        {formatIndonesianDate(doc.published_at)}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold leading-snug text-[#111827]">
                      {doc.title}
                    </h3>

                    {doc.summary && (
                      <p className="line-clamp-2 text-sm leading-relaxed text-[#334155]">
                        {doc.summary}
                      </p>
                    )}
                  </div>

                  <footer className="flex items-center gap-2 border-t border-[#DCE4EE] pt-3">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#EEF2F7] px-3 text-[13px] font-semibold text-[#111827] transition-colors duration-state-change hover:bg-[#EAF4FB] hover:text-[#0B5AA2]"
                    >
                      <Eye
                        className="h-[17px] w-[17px]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Tinjau File</span>
                    </button>

                    <a
                      href={sanitizeDocumentUrl(doc.pdf_url)}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Unduh File ${doc.title}`}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#334155] transition-colors duration-state-change hover:bg-[#EEF2F7] hover:text-[#0B5AA2]"
                    >
                      <Download
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </a>
                  </footer>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Stitch D1 Clean Footer */}
      <footer className="border-t border-[#DCE4EE] bg-white py-5">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 md:px-8 text-[13px] text-[#606F86]">
          <span>
            © 2026 Program Studi Teknik Industri — Institut Teknologi Sumatera
            (ITERA)
          </span>
          <span className="font-mono text-xs text-[#606F86]">IEE ITERA</span>
        </div>
      </footer>

      {/* File Preview Modal */}
      <Dialog
        open={Boolean(previewDoc)}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null);
        }}
      >
        <DialogContent className="h-[92dvh] w-[calc(100vw-1rem)] max-w-5xl p-0 sm:h-[88vh] sm:w-[92vw]">
          {previewDoc && (
            <>
              <DialogHeader className="shrink-0 bg-white">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant={getCategoryBadgeVariant(previewDoc.category)}>
                    {normalizeCategoryLabel(previewDoc.category)}
                  </Badge>
                  <span className="font-mono text-[11px] tabular-nums text-[#606F86]">
                    {formatIndonesianDate(previewDoc.published_at)}
                  </span>
                </div>
                <DialogTitle className="line-clamp-2">
                  {previewDoc.title}
                </DialogTitle>
                {previewDoc.summary && (
                  <DialogDescription className="line-clamp-2">
                    {previewDoc.summary}
                  </DialogDescription>
                )}
              </DialogHeader>

              <div className="flex-1 min-h-0 bg-[#F4F7FA] p-3">
                <ResponsivePdfViewer
                  fileUrl={previewDoc.pdf_url}
                  title={previewDoc.title}
                  downloadFileName={`${previewDoc.title
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/(^-|-$)/g, "")}.pdf`}
                  className="h-full"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
