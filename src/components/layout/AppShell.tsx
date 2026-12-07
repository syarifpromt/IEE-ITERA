"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  GraduationCap,
  LogOut,
  ShieldCheck,
  User,
} from "lucide-react";
import { IeeIteraLogo } from "@/components/brand/IeeIteraLogo";
import { Badge } from "@/components/ui/badge";
import { logoutAction } from "@/app/(auth)/actions";
import type { ProfileRow } from "@/types/database";
import { cn } from "@/lib/utils";

export interface SidebarClassItem {
  id: string;
  course_code: string;
  course_name: string;
  class_parallel: string;
  metaText: string;
  href: string;
  isActive?: boolean;
}

export interface AppShellProps {
  profile: Pick<ProfileRow, "full_name" | "nim_nip" | "role" | "is_prodi_admin">;
  mobileTitle?: string;
  mobileSubtitle?: string;
  mobileBackHref?: string;
  mobileRightBadge?: React.ReactNode;
  sidebarClasses?: SidebarClassItem[];
  sidebarClassesTitle?: string;
  createClassHref?: string;
  children: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => !p.endsWith("."));
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "TI";
}

export function AppShell({
  profile,
  mobileTitle,
  mobileSubtitle,
  mobileBackHref,
  mobileRightBadge,
  sidebarClasses,
  sidebarClassesTitle,
  createClassHref,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const isDosen = profile.role === "dosen";
  const initials = getInitials(profile.full_name);

  const isClassesActive = isDosen
    ? pathname === "/dosen" || pathname.startsWith("/dosen/kelas")
    : pathname === "/mahasiswa" || pathname.startsWith("/mahasiswa/kelas");
  const isProdiActive = pathname.startsWith("/dosen/prodi");
  const isProfileActive = pathname.endsWith("/profil");

  const desktopItemClass = (active: boolean) =>
    cn(
      "group flex min-h-[40px] items-center gap-3 rounded-[8px] px-3 py-2 text-[13px] transition-all duration-150 active:scale-[0.985] [&_svg]:transition-transform [&_svg]:duration-150 hover:[&_svg]:translate-x-0.5",
      active
        ? "bg-[#EAF4FB] font-semibold text-[#0B5AA2]"
        : "font-medium text-[#334155] hover:bg-[#EEF2F7] hover:text-[#111827]"
    );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#F4F7FA] text-[#111827] flex flex-col lg:flex-row">
      {/* ====================================================================
       * STITCH D3/D4/D6: FIXED 256px WHITE LEFT SIDEBAR (lg+)
       * ==================================================================== */}
      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:w-64 lg:flex-col lg:justify-between border-r border-[#DCE4EE] bg-white p-4">
        <div className="flex flex-col gap-6">
          {/* Sidebar Brand Header */}
          <div className="px-2 py-1.5">
            <IeeIteraLogo
              variant="on-light"
              size="sm"
              subtitleText="Teknik Industri • ITERA"
              href={isDosen ? "/dosen" : "/mahasiswa"}
            />
          </div>

          {/* Primary Navigation */}
          <nav
            aria-label="Menu Ruang Kelas"
            className="flex flex-col gap-1"
          >
            <Link
              href={isDosen ? "/dosen" : "/mahasiswa"}
              className={cn(
                desktopItemClass(isClassesActive),
                sidebarClasses && sidebarClasses.length > 0 && "justify-between gap-2"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <GraduationCap
                  className="h-[19px] w-[19px] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Kelas Saya</span>
              </span>
              {sidebarClasses && sidebarClasses.length > 0 && (
                <span className="shrink-0 rounded-[6px] bg-white px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#0B5AA2]">
                  {sidebarClasses.length}
                </span>
              )}
            </Link>

            <Link href="/" className={desktopItemClass(false)}>
              <CalendarDays
                className="h-[19px] w-[19px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Portal Jadwal Publik</span>
            </Link>

            {isDosen && profile.is_prodi_admin && (
              <Link
                href="/dosen/prodi"
                className={cn(
                  desktopItemClass(isProdiActive),
                  "justify-between gap-2"
                )}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <ShieldCheck
                    className="h-[19px] w-[19px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">Kelola Info Prodi</span>
                </span>
                <span className="shrink-0 rounded-[6px] bg-[#FDF8E8] px-1.5 py-0.5 text-[11px] font-semibold text-[#7A5D13]">
                  Prodi
                </span>
              </Link>
            )}

            <Link
              href={isDosen ? "/dosen/profil" : "/mahasiswa/profil"}
              className={desktopItemClass(isProfileActive)}
            >
              <User
                className="h-[19px] w-[19px] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Profil Akun</span>
            </Link>
          </nav>

          {/* Stitch D3: Multi-Class Switcher List */}
          {sidebarClasses && sidebarClasses.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-[#DCE4EE] pt-4">
              <div className="flex items-center justify-between px-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#606F86]">
                  {sidebarClassesTitle ??
                    (isDosen ? "Kelas Diampu" : "Kelas Diikuti")}
                </span>
                {createClassHref && (
                  <Link
                    href={createClassHref}
                    className="text-xs font-semibold text-[#0B5AA2] hover:text-[#084782]"
                  >
                    + Baru
                  </Link>
                )}
              </div>

              <div
                className="flex flex-col gap-1 max-h-[260px] overflow-y-auto pr-0.5"
                role="list"
                aria-label="Daftar kelas"
              >
                {sidebarClasses.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    role="listitem"
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-all duration-150 active:scale-[0.985]",
                      item.isActive
                        ? "border-[#3288C8]/30 bg-[#EAF4FB]/75"
                        : "border-transparent hover:border-[#DCE4EE] hover:bg-[#EEF2F7]"
                    )}
                  >
                    <div className="flex min-w-0 flex-col">
                      <span
                        className={cn(
                          "truncate text-xs",
                          item.isActive
                            ? "font-semibold text-[#0B5AA2]"
                            : "font-medium text-[#111827]"
                        )}
                      >
                        {item.course_name}
                      </span>
                      <span
                        className={cn(
                          "truncate font-mono text-[11px] tabular-nums",
                          item.isActive ? "text-[#0B5AA2]" : "text-[#606F86]"
                        )}
                      >
                        {item.metaText}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-[6px] px-1.5 py-0.5 font-mono text-[11px] font-bold",
                        item.isActive
                          ? "bg-white text-[#0B5AA2]"
                          : "bg-[#EEF2F7] text-[#334155]"
                      )}
                    >
                      {item.class_parallel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Stitch D3 Clean Bottom User Profile */}
        <div className="flex items-center justify-between gap-2 border-t border-[#DCE4EE] px-1 pt-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white",
                isDosen ? "bg-[#0B5AA2]" : "bg-[#3288C8]"
              )}
            >
              {initials}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-[#111827]">
                {profile.full_name}
              </span>
              <span className="truncate font-mono text-[11px] tabular-nums text-[#606F86]">
                {isDosen
                  ? profile.is_prodi_admin
                    ? "Dosen • Prodi Admin"
                    : "Dosen Pengampu"
                  : profile.nim_nip}
              </span>
            </div>
          </div>

          <form action={logoutAction} className="shrink-0">
            <button
              type="submit"
              title="Keluar Akun"
              aria-label="Keluar Akun"
              className="group inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] text-[#606F86] transition-all duration-150 hover:bg-[#FEF2F2] hover:text-[#C81E1E] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20"
            >
              <LogOut
                className="h-[18px] w-[18px] transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>
          </form>
        </div>
      </aside>

      {/* ====================================================================
       * MOBILE STICKY COMPACT TOP HEADER (< 1024px)
       * ==================================================================== */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur-xs lg:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          {mobileBackHref ? (
            <Link
              href={mobileBackHref}
              aria-label="Kembali"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft
                className="h-4 w-4"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </Link>
          ) : null}

          {mobileTitle ? (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold tracking-tight text-slate-900">
                {mobileTitle}
              </span>
              {mobileSubtitle && (
                <span className="truncate font-mono text-[11px] text-slate-500">
                  {mobileSubtitle}
                </span>
              )}
            </div>
          ) : (
            <IeeIteraLogo
              variant="on-light"
              size="sm"
              subtitleText={isDosen ? "Ruang Dosen TI" : "Ruang Mahasiswa TI"}
              href={isDosen ? "/dosen" : "/mahasiswa"}
            />
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {mobileRightBadge ?? (
            <Badge
              variant={
                isDosen
                  ? profile.is_prodi_admin
                    ? "gold"
                    : "default"
                  : "success"
              }
            >
              {isDosen
                ? profile.is_prodi_admin
                  ? "Prodi Admin"
                  : "Dosen"
                : "Mahasiswa"}
            </Badge>
          )}
        </div>
      </header>

      {/* ====================================================================
       * MAIN WORKSPACE CONTENT (Offset by 256px on lg+, thumb-padded mobile)
       * ==================================================================== */}
      <main className="flex-1 min-w-0 pb-20 lg:pb-8 lg:pl-64">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      {/* ====================================================================
       * MOBILE 4-ITEM PRECISION BOTTOM NAVIGATION BAR (< 1024px)
       * ==================================================================== */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 left-0 right-0 z-30 grid min-h-14 grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <Link
          href={isDosen ? "/dosen" : "/mahasiswa"}
          className={cn(
            "relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
            isClassesActive
              ? "text-[#0B5AA2] before:absolute before:top-0 before:inset-x-4 before:h-[2px] before:bg-[#0B5AA2]"
              : "text-slate-500"
          )}
        >
          <GraduationCap
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Kelas</span>
        </Link>

        <Link
          href="/"
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 transition-colors"
        >
          <CalendarDays
            className="h-4 w-4"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Jadwal</span>
        </Link>

        {isDosen && profile.is_prodi_admin ? (
          <Link
            href="/dosen/prodi"
            className={cn(
              "relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
              isProdiActive
                ? "text-[#0B5AA2] before:absolute before:top-0 before:inset-x-4 before:h-[2px] before:bg-[#0B5AA2]"
                : "text-slate-500"
            )}
          >
            <ShieldCheck
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Prodi</span>
          </Link>
        ) : (
          <Link
            href="/#berita-acara"
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500 transition-colors"
          >
            <FileText
              className="h-4 w-4"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Berita &amp; File</span>
          </Link>
        )}

        <Link
          href={isDosen ? "/dosen/profil" : "/mahasiswa/profil"}
          className={cn(
            "relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
            isProfileActive
              ? "text-[#0B5AA2] before:absolute before:top-0 before:inset-x-4 before:h-[2px] before:bg-[#0B5AA2]"
              : "text-slate-500"
          )}
        >
          <User className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Profil</span>
        </Link>
      </nav>
    </div>
  );
}
