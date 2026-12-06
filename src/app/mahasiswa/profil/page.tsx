import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileAccountView } from "@/components/layout/ProfileAccountView";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Profil Mahasiswa",
};

async function MahasiswaProfileContent() {
  const { profile } = await requireAuthenticatedProfile({
    expectedRole: "mahasiswa",
    nextPath: "/mahasiswa/profil",
  });

  return (
    <AppShell
      profile={profile}
      mobileTitle="Profil Akun"
      mobileSubtitle={profile.nim_nip}
      mobileBackHref="/mahasiswa"
    >
      <ProfileAccountView profile={profile} />
    </AppShell>
  );
}

export default function MahasiswaProfilPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat profil mahasiswa...
        </div>
      }
    >
      <MahasiswaProfileContent />
    </Suspense>
  );
}
