import { connection, NextResponse } from "next/server";
import { getNineRouterConfig } from "@/lib/ai/ninerouter";
import { DUMMY_ACCOUNTS } from "@/lib/auth/dummy-accounts";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  getAppUrl,
  isAllowDevEmailsEnabled,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";

const REQUIRED_TABLES = [
  "profiles",
  "academic_schedules",
  "berita_acara",
  "classes",
  "class_members",
  "course_materials",
  "assignments",
  "submissions",
] as const;

const REQUIRED_BUCKETS = [
  "academic-public",
  "class-materials",
  "answer-keys",
  "student-submissions",
] as const;

async function probeNineRouter(params: {
  baseUrl: string;
  apiKey: string;
  modelGemini: string;
  modelGpt: string;
  modelCombo: string;
}): Promise<{
  reachable: boolean;
  statusCode: number | null;
  apiKeyConfigured: boolean;
  modelsCount: number | null;
  modelComboAvailable: boolean | null;
  modelGeminiAvailable: boolean | null;
  modelGptAvailable: boolean | null;
}> {
  const apiKeyConfigured =
    Boolean(params.apiKey) &&
    params.apiKey !== "9router-local-key" &&
    !params.apiKey.includes("your-");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${params.baseUrl}/models`, {
      method: "GET",
      headers: params.apiKey
        ? { Authorization: `Bearer ${params.apiKey}` }
        : undefined,
      signal: controller.signal,
      cache: "no-store",
    });

    let modelsCount: number | null = null;
    let modelComboAvailable: boolean | null = null;
    let modelGeminiAvailable: boolean | null = null;
    let modelGptAvailable: boolean | null = null;

    if (res.ok) {
      try {
        const json = (await res.json()) as {
          data?: Array<{ id?: string }>;
        };
        if (Array.isArray(json.data)) {
          const ids = new Set(
            json.data.map((m) => String(m?.id ?? "").trim()).filter(Boolean)
          );
          modelsCount = ids.size;
          modelComboAvailable = params.modelCombo
            ? ids.has(params.modelCombo)
            : null;
          modelGeminiAvailable = ids.has(params.modelGemini);
          modelGptAvailable = ids.has(params.modelGpt);
        }
      } catch {
        // Ignore malformed /models body
      }
    }

    return {
      reachable: res.ok || res.status === 401,
      statusCode: res.status,
      apiKeyConfigured,
      modelsCount,
      modelComboAvailable,
      modelGeminiAvailable,
      modelGptAvailable,
    };
  } catch {
    return {
      reachable: false,
      statusCode: null,
      apiKeyConfigured,
      modelsCount: null,
      modelComboAvailable: null,
      modelGeminiAvailable: null,
      modelGptAvailable: null,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function isCallerProdiAdmin(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return false;
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_prodi_admin")
      .eq("id", user.id)
      .maybeSingle<Pick<ProfileRow, "role" | "is_prodi_admin">>();
    return profile?.role === "dosen" && profile?.is_prodi_admin === true;
  } catch {
    return false;
  }
}

export async function GET() {
  await connection();
  const configured = isSupabaseConfigured();
  const adminConfigured = isSupabaseAdminConfigured();
  const showFullDiagnostics = await isCallerProdiAdmin();

  if (!configured || !adminConfigured) {
    if (!showFullDiagnostics) {
      return NextResponse.json(
        {
          status: "setup_required",
          timestamp: new Date().toISOString(),
        },
        {
          status: 503,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const allowDevEmails = isAllowDevEmailsEnabled();
    const nineRouter = getNineRouterConfig();
    const nineRouterProbe = await probeNineRouter({
      baseUrl: nineRouter.baseUrl,
      apiKey: nineRouter.apiKey,
      modelGemini: nineRouter.modelGemini,
      modelGpt: nineRouter.modelGpt,
      modelCombo: nineRouter.modelCombo,
    });

    const nextSteps: string[] = [
      "Lengkapi NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, dan SUPABASE_SECRET_KEY di .env.local.",
      "Salin dan jalankan supabase/setup_all.sql di Supabase SQL Editor.",
      "Jalankan `npm run seed:dummy` (hanya untuk pengembangan lokal) jika membutuhkan data prototipe.",
    ];

    return NextResponse.json(
      {
        status: "setup_required",
        timestamp: new Date().toISOString(),
        environment: {
          appUrl: getAppUrl(),
          allowDevEmails,
        },
        supabase: {
          configured,
          adminConfigured,
          reachable: false,
          tablesReady: false,
          tableCounts: null,
          buckets: null,
          dummyAccounts: null,
          error: null,
        },
        ninerouter: {
          baseUrl: nineRouter.baseUrl,
          reachable: nineRouterProbe.reachable,
          statusCode: nineRouterProbe.statusCode,
          apiKeyConfigured: nineRouterProbe.apiKeyConfigured,
          modelsCount: nineRouterProbe.modelsCount,
          modelCombo: nineRouter.modelCombo || null,
          modelComboAvailable: nineRouterProbe.modelComboAvailable,
          modelGemini: nineRouter.modelGemini,
          modelGeminiAvailable: nineRouterProbe.modelGeminiAvailable,
          modelGpt: nineRouter.modelGpt,
          modelGptAvailable: nineRouterProbe.modelGptAvailable,
        },
        nextSteps,
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  // Untuk pemanggil publik (unauthenticated / non-admin), lakukan liveness check minimal
  // tanpa membocorkan jumlah baris tabel, konfigurasi 9Router, atau pesan error internal.
  if (!showFullDiagnostics) {
    let healthy = false;
    try {
      const admin = createAdminSupabaseClient();
      const { error } = await admin
        .from("academic_schedules")
        .select("id", { count: "exact", head: true });
      healthy = !error;
    } catch {
      healthy = false;
    }

    return NextResponse.json(
      {
        status: healthy ? "ok" : "degraded",
        timestamp: new Date().toISOString(),
      },
      {
        status: healthy ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  const allowDevEmails = isAllowDevEmailsEnabled();
  const nineRouter = getNineRouterConfig();
  const nineRouterProbe = await probeNineRouter({
    baseUrl: nineRouter.baseUrl,
    apiKey: nineRouter.apiKey,
    modelGemini: nineRouter.modelGemini,
    modelGpt: nineRouter.modelGpt,
    modelCombo: nineRouter.modelCombo,
  });

  const nextSteps: string[] = [];

  let reachable = false;
  let tablesReady = true;
  let supabaseError: string | null = null;
  const tableCounts: Record<string, number | null> = {};
  let missingBuckets: string[] = [...REQUIRED_BUCKETS];
  let foundBucketsCount = 0;
  let dummyReadyCount = 0;

  try {
    const admin = createAdminSupabaseClient();

    const tableResults = await Promise.all(
      REQUIRED_TABLES.map(async (table) => {
        const { count, error } = await admin
          .from(table)
          .select("*", { count: "exact", head: true });
        return { table, count, error };
      })
    );

    for (const item of tableResults) {
      if (item.error) {
        tablesReady = false;
        tableCounts[item.table] = null;
        if (!supabaseError) {
          const detail =
            item.error.message ||
            item.error.code ||
            "permission denied — jalankan 004_grants_and_permissions.sql";
          supabaseError = `Tabel ${item.table} belum siap (${detail}).`;
        }
      } else {
        reachable = true;
        tableCounts[item.table] = item.count ?? 0;
      }
    }

    const { data: buckets, error: bucketError } =
      await admin.storage.listBuckets();
    if (!bucketError && buckets) {
      reachable = true;
      const foundIds = new Set(buckets.map((b) => b.id));
      missingBuckets = REQUIRED_BUCKETS.filter((id) => !foundIds.has(id));
      foundBucketsCount = REQUIRED_BUCKETS.length - missingBuckets.length;
    } else if (bucketError && !supabaseError) {
      supabaseError = `Bucket Storage gagal diperiksa (${bucketError.message}).`;
    }

    if (tableCounts.profiles !== null) {
      const dummyEmails = DUMMY_ACCOUNTS.map((a) => a.email);
      const { count } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .in("email", dummyEmails);
      dummyReadyCount = count ?? 0;
    }
  } catch (err) {
    tablesReady = false;
    supabaseError =
      err instanceof Error
        ? err.message
        : "Gagal menghubungi server Supabase.";
  }

  if (!tablesReady || missingBuckets.length > 0) {
    nextSteps.push(
      "Jalankan supabase/setup_all.sql di Supabase SQL Editor untuk membuat 8 tabel, RLS, Safe Views, dan 4 bucket Storage."
    );
  }
  if (dummyReadyCount < DUMMY_ACCOUNTS.length) {
    nextSteps.push(
      "Jalankan `npm run seed:dummy` untuk membuat 4 akun dummy Auth + data kelas, modul, tugas, dan pengumpulan."
    );
  }
  if (!nineRouterProbe.reachable) {
    nextSteps.push(
      `Nyalakan aplikasi 9Router di ${nineRouter.baseUrl} apabila ingin menjalankan koreksi AI otomatis.`
    );
  } else if (!nineRouterProbe.apiKeyConfigured) {
    nextSteps.push(
      "Isi NINEROUTER_API_KEY di .env.local dengan API key (sk-...) dari dashboard 9Router agar koreksi AI aktif."
    );
  }

  const allBackendReady =
    reachable &&
    tablesReady &&
    missingBuckets.length === 0 &&
    dummyReadyCount >= DUMMY_ACCOUNTS.length;

  return NextResponse.json(
    {
      status: allBackendReady ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      environment: {
        appUrl: getAppUrl(),
        allowDevEmails,
      },
      supabase: {
        configured,
        adminConfigured,
        reachable,
        tablesReady,
        tableCounts,
        buckets: {
          expected: REQUIRED_BUCKETS.length,
          found: foundBucketsCount,
          missing: missingBuckets,
        },
        dummyAccounts: {
          expected: DUMMY_ACCOUNTS.length,
          ready: dummyReadyCount,
          allReady: dummyReadyCount >= DUMMY_ACCOUNTS.length,
        },
        error: supabaseError,
      },
      ninerouter: {
        baseUrl: nineRouter.baseUrl,
        reachable: nineRouterProbe.reachable,
        statusCode: nineRouterProbe.statusCode,
        apiKeyConfigured: nineRouterProbe.apiKeyConfigured,
        modelsCount: nineRouterProbe.modelsCount,
        modelCombo: nineRouter.modelCombo || null,
        modelComboAvailable: nineRouterProbe.modelComboAvailable,
        modelGemini: nineRouter.modelGemini,
        modelGeminiAvailable: nineRouterProbe.modelGeminiAvailable,
        modelGpt: nineRouter.modelGpt,
        modelGptAvailable: nineRouterProbe.modelGptAvailable,
      },
      nextSteps,
    },
    {
      status: allBackendReady ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
