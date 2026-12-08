import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthScreenD2 } from "@/components/auth/AuthScreenD2";
import {
  getInitialProdiAdminEmails,
  isAllowDevEmailsEnabled,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Masuk & Registrasi Kampus ITERA",
  description:
    "Masuk atau daftar akun resmi Teknik Industri ITERA untuk mengakses ruang kelas digital, file modul kuliah, dan evaluasi tugas tervalidasi dosen.",
};

interface LoginPageProps {
  searchParams: Promise<{
    tab?: string;
    next?: string;
    reason?: string;
  }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const initialMode = params.tab === "register" ? "register" : "login";
  const allowDevEmails = isAllowDevEmailsEnabled();

  return (
    <AuthScreenD2
      initialMode={initialMode}
      allowDevEmails={allowDevEmails}
      supabaseConfigured={isSupabaseConfigured()}
      initialProdiAdminEmails={allowDevEmails ? getInitialProdiAdminEmails() : []}
      nextPath={params.next}
      reason={params.reason}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 text-xs text-on-surface-muted">
          Memuat halaman autentikasi IEE ITERA...
        </div>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
