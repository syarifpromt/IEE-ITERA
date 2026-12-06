import { Suspense } from "react";
import type { Metadata } from "next";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileAccountView } from "@/components/layout/ProfileAccountView";
import { requireAuthenticatedProfile } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Profil Dosen",
};

async function DosenProfileContent() {
  const { profile } = await requireAuthenticatedProfile({
    expectedRole: "dosen",
    nextPath: "/dosen/profil",
  });

  return (
    <AppShell
      profile={profile}
      mobileTitle="Profil Akun"
      mobileSubtitle={profile.nim_nip}
      mobileBackHref="/dosen"
    >
      <ProfileAccountView profile={profile} />
    </AppShell>
  );
}

export default function DosenProfilPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-6 font-label text-on-surface-muted">
          Memuat profil dosen...
        </div>
      }
    >
      <DosenProfileContent />
    </Suspense>
  );
}
