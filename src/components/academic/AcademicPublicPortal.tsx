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
  LogIn,
  RotateCcw,
  Search,
} from "lucide-react";
import { IeeIteraLogo } from "@/components/brand/IeeIteraLogo";
import { ResponsivePdfViewer } from "@/components/pdf/ResponsivePdfViewer";
import { DayNightThemeSwitch } from "@/components/theme/DayNightThemeSwitch";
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
    return "bg-[#EAF4FB] text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]";
  }
  return "bg-[#FDF8E8] text-[#7A5D13] dark:bg-[#2A2210] dark:text-[#FBBF24]";
}

function getCategoryBadgeVariant(category: string): "default" | "gold" {
  return category.trim().toLowerCase() === "pengumuman" ? "default" : "gold";
}

export function AcademicPublicPortal({
  schedules,
  beritaAcara,
}: AcademicPublicPortalProps) {
  const [activeSection, setActiveSection] = React.useState<"jadwal" | "berita">(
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

  // Sync exclusive section tab when navigating via URL hash (e.g. Mobile Bottom Nav /#berita-acara)
  React.useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === "#berita-acara") {
        setActiveSection("berita");
      } else if (hash === "#jadwal-kuliah") {
        setActiveSection("jadwal");
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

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

  const beritaCountsByCategory = React.useMemo(() => {
    const counts: Record<string, number> = { all: beritaAcara.length };
    for (const item of beritaAcara) {
      const key = item.category.trim().toLowerCase();
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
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

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F4F7FA] text-[#111827] flex flex-col dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* ====================================================================
       * STITCH D1 / M1: CRISP INSTITUTIONAL TOP NAVBAR
       * ==================================================================== */}
      <header className="sticky top-0 z-30 border-b border-[#DCE4EE] bg-white/95 backdrop-blur-sm shadow-sm dark:border-[#1E293B] dark:bg-[#111827]/95">
        <div className="mx-auto flex h-16 md:h-[68px] max-w-[1280px] items-center justify-between gap-3 sm:gap-4 px-4 md:px-8">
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
              className="h-10 w-10 rounded-[8px] object-contain shrink-0 dark:bg-white/95 dark:p-1"
            />
            <span
              className="h-7 w-px bg-[#DCE4EE] shrink-0 dark:bg-[#1E293B]"
              aria-hidden="true"
            />
            <div className="flex flex-col">
              <span className="text-[16px] font-bold tracking-tight leading-none text-[#111827] whitespace-nowrap dark:text-[#F1F5F9]">
                Industrial Engineering E-Learning
              </span>
              <span className="mt-1 text-[12px] font-medium text-[#606F86] whitespace-nowrap dark:text-[#94A3B8]">
                Teknik Industri Institut Teknologi Sumatera
              </span>
            </div>
          </Link>

          {/* Mobile Stitch M1 Compact Brand */}
          <div className="flex md:hidden min-w-0 flex-1 items-center">
            <IeeIteraLogo
              variant="on-light"
              size="sm"
              subtitleText="Teknik Industri • ITERA"
              href="/"
              className="min-w-0"
            />
          </div>

          {/* Theme Capsule Switch + Unified Institutional Login Button */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <DayNightThemeSwitch size="sm" className="md:hidden" />
            <DayNightThemeSwitch size="md" className="hidden md:inline-flex" />
            <Link
              href="/login"
              aria-label="Masuk ke IEE ITERA"
              className="group inline-flex min-h-[42px] items-center justify-center gap-2 md:gap-2.5 rounded-lg bg-[#0B5AA2] px-3.5 sm:px-4 md:px-5 text-[13px] md:text-[13.5px] font-semibold tracking-[0.01em] text-white shadow-[0_1px_2px_rgba(11,90,162,0.2)] transition-all duration-150 hover:bg-[#084782] hover:shadow-[0_4px_12px_rgba(11,90,162,0.24)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8] focus-visible:ring-offset-2 whitespace-nowrap dark:bg-[#1D6FBF] dark:hover:bg-[#2581D8] dark:focus-visible:ring-offset-[#111827]"
            >
              <LogIn
                className="h-[16px] w-[16px] md:h-[17px] md:w-[17px] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>Masuk</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ====================================================================
       * STITCH D1 (Desktop): ARCHITECTURAL COBALT BLUEPRINT HERO BAND (#0B5AA2)
       * ==================================================================== */}
      <section
        id="top"
        className="relative hidden md:block overflow-hidden border-b border-[#084782] bg-[#0B5AA2] text-white dark:border-[#1E3A5F] dark:bg-[#0A2547]"
      >
        {/* Right-Side ITERA Campus Panorama — Shifted Right (-right-[8%]) & 73% Y so Gerbang Utama ITERA is Clearly Framed */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -right-[7%] lg:-right-[8%] w-[58%] lg:w-[60%] overflow-hidden [-webkit-mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.06)_6%,rgba(0,0,0,0.22)_14%,rgba(0,0,0,0.48)_23%,rgba(0,0,0,0.74)_33%,rgba(0,0,0,0.90)_44%,rgba(0,0,0,0.98)_55%,#000_66%)] [mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.06)_6%,rgba(0,0,0,0.22)_14%,rgba(0,0,0,0.48)_23%,rgba(0,0,0,0.74)_33%,rgba(0,0,0,0.90)_44%,rgba(0,0,0,0.98)_55%,#000_66%)]"
        >
          <Image
            src="/hero-kampus-itera.jpg"
            alt=""
            fill
            preload
            sizes="(min-width: 1024px) 60vw, (min-width: 768px) 58vw, 1px"
            className="animate-iee-hero-photo object-cover object-[50%_73%] brightness-[1.01] contrast-[1.05] saturate-[1.04] dark:brightness-[0.76] dark:contrast-[1.08] dark:saturate-[0.88]"
          />
          {/* Horizontal Theme Harmonization Glaze (Cobalt in Light Mode, Twilight Slate-Navy in Dark Mode) */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,90,162,0.52)_0%,rgba(11,90,162,0.16)_28%,rgba(11,90,162,0.08)_62%,rgba(11,90,162,0.05)_100%)] dark:bg-[linear-gradient(90deg,rgba(10,37,71,0.68)_0%,rgba(13,50,94,0.30)_30%,rgba(10,37,71,0.18)_65%,rgba(9,30,58,0.14)_100%)]" />
          {/* Top & Bottom Architectural Vignette Feather */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,90,162,0.22)_0%,rgba(11,90,162,0.03)_26%,rgba(11,90,162,0)_72%,rgba(8,71,130,0.26)_100%)] dark:bg-[linear-gradient(180deg,rgba(10,37,71,0.38)_0%,rgba(10,37,71,0.06)_28%,rgba(9,30,58,0)_70%,rgba(9,30,58,0.42)_100%)]" />
        </div>

        {/* Solid Theme Blue Cushion Behind Left Typography (Leaves right 54% open so Gerbang Utama ITERA stands out clearly) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-[52%] lg:w-[46%] bg-[linear-gradient(90deg,#0B5AA2_0%,#0B5AA2_60%,rgba(11,90,162,0.72)_80%,rgba(11,90,162,0)_100%)] dark:bg-[linear-gradient(90deg,#0A2547_0%,#0A2547_60%,rgba(10,37,71,0.76)_80%,rgba(10,37,71,0)_100%)]"
        />

        {/* Subtle 32px Architectural Blueprint Grid — Fades Out Before Campus Photo */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.06] [-webkit-mask-image:linear-gradient(to_right,#000_0%,#000_30%,rgba(0,0,0,0.42)_44%,transparent_58%)] [mask-image:linear-gradient(to_right,#000_0%,#000_30%,rgba(0,0,0,0.42)_44%,transparent_58%)]"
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

        <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col gap-5 px-8 py-10">
          <div className="flex max-w-3xl flex-col gap-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/15 px-3 py-1 font-mono text-xs font-semibold text-white">
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="animate-iee-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#FDE68A]" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#FDE68A]" />
                </span>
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

            <div
              className="flex flex-wrap items-center gap-3 pt-1.5"
              role="tablist"
              aria-label="Pilih seksi portal publik"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "jadwal"}
                onClick={() => setActiveSection("jadwal")}
                className={cn(
                  "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-5 py-2 text-sm font-semibold transition-all duration-200 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B5AA2] whitespace-nowrap",
                  activeSection === "jadwal"
                    ? "border-white bg-white text-[#0B5AA2] shadow-[0_4px_14px_rgba(8,71,130,0.28)] hover:bg-[#F1F7FD]"
                    : "border-white/40 bg-white/10 text-white hover:border-white/65 hover:bg-white/18"
                )}
              >
                <CalendarDays
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Lihat Jadwal Kuliah</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "berita"}
                onClick={() => setActiveSection("berita")}
                className={cn(
                  "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-5 py-2 text-sm font-semibold transition-all duration-200 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B5AA2] whitespace-nowrap",
                  activeSection === "berita"
                    ? "border-white bg-white text-[#0B5AA2] shadow-[0_4px_14px_rgba(8,71,130,0.28)] hover:bg-[#F1F7FD]"
                    : "border-white/40 bg-white/10 text-white hover:border-white/65 hover:bg-white/18"
                )}
              >
                <FileText
                  className="h-[18px] w-[18px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Arsip Berita Acara</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-4 px-4 py-4 md:gap-12 md:px-8 md:py-8">
        {/* ================================================================
         * STITCH M1 (Mobile < 768px): COMPACT COBALT STRIP + 2-WAY TOGGLE
         * ================================================================ */}
        <div className="relative overflow-hidden rounded-xl bg-[#0B5AA2] px-4 py-3 text-white flex items-center justify-between gap-3 md:hidden dark:bg-[#0A2547] dark:ring-1 dark:ring-[#1E3A5F]">
          {/* Subtle Right-Side ITERA Campus Accent on Mobile Strip (Shifted right so Gerbang Utama is framed) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -right-[8%] w-[62%] overflow-hidden [-webkit-mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.12)_15%,rgba(0,0,0,0.46)_36%,rgba(0,0,0,0.80)_60%,#000_85%)] [mask-image:linear-gradient(to_right,transparent_0%,rgba(0,0,0,0.12)_15%,rgba(0,0,0,0.46)_36%,rgba(0,0,0,0.80)_60%,#000_85%)]"
          >
            <Image
              src="/hero-kampus-itera.jpg"
              alt=""
              fill
              sizes="(max-width: 767px) 62vw, 1px"
              className="animate-iee-hero-photo object-cover object-[50%_73%] brightness-[1.0] contrast-[1.04] dark:brightness-[0.74] dark:contrast-[1.06] dark:saturate-[0.88]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,90,162,0.62)_0%,rgba(11,90,162,0.28)_42%,rgba(11,90,162,0.18)_100%)] dark:bg-[linear-gradient(90deg,rgba(10,37,71,0.74)_0%,rgba(13,50,94,0.42)_42%,rgba(9,30,58,0.28)_100%)]" />
          </div>

          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.06] [-webkit-mask-image:linear-gradient(to_right,#000_0%,#000_34%,transparent_64%)] [mask-image:linear-gradient(to_right,#000_0%,#000_34%,transparent_64%)]"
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
          <span className="relative z-10 shrink-0 rounded-[6px] border border-white/25 bg-[#084782]/90 backdrop-blur-[2px] px-2.5 py-1 font-mono text-xs font-semibold text-white shadow-xs dark:bg-[#071D38]/90">
            {uniqueCourseCount} MK
          </span>
        </div>

        <div
          className="grid grid-cols-2 rounded-lg border border-[#DCE4EE] bg-white p-1 md:hidden dark:border-[#1E293B] dark:bg-[#111827]"
          role="tablist"
          aria-label="Pilih seksi portal publik"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "jadwal"}
            onClick={() => setActiveSection("jadwal")}
            className={cn(
              "min-h-[44px] cursor-pointer rounded-[6px] text-[13px] transition-colors",
              activeSection === "jadwal"
                ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]"
                : "font-medium text-[#334155] dark:text-[#94A3B8]"
            )}
          >
            Jadwal Kuliah
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "berita"}
            onClick={() => setActiveSection("berita")}
            className={cn(
              "min-h-[44px] cursor-pointer rounded-[6px] text-[13px] transition-colors",
              activeSection === "berita"
                ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]"
                : "font-medium text-[#334155] dark:text-[#94A3B8]"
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
          role="tabpanel"
          className={cn(
            "scroll-mt-20 flex flex-col gap-4 pb-8",
            activeSection === "jadwal" ? "animate-iee-fade-up" : "hidden"
          )}
        >
          {/* Desktop Section Title Row */}
          <div className="hidden md:flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="text-[22px] font-bold tracking-[-0.2px] text-[#111827] dark:text-[#F1F5F9]">
              Jadwal Mata Kuliah Aktif
            </h2>
            <span className="text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
              Semester Ganjil 2026/2027
            </span>
          </div>

          {/* Mobile Search & Horizontal Filter Chips (Exact Stitch M1) */}
          <div className="flex flex-col gap-3 md:hidden">
            <div className="relative flex items-center">
              <Search
                aria-hidden="true"
                strokeWidth={1.75}
                className="pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-[#606F86] dark:text-[#94A3B8]"
              />
              <input
                type="search"
                aria-label="Cari MK, kode, atau dosen"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari MK, kode, atau dosen..."
                className="min-h-[44px] w-full rounded-lg border border-[#DCE4EE] bg-white pl-10 pr-4 py-2 text-[15px] text-[#111827] placeholder:text-[#606F86] focus:border-[#3288C8] focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#111827] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#38BDF8]"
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
                className="min-h-[44px] shrink-0 cursor-pointer rounded-lg border border-[#DCE4EE] bg-white px-3 text-[13px] font-medium text-[#111827] focus:border-[#3288C8] focus:outline-none dark:border-[#334155] dark:bg-[#111827] dark:text-[#F1F5F9] dark:[color-scheme:dark]"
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
                className="min-h-[44px] shrink-0 cursor-pointer rounded-lg border border-[#DCE4EE] bg-white px-3 text-[13px] font-medium text-[#111827] focus:border-[#3288C8] focus:outline-none dark:border-[#334155] dark:bg-[#111827] dark:text-[#F1F5F9] dark:[color-scheme:dark]"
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
                    ? "border-[#0B5AA2] bg-[#0B5AA2] font-semibold text-white dark:border-[#1D6FBF] dark:bg-[#1D6FBF]"
                    : "border-[#DCE4EE] bg-white text-[#334155] dark:border-[#334155] dark:bg-[#111827] dark:text-[#CBD5E1]"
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
                      ? "border-[#0B5AA2] bg-[#0B5AA2] font-semibold text-white dark:border-[#1D6FBF] dark:bg-[#1D6FBF]"
                      : "border-[#DCE4EE] bg-white text-[#334155] dark:border-[#334155] dark:bg-[#111827] dark:text-[#CBD5E1]"
                  )}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>

          {/* Unified Surface: Desktop Filter + 8-Col Table & Mobile List */}
          <div className="overflow-hidden rounded-xl border border-[#DCE4EE] bg-white dark:border-[#1E293B] dark:bg-[#111827]">
            {/* Desktop Stitch D1 2-Row Filter Toolbar */}
            <div className="hidden md:flex flex-col gap-3 border-b border-[#DCE4EE] bg-white p-4 dark:border-[#1E293B] dark:bg-[#111827]">
              <div className="grid grid-cols-12 items-center gap-3">
                <div className="relative col-span-7 lg:col-span-5 flex items-center">
                  <Search
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="pointer-events-none absolute left-3 h-[18px] w-[18px] text-[#606F86] dark:text-[#94A3B8]"
                  />
                  <input
                    id="schedule-search"
                    type="search"
                    aria-label="Cari kode MK, mata kuliah, ruangan, atau dosen"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari kode MK, mata kuliah, atau dosen..."
                    className="min-h-[40px] w-full rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] pl-9 pr-3 py-1.5 text-sm text-[#111827] placeholder:text-[#606F86] transition-colors focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:focus:border-[#38BDF8] dark:focus:bg-[#162032]"
                  />
                </div>

                <div className="col-span-5 lg:col-span-3">
                  <select
                    id="semester-select"
                    aria-label="Pilih Semester"
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="min-h-[40px] w-full cursor-pointer rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] px-3 py-1.5 text-sm text-[#111827] transition-colors focus:border-[#3288C8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:focus:border-[#38BDF8] dark:focus:bg-[#162032] dark:[color-scheme:dark]"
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
                  className="col-span-12 lg:col-span-4 flex flex-wrap items-center justify-start lg:justify-end gap-1.5"
                  role="group"
                  aria-label="Filter Kelas Paralel"
                >
                  <span className="mr-1 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                    Kelas
                  </span>
                  <button
                    type="button"
                    aria-pressed={selectedClass === "all"}
                    onClick={() => setSelectedClass("all")}
                    className={cn(
                      "min-h-8 cursor-pointer rounded-[6px] border px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.97]",
                      selectedClass === "all"
                        ? "border-[#3288C8] bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/55 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                        : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#EEF2F7] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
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
                        "min-h-8 cursor-pointer rounded-[6px] border px-3 font-mono text-xs font-semibold transition-all duration-150 active:scale-[0.97]",
                        selectedClass === cls
                          ? "border-[#3288C8] bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/55 dark:bg-[#0F2942] dark:text-[#38BDF8]"
                          : "border-[#DCE4EE] bg-white text-[#334155] hover:bg-[#EEF2F7] dark:border-[#334155] dark:bg-[#162032] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                      )}
                    >
                      {cls}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="flex flex-wrap items-center gap-1.5 border-t border-[#DCE4EE] pt-2.5 dark:border-[#1E293B]"
                role="group"
                aria-label="Filter Hari"
              >
                <span className="mr-1.5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                  Hari
                </span>
                <button
                  type="button"
                  aria-pressed={selectedDay === "all"}
                  onClick={() => setSelectedDay("all")}
                  className={cn(
                    "min-h-8 cursor-pointer rounded-[6px] px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.97]",
                    selectedDay === "all"
                      ? "bg-[#0B5AA2] text-white shadow-[0_1px_2px_rgba(11,90,162,0.2)] dark:bg-[#1D6FBF]"
                      : "text-[#334155] hover:bg-[#EEF2F7] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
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
                      "min-h-8 cursor-pointer rounded-[6px] px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.97]",
                      selectedDay === day
                        ? "bg-[#0B5AA2] text-white shadow-[0_1px_2px_rgba(11,90,162,0.2)] dark:bg-[#1D6FBF]"
                        : "text-[#334155] hover:bg-[#EEF2F7] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]"
                    )}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>

            {/* Empty State */}
            {filteredSchedules.length === 0 ? (
              <div className="animate-iee-fade-in flex flex-col items-center gap-3 px-6 py-12 text-center">
                <p className="text-sm font-semibold text-[#111827] dark:text-[#F1F5F9]">
                  Tidak ada jadwal kuliah yang cocok
                </p>
                <p className="text-xs text-[#606F86] dark:text-[#94A3B8]">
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
                  key={`mobile-${selectedSemester}-${selectedClass}-${selectedDay}-${showAllRows}`}
                  className="animate-iee-fade-in divide-y divide-[#DCE4EE] md:hidden dark:divide-[#1E293B]"
                  aria-label="Daftar Jadwal Kuliah"
                >
                  {displayedSchedules.map((item) => (
                    <article
                      key={item.id}
                      className="flex flex-col gap-1.5 p-4 transition-colors duration-150 active:bg-[#EAF4FB]/40 dark:active:bg-[#0F2942]/50"
                    >
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                          {item.course_code} • Kelas {item.class_parallel}
                        </span>
                        <span className="tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                          Sem {item.semester} • {item.sks} SKS
                        </span>
                      </div>
                      <h3 className="text-[15px] font-semibold leading-snug text-[#111827] dark:text-[#F1F5F9]">
                        {item.course_name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 font-mono text-xs tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                        <span>
                          {item.day_of_week},{" "}
                          {formatScheduleRange(item.start_time, item.end_time)}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span>{item.room}</span>
                      </div>
                      <p className="text-[13px] text-[#606F86] dark:text-[#94A3B8]">
                        {item.lecturer_name}
                      </p>
                    </article>
                  ))}
                </div>

                {/* Desktop Stitch D1 Clean Precision 8-Column Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#DCE4EE] bg-[#F4F7FA] dark:border-[#1E293B] dark:bg-[#0F172A]">
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Kode MK
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Mata Kuliah
                        </th>
                        <th className="py-3 px-4 text-center text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          SKS
                        </th>
                        <th className="py-3 px-4 text-center text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Sem
                        </th>
                        <th className="py-3 px-4 text-center text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Kelas
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Hari &amp; Jam
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Ruangan
                        </th>
                        <th className="py-3 px-5 text-xs font-semibold text-[#606F86] dark:text-[#94A3B8]">
                          Dosen Pengampu
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      key={`table-${selectedSemester}-${selectedClass}-${selectedDay}-${showAllRows}`}
                      className="animate-iee-fade-in divide-y divide-[#DCE4EE] text-[14px] dark:divide-[#1E293B]"
                    >
                      {displayedSchedules.map((item) => (
                        <tr
                          key={item.id}
                          className="transition-colors duration-150 hover:bg-[#EAF4FB]/45 dark:hover:bg-[#162032]/85"
                        >
                          <td className="whitespace-nowrap py-3.5 px-5 font-mono text-xs font-semibold tabular-nums text-[#0B5AA2] dark:text-[#38BDF8]">
                            {item.course_code}
                          </td>
                          <td className="py-3.5 px-5 font-medium text-[#111827] dark:text-[#F1F5F9]">
                            {item.course_name}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-sm tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                            {item.sks}
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono text-sm tabular-nums text-[#334155] dark:text-[#CBD5E1]">
                            {item.semester}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="inline-flex rounded-[6px] bg-[#EAF4FB] px-2 py-0.5 font-mono text-xs font-semibold text-[#0B5AA2] dark:bg-[#0F2942] dark:text-[#38BDF8]">
                              {item.class_parallel}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-5 font-mono text-xs tabular-nums text-[#111827] dark:text-[#F1F5F9]">
                            {item.day_of_week},{" "}
                            {formatScheduleRange(item.start_time, item.end_time)}
                          </td>
                          <td className="whitespace-nowrap py-3.5 px-5 font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
                            {item.room}
                          </td>
                          <td className="py-3.5 px-5 text-[#334155] dark:text-[#CBD5E1]">
                            {item.lecturer_name}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Expand / Collapse Footer Bar */}
                {canToggleExpand && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE4EE] bg-[#F4F7FA] px-4 py-3 md:px-5 dark:border-[#1E293B] dark:bg-[#0F172A]">
                    <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                      Menampilkan {displayedSchedules.length} dari{" "}
                      {filteredSchedules.length} jadwal perkuliahan
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllRows((prev) => !prev)}
                      className="group inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0B5AA2] transition-all duration-150 hover:text-[#084782] active:scale-[0.98] dark:text-[#38BDF8] dark:hover:text-[#7DD3FC]"
                    >
                      {showAllRows ? (
                        <>
                          <span>Ringkas Daftar</span>
                          <ChevronUp
                            className="h-4 w-4 transition-transform duration-150 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </>
                      ) : (
                        <>
                          <span>
                            Tampilkan Semua {filteredSchedules.length} Jadwal
                          </span>
                          <ChevronDown
                            className="h-4 w-4 transition-transform duration-150 group-hover:translate-y-0.5"
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* ================================================================
         * SECTION 2: BERITA ACARA & PENGUMUMAN RESMI PRODI (Exact Stitch D1)
         * ================================================================ */}
        <section
          id="berita-acara"
          role="tabpanel"
          className={cn(
            "scroll-mt-20 flex flex-col gap-4 pb-8",
            activeSection === "berita" ? "animate-iee-fade-up" : "hidden"
          )}
        >
          {/* Section Title Row */}
          <div className="flex flex-col gap-0.5">
            <h2 className="text-lg md:text-[22px] font-bold tracking-[-0.2px] text-[#111827] dark:text-[#F1F5F9]">
              Berita Acara &amp; Pengumuman Resmi Prodi
            </h2>
            <p className="text-sm text-[#606F86] dark:text-[#94A3B8]">
              Arsip dokumen resmi Program Studi Teknik Industri ITERA dalam
              format file digital.
            </p>
          </div>

          {/* Dedicated Full-Width Institutional Category Filter Bar */}
          <div className="rounded-xl border border-[#DCE4EE] bg-white px-3 py-2.5 md:px-4 md:py-3 dark:border-[#1E293B] dark:bg-[#111827]">
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 [scrollbar-width:none] md:flex-wrap"
              role="group"
              aria-label="Kategori Berita Acara"
            >
              <button
                type="button"
                aria-pressed={selectedCategory === "all"}
                onClick={() => setSelectedCategory("all")}
                className={cn(
                  "inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.98] whitespace-nowrap",
                  selectedCategory === "all"
                    ? "border-[#0B5AA2] bg-[#0B5AA2] text-white shadow-[0_1px_2px_rgba(11,90,162,0.2)] dark:border-[#1D6FBF] dark:bg-[#1D6FBF]"
                    : "border-transparent bg-transparent text-[#334155] hover:border-[#DCE4EE] hover:bg-[#F4F7FA] hover:text-[#111827] dark:text-[#CBD5E1] dark:hover:border-[#334155] dark:hover:bg-[#162032] dark:hover:text-[#F1F5F9]"
                )}
              >
                <span>Semua</span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums",
                    selectedCategory === "all"
                      ? "bg-white/20 text-white"
                      : "bg-[#EEF2F7] text-[#606F86] dark:bg-[#1E293B] dark:text-[#94A3B8]"
                  )}
                >
                  {beritaCountsByCategory.all ?? 0}
                </span>
              </button>

              {BERITA_ACARA_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.value;
                const count = beritaCountsByCategory[cat.value] ?? 0;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedCategory(cat.value)}
                    className={cn(
                      "inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.98] whitespace-nowrap",
                      isActive
                        ? "border-[#0B5AA2] bg-[#0B5AA2] text-white shadow-[0_1px_2px_rgba(11,90,162,0.2)] dark:border-[#1D6FBF] dark:bg-[#1D6FBF]"
                        : "border-transparent bg-transparent text-[#334155] hover:border-[#DCE4EE] hover:bg-[#F4F7FA] hover:text-[#111827] dark:text-[#CBD5E1] dark:hover:border-[#334155] dark:hover:bg-[#162032] dark:hover:text-[#F1F5F9]"
                    )}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[11px] leading-none tabular-nums",
                        isActive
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
          </div>

          {filteredBerita.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-xl border border-[#DCE4EE] bg-white px-6 py-10 text-center dark:border-[#1E293B] dark:bg-[#111827]">
              <FileText
                className="h-5 w-5 text-[#606F86] dark:text-[#94A3B8]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-sm text-[#606F86] dark:text-[#94A3B8]">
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
            <div
              key={`berita-${selectedCategory}`}
              className="animate-iee-fade-up grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3"
            >
              {filteredBerita.map((doc) => (
                <article
                  key={doc.id}
                  className="hover-lift-subtle flex h-full flex-col justify-between gap-5 rounded-xl border border-[#DCE4EE] bg-white p-5 hover:border-[#3288C8]/55 dark:border-[#1E293B] dark:bg-[#111827] dark:hover:border-[#38BDF8]/50"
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
                      <span className="font-mono text-xs tabular-nums text-[#606F86] dark:text-[#94A3B8]">
                        {formatIndonesianDate(doc.published_at)}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold leading-snug text-[#111827] dark:text-[#F1F5F9]">
                      {doc.title}
                    </h3>

                    {doc.summary && (
                      <p className="line-clamp-2 text-sm leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                        {doc.summary}
                      </p>
                    )}
                  </div>

                  <footer className="flex items-center gap-2 border-t border-[#DCE4EE] pt-3 dark:border-[#1E293B]">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="group/preview inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#EEF2F7] px-3 text-[13px] font-semibold text-[#111827] transition-all duration-150 hover:bg-[#EAF4FB] hover:text-[#0B5AA2] active:scale-[0.98] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]"
                    >
                      <Eye
                        className="h-[17px] w-[17px] transition-transform duration-150 group-hover/preview:scale-110"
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
                      className="group/dl inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE4EE] text-[#334155] transition-all duration-150 hover:border-[#3288C8]/45 hover:bg-[#EEF2F7] hover:text-[#0B5AA2] active:scale-[0.96] dark:border-[#334155] dark:text-[#CBD5E1] dark:hover:border-[#38BDF8]/45 dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]"
                    >
                      <Download
                        className="h-[18px] w-[18px] transition-transform duration-150 group-hover/dl:translate-y-0.5"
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
      <footer className="border-t border-[#DCE4EE] bg-white py-5 dark:border-[#1E293B] dark:bg-[#111827]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 md:px-8 text-[13px] text-[#606F86] dark:text-[#94A3B8]">
          <span>
            © 2026 Program Studi Teknik Industri — Institut Teknologi Sumatera
            (ITERA)
          </span>
          <span className="font-mono text-xs text-[#606F86] dark:text-[#94A3B8]">
            IEE ITERA
          </span>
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
              <DialogHeader className="shrink-0 bg-white dark:bg-[#111827]">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant={getCategoryBadgeVariant(previewDoc.category)}>
                    {normalizeCategoryLabel(previewDoc.category)}
                  </Badge>
                  <span className="font-mono text-[11px] tabular-nums text-[#606F86] dark:text-[#94A3B8]">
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

              <div className="flex-1 min-h-0 bg-[#F4F7FA] p-3 dark:bg-[#0B1120]">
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
