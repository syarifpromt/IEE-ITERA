const PLACEHOLDER_URL_MARKERS = ["your-project-id", "example.supabase.co"];
const PLACEHOLDER_KEY_MARKERS = [
  "your-supabase-anon-key",
  "your-supabase-publishable-key",
  "your-supabase-service-role-key",
  "your-supabase-secret-key",
];

export function getSupabasePublicConfig() {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    ""
  ).trim();
  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    ""
  ).trim();
  return { url, anonKey };
}

export function getSupabaseServiceRoleKey(): string {
  return (
    process.env.SUPABASE_SECRET_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();
}

export function isSupabaseConfigured(): boolean {
  const { url, anonKey } = getSupabasePublicConfig();
  if (!url || !anonKey) return false;
  if (!/^https?:\/\/.+/i.test(url)) return false;
  if (PLACEHOLDER_URL_MARKERS.some((marker) => url.includes(marker))) {
    return false;
  }
  if (PLACEHOLDER_KEY_MARKERS.some((marker) => anonKey === marker)) {
    return false;
  }
  return true;
}

export function isSupabaseAdminConfigured(): boolean {
  const serviceRoleKey = getSupabaseServiceRoleKey();
  if (!isSupabaseConfigured() || !serviceRoleKey) return false;
  if (PLACEHOLDER_KEY_MARKERS.some((marker) => serviceRoleKey === marker)) {
    return false;
  }
  return true;
}

export function isAllowDevEmailsEnabled(): boolean {
  return (process.env.ALLOW_DEV_EMAILS ?? "").trim().toLowerCase() === "true";
}

export function getInitialProdiAdminEmails(): string[] {
  return (process.env.INITIAL_PRODI_ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function getAppUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")
    .trim()
    .replace(/\/+$/, "");
}
