import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { runAutoGrading } from "@/lib/ai/grader";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileRow } from "@/types/database";

export const maxDuration = 60;

const RegradePayloadSchema = z.object({
  submissionId: z.string().uuid("ID pengumpulan mahasiswa tidak valid."),
  preferredProvider: z.enum(["gemini", "openai"]).optional(),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Supabase (termasuk SUPABASE_SERVICE_ROLE_KEY) belum dikonfigurasi pada .env.local.",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = RegradePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error:
          parsed.error.issues[0]?.message ??
          "Parameter permintaan analisis ulang AI tidak valid.",
      },
      { status: 400 }
    );
  }

  const { submissionId, preferredProvider } = parsed.data;

  // 1. Authenticate lecturer via SSR session cookie
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { ok: false, error: "Autentikasi dosen diperlukan untuk menjalankan analisis AI." },
      { status: 401 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle<Pick<ProfileRow, "id" | "role">>();

  if (!profile || profile.role !== "dosen") {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak: hanya Dosen pengampu yang dapat memicu evaluasi AI." },
      { status: 403 }
    );
  }

  // 2. Verify lecturer owns the class associated with this submission
  const admin = createAdminSupabaseClient();
  const { data: submissionMeta } = await admin
    .from("submissions")
    .select("id, assignment_id, status, updated_at")
    .eq("id", submissionId)
    .maybeSingle<{
      id: string;
      assignment_id: string;
      status: string;
      updated_at: string;
    }>();

  if (!submissionMeta) {
    return NextResponse.json(
      { ok: false, error: "Data pengumpulan mahasiswa tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: assignmentMeta } = await admin
    .from("assignments")
    .select("id, class_id")
    .eq("id", submissionMeta.assignment_id)
    .maybeSingle<{ id: string; class_id: string }>();

  if (!assignmentMeta) {
    return NextResponse.json(
      { ok: false, error: "Data tugas terkait tidak ditemukan." },
      { status: 404 }
    );
  }

  const { data: cls } = await admin
    .from("classes")
    .select("id")
    .eq("id", assignmentMeta.class_id)
    .eq("lecturer_id", user.id)
    .maybeSingle();

  if (!cls) {
    return NextResponse.json(
      {
        ok: false,
        error: "Anda bukan dosen pengampu kelas untuk pengumpulan tugas ini.",
      },
      { status: 403 }
    );
  }

  // Concurrency guard: cegah pemicu regrade ganda saat proses grading sedang berlangsung
  const GRADING_LOCK_WINDOW_MS = 30_000;
  const lastUpdatedMs = new Date(submissionMeta.updated_at).getTime();
  if (
    submissionMeta.status === "grading" &&
    !Number.isNaN(lastUpdatedMs) &&
    Date.now() - lastUpdatedMs < GRADING_LOCK_WINDOW_MS
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Analisis AI untuk pengumpulan ini sedang berjalan. Tunggu beberapa detik sebelum mencoba ulang.",
      },
      { status: 409 }
    );
  }

  // 3. Execute multimodal AI grading via local 9Router bridge (with auto-fallback)
  const outcome = await runAutoGrading(submissionId, {
    preferredProviderOverride: preferredProvider,
    allowRegradeValidated: true,
  });

  revalidatePath(`/dosen/kelas/${assignmentMeta.class_id}`);
  revalidatePath(
    `/dosen/kelas/${assignmentMeta.class_id}/tugas/${assignmentMeta.id}`
  );

  if (!outcome.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          outcome.errorMessage ??
          "Analisis ulang AI via 9Router gagal dijalankan.",
        submission: outcome.submission ?? null,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    message: outcome.submission?.ai_model_name
      ? `Analisis ulang AI selesai menggunakan ${outcome.submission.ai_model_name}.`
      : "Analisis ulang AI berhasil diperbarui.",
    submission: outcome.submission ?? null,
  });
}
