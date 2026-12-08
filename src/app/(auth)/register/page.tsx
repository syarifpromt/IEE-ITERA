import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthScreenD2 } from "@/components/auth/AuthScreenD2";
import {
  getInitialProdiAdminEmails,
  isAllowDevEmailsEnabled,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Daftar Akun Kampus ITERA",
  description:
    "Pendaftaran akun Mahasiswa (@student.itera.ac.id) dan Dosen (@itera.ac.id) Program Studi Teknik Industri ITERA.",
};

interface RegisterPageProps {
  searchParams: Promise<{
    next?: string;
    reason?: string;
  }>;
}

async function RegisterContent({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const allowDevEmails = isAllowDevEmailsEnabled();

  return (
    <AuthScreenD2
      initialMode="register"
      allowDevEmails={allowDevEmails}
      supabaseConfigured={isSupabaseConfigured()}
      initialProdiAdminEmails={allowDevEmails ? getInitialProdiAdminEmails() : []}
      nextPath={params.next}
      reason={params.reason}
    />
  );
}

export default function RegisterPage({ searchParams }: RegisterPageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 text-xs text-on-surface-muted">
          Memuat formulir pendaftaran IEE ITERA...
        </div>
      }
    >
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}
