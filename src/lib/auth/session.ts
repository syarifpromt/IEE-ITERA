import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow, UserRole } from "@/types/database";

export interface AuthenticatedSessionContext {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  userId: string;
  profile: ProfileRow;
  requestTimestampMs: number;
}

export async function requireAuthenticatedProfile(options?: {
  expectedRole?: UserRole;
  requireProdiAdmin?: boolean;
  nextPath?: string;
}): Promise<AuthenticatedSessionContext> {
  await connection();

  const nextQuery = options?.nextPath
    ? `&next=${encodeURIComponent(options.nextPath)}`
    : "";

  if (!isSupabaseConfigured()) {
    redirect(`/login?reason=supabase_not_configured${nextQuery}`);
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      options?.nextPath
        ? `/login?next=${encodeURIComponent(options.nextPath)}`
        : "/login"
    );
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  // Jangan pernah mempercayai user_metadata untuk role atau is_prodi_admin (fail-closed)
  const profile: ProfileRow = profileRow ?? {
    id: user.id,
    full_name: String(
      user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Pengguna"
    ),
    nim_nip: String(user.user_metadata?.nim_nip ?? "-"),
    email: user.email ?? "",
    role: "mahasiswa",
    is_prodi_admin: false,
    created_at: user.created_at ?? new Date().toISOString(),
  };

  if (options?.expectedRole && profile.role !== options.expectedRole) {
    redirect(profile.role === "dosen" ? "/dosen" : "/mahasiswa");
  }

  if (options?.requireProdiAdmin && (!profile.is_prodi_admin || profile.role !== "dosen")) {
    redirect(profile.role === "dosen" ? "/dosen" : "/mahasiswa");
  }

  return {
    supabase,
    userId: user.id,
    profile,
    requestTimestampMs: Date.now(),
  };
}
