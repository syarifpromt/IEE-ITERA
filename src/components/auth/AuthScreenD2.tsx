"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  QrCode,
} from "lucide-react";
import { IeeIteraLogo } from "@/components/brand/IeeIteraLogo";
import { DayNightThemeSwitch } from "@/components/theme/DayNightThemeSwitch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  classifyIteraEmailDomain,
  detectIteraRoleFromEmail,
} from "@/lib/auth/role-detection";
import {
  DUMMY_ACCOUNTS,
  PROTOTYPE_DEFAULT_PASSWORD,
} from "@/lib/auth/dummy-accounts";
import {
  loginAction,
  registerAction,
  type AuthActionState,
} from "@/app/(auth)/actions";
import type { DevPrototypeRole } from "@/types/database";
import { cn } from "@/lib/utils";

export interface AuthScreenD2Props {
  initialMode: "login" | "register";
  allowDevEmails: boolean;
  supabaseConfigured: boolean;
  initialProdiAdminEmails: string[];
  nextPath?: string;
  reason?: string;
}

const INITIAL_ACTION_STATE: AuthActionState = {
  status: "idle",
};

const DEV_ROLE_OPTIONS: {
  value: DevPrototypeRole;
  title: string;
  subtitle: string;
  tag?: string;
}[] = [
  {
    value: "mahasiswa",
    title: "Mahasiswa",
    subtitle: "Gabung kelas, unggah file & lihat rapor nilai",
  },
  {
    value: "dosen",
    title: "Dosen",
    subtitle: "Buat kelas, rubrik tugas & validasi skor",
  },
  {
    value: "dosen_prodi_admin",
    title: "Dosen Pengelola Prodi",
    subtitle: "Akses Dosen + CRUD Jadwal & Berita Acara",
    tag: "Prodi Admin",
  },
];

