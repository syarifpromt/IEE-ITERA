import "server-only";

import { createClient } from "@supabase/supabase-js";
import {
  getSupabasePublicConfig,
  getSupabaseServiceRoleKey,
  isSupabaseAdminConfigured,
} from "./config";

export function createAdminSupabaseClient() {
  if (!isSupabaseAdminConfigured()) {
    throw new Error(
      "Konfigurasi Supabase Service Role belum lengkap. Lengkapi SUPABASE_SERVICE_ROLE_KEY di .env.local."
    );
  }

  const { url } = getSupabasePublicConfig();
  const serviceRoleKey = getSupabaseServiceRoleKey();

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