export function AuthScreenD2({
  initialMode,
  allowDevEmails,
  supabaseConfigured,
  initialProdiAdminEmails,
  nextPath,
  reason,
}: AuthScreenD2Props) {
  const [activeTab, setActiveTab] = React.useState<"login" | "register">(
    initialMode
  );
  const [registerEmail, setRegisterEmail] = React.useState("");
  const [loginEmail, setLoginEmail] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [justFilledEmail, setJustFilledEmail] = React.useState<string | null>(
    null
  );
  const [fillFlashKey, setFillFlashKey] = React.useState(0);
  const fillTimerRef = React.useRef<number | null>(null);
  const [showRegisterPassword, setShowRegisterPassword] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (fillTimerRef.current) window.clearTimeout(fillTimerRef.current);
    };
  }, []);
  const [showLoginPassword, setShowLoginPassword] = React.useState(false);
  const [devRole, setDevRole] = React.useState<DevPrototypeRole>("mahasiswa");
  const [manualDevOverride, setManualDevOverride] = React.useState(false);

  const [loginState, loginFormAction, isLoginPending] = useActionState(
    loginAction,
    INITIAL_ACTION_STATE
  );
  const [registerState, registerFormAction, isRegisterPending] = useActionState(
    registerAction,
    INITIAL_ACTION_STATE
  );

  // Sync automatic campus role detection with dev role selector when typing ITERA email
  const handleRegisterEmailChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const nextEmail = event.target.value;
    setRegisterEmail(nextEmail);

    if (allowDevEmails && !manualDevOverride) {
      const { normalizedEmail, domainKind } =
        classifyIteraEmailDomain(nextEmail);
      const isInitialAdmin = initialProdiAdminEmails.includes(normalizedEmail);

      if (domainKind === "student_itera") {
        setDevRole("mahasiswa");
      } else if (domainKind === "dosen_itera") {
        setDevRole(isInitialAdmin ? "dosen_prodi_admin" : "dosen");
      } else if (isInitialAdmin) {
        setDevRole("dosen_prodi_admin");
      }
    }
  };

  const handleSelectDevRole = (nextRole: DevPrototypeRole) => {
    setDevRole(nextRole);
    setManualDevOverride(true);
  };

  const pendingJoinCode = React.useMemo(() => {
    if (!nextPath || !nextPath.startsWith("/mahasiswa")) return null;
    const qIdx = nextPath.indexOf("?");
    if (qIdx < 0) return null;
    const sp = new URLSearchParams(nextPath.slice(qIdx + 1));
    const raw = (sp.get("join") ?? "").trim().toUpperCase();
    return raw.length === 6 ? raw : null;
  }, [nextPath]);

  const emailDetection = React.useMemo(
    () =>
      detectIteraRoleFromEmail(registerEmail, {
        allowDevEmails,
        devRole,
        useDevRoleOverride: allowDevEmails && manualDevOverride,
        initialProdiAdminEmails,
      }),
    [
      registerEmail,
      allowDevEmails,
      devRole,
      manualDevOverride,
      initialProdiAdminEmails,
    ]
  );

  const canSubmitRegister =
    registerEmail.trim().length === 0 || emailDetection.isValid;

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA] text-[#111827] flex flex-col lg:grid lg:grid-cols-12 dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      {/* ====================================================================
       * STITCH D2: LEFT COBALT BRANDING PANEL (5 cols — #0B5AA2 Blueprint)
       * ==================================================================== */}
      <aside className="relative hidden lg:col-span-5 lg:flex flex-col justify-between overflow-hidden bg-[#0B5AA2] p-12 text-white min-h-screen dark:border-r dark:border-[#1E3A5F] dark:bg-[#0A2547]">
        {/* Upper Architectural Photo Canopy — Gedung Laboratorium Teknik 2 ITERA */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[42px] h-[47%] xl:h-[50%] overflow-hidden [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.28)_6%,rgba(0,0,0,0.78)_14%,#000_22%,rgba(0,0,0,0.96)_42%,rgba(0,0,0,0.78)_57%,rgba(0,0,0,0.48)_71%,rgba(0,0,0,0.20)_84%,rgba(0,0,0,0.05)_93%,transparent_100%)] [mask-image:linear-gradient(to_bottom,transparent_0%,rgba(0,0,0,0.28)_6%,rgba(0,0,0,0.78)_14%,#000_22%,rgba(0,0,0,0.96)_42%,rgba(0,0,0,0.78)_57%,rgba(0,0,0,0.48)_71%,rgba(0,0,0,0.20)_84%,rgba(0,0,0,0.05)_93%,transparent_100%)]"
        >
          <Image
            src="/gedung-labtek-itera.jpg"
            alt=""
            fill
            preload
            sizes="(min-width: 1024px) 42vw, 1px"
            className="animate-iee-hero-photo object-cover object-[28%_28%] brightness-[1.01] contrast-[1.05] saturate-[1.04] dark:brightness-[0.76] dark:contrast-[1.08] dark:saturate-[0.88]"
          />
          {/* Theme Atmospheric Harmonization + Lower Text-Protection Feather */}
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,90,162,0.20)_0%,rgba(11,90,162,0.10)_36%,rgba(11,90,162,0.46)_74%,rgba(11,90,162,0.88)_100%)] dark:bg-[linear-gradient(180deg,rgba(10,37,71,0.32)_0%,rgba(13,50,94,0.22)_36%,rgba(10,37,71,0.62)_74%,rgba(10,37,71,0.92)_100%)]" />
          {/* Top-Left Radial Cushion Protecting IeeIteraLogo Contrast */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_68%_32%_at_0%_0%,rgba(11,90,162,0.90)_0%,rgba(11,90,162,0.48)_55%,rgba(11,90,162,0)_100%)] dark:bg-[radial-gradient(ellipse_68%_32%_at_0%_0%,rgba(10,37,71,0.94)_0%,rgba(10,37,71,0.54)_55%,rgba(10,37,71,0)_100%)]" />
        </div>

        {/* 28px Architectural Blueprint Grid — Fades Out Over Upper Labtek 2 Photo Window */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.05] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,transparent_28%,rgba(0,0,0,0.45)_46%,#000_60%)] [mask-image:linear-gradient(to_bottom,transparent_0%,transparent_28%,rgba(0,0,0,0.45)_46%,#000_60%)]"
        >
          <defs>
            <pattern
              id="stitch-d2-grid"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#stitch-d2-grid)" />
        </svg>

        {/* Brand Header */}
        <div className="relative z-10">
          <IeeIteraLogo
            variant="on-dark"
            size="lg"
            subtitleText="Teknik Industri • ITERA"
            href="/"
          />
        </div>

        {/* Institutional Typography & Numbered 01–03 Hairline List (Exact Stitch D2) */}
        <div className="relative z-10 my-12 flex max-w-md flex-col gap-10">
          <div className="flex flex-col gap-3">
            <span className="font-mono text-xs uppercase tracking-wider text-[#FDF8E8]">
              Institut Teknologi Sumatera
            </span>
            <h1 className="text-[24px] font-bold leading-tight text-white">
              Industrial Engineering E-Learning
            </h1>
            <p className="text-[15px] leading-[26px] text-white/90 text-pretty">
              Lingkungan belajar digital terpadu untuk perkuliahan, pengumpulan
              file tugas, dan evaluasi akademik Program Studi Teknik Industri.
            </p>
          </div>

          <ol className="flex flex-col divide-y divide-white/15 border-y border-white/15">
            <li className="flex items-baseline gap-4 py-4">
              <span className="shrink-0 font-mono text-xs text-[#FDF8E8]">
                01
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-base font-semibold text-white">
                  Jadwal &amp; Berita Acara Prodi Terpusat
                </span>
                <span className="text-[13px] text-white/85">
                  Sinkronisasi jadwal kelas paralel RA–RD dan arsip file resmi.
                </span>
              </div>
            </li>
            <li className="flex items-baseline gap-4 py-4">
              <span className="shrink-0 font-mono text-xs text-[#FDF8E8]">
                02
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-base font-semibold text-white">
                  Pengumpulan File Tugas Ketik &amp; Tulisan Tangan
                </span>
                <span className="text-[13px] text-white/85">
                  Validasi batas 10 MB dan 15 halaman langsung di peramban.
                </span>
              </div>
            </li>
            <li className="flex items-baseline gap-4 py-4">
              <span className="shrink-0 font-mono text-xs text-[#FDF8E8]">
                03
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-base font-semibold text-white">
                  Evaluasi Terstruktur dengan Validasi Dosen
                </span>
                <span className="text-[13px] text-white/85">
                  Draf skor per nomor soal diverifikasi langsung oleh dosen
                  pengampu.
                </span>
              </div>
            </li>
          </ol>
        </div>

        {/* Institutional Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-white/90">
          <span>Program Studi Teknik Industri ITERA</span>
          <span className="font-mono">Lampung Selatan</span>
        </div>
      </aside>

      {/* ====================================================================
       * MOBILE COMPACT TOPBAR (< 1024px)
       * ==================================================================== */}
      <header className="flex h-16 items-center justify-between gap-2 border-b border-[#DCE4EE] bg-white px-4 lg:hidden dark:border-[#1E293B] dark:bg-[#111827]">
        <IeeIteraLogo
          variant="on-light"
          size="sm"
          subtitleText="Teknik Industri • ITERA"
          href="/"
          className="min-w-0"
        />
        <div className="flex items-center gap-2 shrink-0">
          <DayNightThemeSwitch size="sm" />
          <Link
            href="/"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#334155] hover:bg-[#EEF2F7] hover:text-[#0B5AA2] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] dark:hover:text-[#38BDF8]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Portal</span>
          </Link>
        </div>
      </header>

      {/* ====================================================================
       * STITCH D2: RIGHT AUTH PANEL (7 cols — #F4F7FA Canvas + White Card)
       * ==================================================================== */}
      <main className="lg:col-span-7 flex flex-1 flex-col items-center justify-center bg-[#F4F7FA] px-4 py-8 sm:px-6 lg:p-12 dark:bg-[#0B1120]">
        <div className="w-full max-w-[480px] flex flex-col gap-5">
          <div className="hidden lg:flex items-center justify-between gap-2">
            <Link
              href="/"
              className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-[#334155] transition-colors hover:text-[#0B5AA2] dark:text-[#CBD5E1] dark:hover:text-[#38BDF8]"
            >
              <ArrowLeft
                className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Kembali ke Portal Publik</span>
            </Link>

            <div className="flex items-center gap-2.5">
              {allowDevEmails && (
                <Badge variant="gold">Mode Uji Coba Lokal</Badge>
              )}
              <DayNightThemeSwitch size="md" />
            </div>
          </div>

          <div className="flex flex-col gap-5 rounded-xl border border-[#DCE4EE] bg-white p-6 sm:p-8 dark:border-[#1E293B] dark:bg-[#111827] dark:shadow-[0_12px_32px_rgba(2,6,23,0.45)]">
            {/* Heading */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
                  {activeTab === "login"
                    ? "Masuk ke IEE ITERA"
                    : "Daftar Akun Kampus"}
                </h2>
                {allowDevEmails && (
                  <Badge variant="gold" className="lg:hidden">
                    Mode Lokal
                  </Badge>
                )}
              </div>
              <p className="text-[13px] leading-5 text-slate-500 dark:text-[#94A3B8]">
                {activeTab === "login"
                  ? "Gunakan email kampus ITERA untuk membuka ruang kelas Anda."
                  : "Peran Mahasiswa atau Dosen ditentukan otomatis dari domain email."}
              </p>
            </div>

            {/* Setup Notice (Supabase Env Template) */}
            {(!supabaseConfigured || reason === "supabase_not_configured") && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-600 dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C9A236] dark:bg-[#FBBF24]"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium text-slate-900 dark:text-[#F1F5F9]">
                    Koneksi Supabase Belum Diisi
                  </span>
                  <p>
                    Isi{" "}
                    <code className="font-mono text-[11px] text-slate-800 dark:text-[#7DD3FC]">
                      NEXT_PUBLIC_SUPABASE_URL
                    </code>{" "}
                    dan{" "}
                    <code className="font-mono text-[11px] text-slate-800 dark:text-[#7DD3FC]">
                      NEXT_PUBLIC_SUPABASE_ANON_KEY
                    </code>{" "}
                    di{" "}
                    <code className="font-mono text-[11px] text-slate-800 dark:text-[#7DD3FC]">
                      .env.local
                    </code>{" "}
                    serta jalankan migrasi SQL{" "}
                    <code className="font-mono text-[11px] text-slate-800 dark:text-[#7DD3FC]">
                      001
                    </code>{" "}
                    &amp;{" "}
                    <code className="font-mono text-[11px] text-slate-800 dark:text-[#7DD3FC]">
                      002
                    </code>
                    .
                  </p>
                </div>
              </div>
            )}

            {reason === "auth_callback_failed" && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2.5 text-xs leading-5 text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  Tautan verifikasi email tidak valid atau kedaluwarsa. Silakan
                  masuk atau daftar ulang.
                </span>
              </div>
            )}

            {pendingJoinCode && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3.5 py-2.5 text-xs leading-5 text-[#065F46] dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
              >
                <QrCode
                  className="mt-0.5 h-4 w-4 shrink-0"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
                <span>
                  Undangan QR Kelas terdeteksi (Kode{" "}
                  <strong className="font-mono font-bold tracking-wider">
                    {pendingJoinCode}
                  </strong>
                  ). Silakan masuk atau daftar akun Mahasiswa untuk langsung
                  bergabung ke ruang kelas.
                </span>
              </div>
            )}

            {/* Mode Switcher */}
            <Tabs
              value={activeTab}
              onValueChange={(value) =>
                setActiveTab(value === "register" ? "register" : "login")
              }
              className="flex flex-col gap-5"
            >
              <TabsList variant="segmented" aria-label="Pilih mode autentikasi">
                <TabsTrigger value="login">Masuk</TabsTrigger>
                <TabsTrigger value="register">Daftar Akun ITERA</TabsTrigger>
              </TabsList>

              {/* Stitch D2 Cerulean Info Strip */}
              <div className="flex items-start gap-3 rounded-lg border border-[#3288C8]/25 bg-[#EAF4FB]/70 px-4 py-3 dark:border-[#38BDF8]/30 dark:bg-[#0F2942]/75">
                <Info
                  className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="text-[13px] leading-5 text-[#334155] dark:text-[#CBD5E1]">
                  Peran dideteksi otomatis dari domain email:{" "}
                  <span className="font-mono text-xs font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                    @student.itera.ac.id
                  </span>{" "}
                  (Mahasiswa) atau{" "}
                  <span className="font-mono text-xs font-semibold text-[#0B5AA2] dark:text-[#38BDF8]">
                    @itera.ac.id
                  </span>{" "}
                  (Dosen).
                </p>
              </div>

              {/* TAB 1: LOGIN FORM */}
              <TabsContent value="login" className="mt-0">
                <form action={loginFormAction} className="flex flex-col gap-3.5">
                  {nextPath && (
                    <input type="hidden" name="nextPath" value={nextPath} />
                  )}

                  {loginState.status === "error" && loginState.message && (
                    <div
                      role="alert"
                      className="animate-iee-shake flex items-start gap-2 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2.5 text-xs leading-5 text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
                    >
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>{loginState.message}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="login-email">Email Kampus ITERA</Label>
                    <Input
                      key={`login-email-${fillFlashKey}`}
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      className={cn(fillFlashKey > 0 && "animate-iee-flash")}
                      placeholder={
                        allowDevEmails
                          ? "nama@student.itera.ac.id atau email uji coba"
                          : "nama@student.itera.ac.id"
                      }
                    />
                    {loginState.fieldErrors?.email && (
                      <p className="text-xs text-[#C81E1E]">
                        {loginState.fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="login-password">Kata Sandi</Label>
                    <div className="relative flex items-center">
                      <Input
                        key={`login-pass-${fillFlashKey}`}
                        id="login-password"
                        name="password"
                        type={showLoginPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className={cn("pr-10", fillFlashKey > 0 && "animate-iee-flash")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((prev) => !prev)}
                        aria-label={
                          showLoginPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        className="absolute right-1 inline-flex h-9 w-9 md:h-7 md:w-7 cursor-pointer items-center justify-center rounded text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5AA2]/15 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
                      >
                        {showLoginPassword ? (
                          <EyeOff
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                    {loginState.fieldErrors?.password && (
                      <p className="text-xs text-[#C81E1E]">
                        {loginState.fieldErrors.password}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={isLoginPending}
                    className="mt-1 w-full"
                  >
                    {isLoginPending ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Memverifikasi Akun...</span>
                      </>
                    ) : (
                      <span>Masuk ke Kelas</span>
                    )}
                  </Button>
                </form>

                {/* Quick-Fill Supabase Dummy Prototype Accounts (when ALLOW_DEV_EMAILS=true) */}
                {allowDevEmails && (
                  <div className="mt-5 rounded-lg border border-[#DCE4EE] bg-[#F4F7FA] p-3.5 dark:border-[#1E293B] dark:bg-[#0F172A]">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                        Akun Dummy Supabase (Klik untuk isi otomatis)
                      </span>
                      <span className="font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                        Sandi: {PROTOTYPE_DEFAULT_PASSWORD}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5">
                      {DUMMY_ACCOUNTS.map((acc) => {
                        const isSelected =
                          loginEmail.trim().toLowerCase() ===
                          acc.email.toLowerCase();
                        const isJustFilled = justFilledEmail === acc.email;
                        return (
                          <button
                            key={acc.email}
                            type="button"
                            onClick={() => {
                              setLoginEmail(acc.email);
                              setLoginPassword(acc.password);
                              setJustFilledEmail(acc.email);
                              setFillFlashKey((k) => k + 1);
                              if (fillTimerRef.current) {
                                window.clearTimeout(fillTimerRef.current);
                              }
                              fillTimerRef.current = window.setTimeout(() => {
                                setJustFilledEmail(null);
                              }, 1500);
                            }}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-all duration-150 active:scale-[0.99]",
                              isJustFilled
                                ? "border-[#059669]/45 bg-[#ECFDF5] dark:border-[#34D399]/45 dark:bg-[#0A2920]"
                                : isSelected
                                  ? "border-[#3288C8] bg-[#EAF4FB] dark:border-[#38BDF8] dark:bg-[#0F2942]"
                                  : "border-[#DCE4EE] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC] dark:border-[#334155] dark:bg-[#162032] dark:hover:border-[#475569] dark:hover:bg-[#1E293B]"
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-[#111827] dark:text-[#F1F5F9]">
                                  {acc.label}
                                </span>
                              </div>
                              <div className="truncate font-mono text-[11px] text-[#606F86] dark:text-[#94A3B8]">
                                {acc.email}
                              </div>
                            </div>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 font-mono text-[11px] font-medium transition-colors",
                                isJustFilled
                                  ? "bg-[#059669]/15 text-[#065F46] dark:bg-[#34D399]/20 dark:text-[#34D399]"
                                  : "bg-[#EEF2F7] text-[#0B5AA2] dark:bg-[#1E293B] dark:text-[#38BDF8]"
                              )}
                            >
                              {isJustFilled ? (
                                <>
                                  <Check
                                    className="animate-iee-check-pop h-3 w-3"
                                    strokeWidth={2.25}
                                    aria-hidden="true"
                                  />
                                  <span>Terisi</span>
                                </>
                              ) : (
                                "Isi"
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* TAB 2: REGISTRATION FORM */}
              <TabsContent value="register" className="mt-0">
                <form
                  action={registerFormAction}
                  className="flex flex-col gap-3.5"
                >
                  {nextPath && (
                    <input type="hidden" name="nextPath" value={nextPath} />
                  )}
                  {allowDevEmails && (
                    <>
                      <input type="hidden" name="devRole" value={devRole} />
                      <input
                        type="hidden"
                        name="useDevRoleOverride"
                        value={manualDevOverride ? "true" : "false"}
                      />
                    </>
                  )}

                  {registerState.status === "error" &&
                    registerState.message && (
                      <div
                        role="alert"
                        className="animate-iee-shake flex items-start gap-2 rounded-md border border-[#C81E1E]/30 bg-[#FEF2F2] px-3 py-2.5 text-xs leading-5 text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]"
                      >
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{registerState.message}</span>
                      </div>
                    )}

                  {registerState.status === "success" &&
                    registerState.message && (
                      <div
                        role="status"
                        className="animate-iee-fade-up flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs leading-5 text-emerald-800 dark:border-[#34D399]/35 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
                      >
                        <CheckCircle2
                          className="animate-iee-check-pop mt-0.5 h-4 w-4 shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{registerState.message}</span>
                      </div>
                    )}

                  {/* Stitch D2: 2-Column Nama Lengkap + NIM / NIP */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="reg-fullname">Nama Lengkap</Label>
                      <Input
                        id="reg-fullname"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        required
                        placeholder="Nama sesuai SIAKAD"
                      />
                      {registerState.fieldErrors?.fullName && (
                        <p className="text-xs text-[#C81E1E]">
                          {registerState.fieldErrors.fullName}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="reg-nimnip">NIM / NIP</Label>
                      <Input
                        id="reg-nimnip"
                        name="nimNip"
                        type="text"
                        required
                        placeholder="122190045"
                        className="font-mono tabular-nums"
                      />
                      {registerState.fieldErrors?.nimNip && (
                        <p className="text-xs text-[#C81E1E]">
                          {registerState.fieldErrors.nimNip}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <Label htmlFor="reg-email">Email Kampus ITERA</Label>
                      {registerEmail.trim().length > 0 && (
                        <span
                          key={`${emailDetection.domainKind}-${emailDetection.role ?? "none"}-${emailDetection.isProdiAdmin}`}
                          className={cn(
                            "animate-iee-scale-in inline-flex items-center gap-1.5 text-xs font-semibold",
                            emailDetection.isValid
                              ? emailDetection.isProdiAdmin
                                ? "text-[#7A5D13] dark:text-[#FBBF24]"
                                : emailDetection.role === "dosen"
                                  ? "text-[#0B5AA2] dark:text-[#38BDF8]"
                                  : "text-[#065F46] dark:text-[#34D399]"
                              : "text-[#C81E1E] dark:text-[#F87171]"
                          )}
                        >
                          <span className="relative flex h-2 w-2 items-center justify-center">
                            {emailDetection.isValid && (
                              <span
                                className={cn(
                                  "animate-iee-pulse-ring absolute inline-flex h-full w-full rounded-full",
                                  emailDetection.isProdiAdmin
                                    ? "bg-[#C9A236]"
                                    : emailDetection.role === "dosen"
                                      ? "bg-[#3288C8]"
                                      : "bg-[#059669]"
                                )}
                              />
                            )}
                            <span
                              className={cn(
                                "relative inline-flex h-1.5 w-1.5 rounded-full",
                                emailDetection.isValid
                                  ? emailDetection.isProdiAdmin
                                    ? "bg-[#C9A236]"
                                    : emailDetection.role === "dosen"
                                      ? "bg-[#3288C8]"
                                      : "bg-[#059669]"
                                  : "bg-[#C81E1E]"
                              )}
                            />
                          </span>
                          <span>{emailDetection.label}</span>
                        </span>
                      )}
                    </div>
                    <Input
                      id="reg-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={registerEmail}
                      onChange={handleRegisterEmailChange}
                      placeholder="budi.122190045@student.itera.ac.id"
                    />

                    {registerState.fieldErrors?.email && (
                      <p className="text-xs text-[#C81E1E]">
                        {registerState.fieldErrors.email}
                      </p>
                    )}
                  </div>

                  {/* Prototype Local Role Picker (Active only when ALLOW_DEV_EMAILS="true") */}
                  {allowDevEmails && (
                    <fieldset className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <legend className="text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
                          Peran Uji Coba Lokal (
                          <code className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                            ALLOW_DEV_EMAILS
                          </code>
                          )
                        </legend>
                        {manualDevOverride && (
                          <button
                            type="button"
                            onClick={() => setManualDevOverride(false)}
                            className="cursor-pointer text-xs font-medium text-[#0B5AA2] hover:underline dark:text-[#38BDF8]"
                          >
                            Ikuti Domain
                          </button>
                        )}
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Pilih peran akun uji coba"
                        className="overflow-hidden rounded-md border border-slate-200 bg-white divide-y divide-slate-200/80 dark:border-[#334155] dark:bg-[#162032] dark:divide-[#1E293B]"
                      >
                        {DEV_ROLE_OPTIONS.map((option) => {
                          const isSelected = devRole === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => handleSelectDevRole(option.value)}
                              className={cn(
                                "flex min-h-[44px] md:min-h-[38px] w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0B5AA2]/20",
                                isSelected
                                  ? "bg-[#EAF4FB]/70 dark:bg-[#0F2942]"
                                  : "bg-white hover:bg-[#F4F7FA] dark:bg-[#162032] dark:hover:bg-[#1E293B]"
                              )}
                            >
                              <div className="min-w-0 flex flex-col">
                                <div className="flex items-center gap-2">
                                  <span className="text-[13px] font-medium text-slate-900 dark:text-[#F1F5F9]">
                                    {option.title}
                                  </span>
                                  {option.tag && (
                                    <Badge variant="gold" className="text-[11px]">
                                      {option.tag}
                                    </Badge>
                                  )}
                                </div>
                                <span className="text-xs text-slate-500 dark:text-[#94A3B8]">
                                  {option.subtitle}
                                </span>
                              </div>
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                                  isSelected
                                    ? "border-[#0B5AA2] bg-[#0B5AA2] dark:border-[#38BDF8] dark:bg-[#38BDF8]"
                                    : "border-slate-300 bg-white dark:border-[#475569] dark:bg-[#0F172A]"
                                )}
                              >
                                {isSelected && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-[#0B1120]" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="reg-password">Kata Sandi</Label>
                    <div className="relative flex items-center">
                      <Input
                        id="reg-password"
                        name="password"
                        type={showRegisterPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        placeholder="Minimal 8 karakter"
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowRegisterPassword((prev) => !prev)
                        }
                        aria-label={
                          showRegisterPassword
                            ? "Sembunyikan kata sandi"
                            : "Tampilkan kata sandi"
                        }
                        className="absolute right-1 inline-flex h-9 w-9 md:h-7 md:w-7 cursor-pointer items-center justify-center rounded text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5AA2]/15 dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
                      >
                        {showRegisterPassword ? (
                          <EyeOff
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye
                            className="h-4 w-4"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </div>
                    {registerState.fieldErrors?.password && (
                      <p className="text-xs text-[#C81E1E]">
                        {registerState.fieldErrors.password}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={isRegisterPending || !canSubmitRegister}
                    className="mt-1 w-full"
                  >
                    {isRegisterPending ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Membuat Akun...</span>
                      </>
                    ) : (
                      <span>Buat Akun IEE ITERA</span>
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <p className="pt-2 text-center text-xs text-[#606F86] dark:text-[#94A3B8] lg:hidden">
              Institut Teknologi Sumatera •{" "}
              <span className="font-mono tabular-nums">Lampung Selatan</span>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
