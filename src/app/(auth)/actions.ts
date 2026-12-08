"use server";

import { redirect } from "next/navigation";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  getAppUrl,
  getInitialProdiAdminEmails,
  isAllowDevEmailsEnabled,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  detectIteraRoleFromEmail,
  LoginFormSchema,
  RegisterFormSchema,
} from "@/lib/auth/role-detection";
import type { DevPrototypeRole, UserRole } from "@/types/database";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Partial<
    Record<"fullName" | "nimNip" | "email" | "password" | "devRole", string>
  >;
}

function sanitizeNextPath(
  nextPath: string | undefined,
  role: UserRole
): string {
  const defaultPath = role === "dosen" ? "/dosen" : "/mahasiswa";
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return defaultPath;
  }
  const hasAllowedPrefix = (prefix: string) =>
    nextPath === prefix ||
    nextPath.startsWith(`${prefix}/`) ||
    nextPath.startsWith(`${prefix}?`);

  if (role === "dosen" && hasAllowedPrefix("/dosen")) {
    return nextPath;
  }
  if (role === "mahasiswa" && hasAllowedPrefix("/mahasiswa")) {
    return nextPath;
  }
  return defaultPath;
}

function translateAuthError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi tidak sesuai. Periksa kembali kredensial akun Anda.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email Anda belum terkonfirmasi. Buka tautan verifikasi yang dikirim ke kotak masuk Anda.";
  }
  if (
    lower.includes("already registered") ||
    lower.includes("already been registered") ||
    lower.includes("user already exists")
  ) {
    return "Alamat email ini sudah terdaftar. Silakan pindah ke tab Masuk.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Terlalu banyak percobaan dalam waktu singkat. Coba lagi beberapa saat.";
  }
  if (lower.includes("password")) {
    return "Kata sandi tidak memenuhi syarat keamanan minimal.";
  }
  return `Terjadi kendala autentikasi: ${rawMessage}`;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message:
        "Supabase belum terhubung. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local lalu jalankan npm run seed:dummy.",
    };
  }

  const parsed = LoginFormSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    nextPath: String(formData.get("nextPath") ?? ""),
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Periksa kembali email dan kata sandi Anda.",
      fieldErrors: {
        email: flat.email?.[0],
        password: flat.password?.[0],
      },
    };
  }

  const supabase = await createServerSupabaseClient();
  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      status: "error",
      message: translateAuthError(error?.message ?? "Gagal masuk ke akun."),
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  const role: UserRole = profile?.role === "dosen" ? "dosen" : "mahasiswa";

  redirect(sanitizeNextPath(parsed.data.nextPath, role));
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message:
        "Supabase belum terhubung. Lengkapi kredensial Supabase di .env.local dan jalankan supabase/setup_all.sql terlebih dahulu.",
    };
  }

  const allowDevEmails = isAllowDevEmailsEnabled();
  const rawDevRole = String(formData.get("devRole") ?? "").trim();
  const useDevRoleOverride =
    allowDevEmails &&
    String(formData.get("useDevRoleOverride") ?? "") === "true";

  const parsed = RegisterFormSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    nimNip: String(formData.get("nimNip") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    devRole:
      allowDevEmails &&
      (rawDevRole === "mahasiswa" ||
        rawDevRole === "dosen" ||
        rawDevRole === "dosen_prodi_admin")
        ? (rawDevRole as DevPrototypeRole)
        : undefined,
    useDevRoleOverride,
    nextPath: String(formData.get("nextPath") ?? ""),
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Beberapa kolom pendaftaran belum valid. Mohon periksa kembali.",
      fieldErrors: {
        fullName: flat.fullName?.[0],
        nimNip: flat.nimNip?.[0],
        email: flat.email?.[0],
        password: flat.password?.[0],
      },
    };
  }

  const initialProdiAdminEmails = getInitialProdiAdminEmails();
  const detection = detectIteraRoleFromEmail(parsed.data.email, {
    allowDevEmails,
    devRole: parsed.data.devRole,
    useDevRoleOverride,
    initialProdiAdminEmails,
  });

  if (!detection.isValid || !detection.role) {
    return {
      status: "error",
      message: detection.helperMessage,
      fieldErrors: {
        email: detection.helperMessage,
      },
    };
  }

  const normalizedEmail = detection.normalizedEmail;
  const trimmedFullName = parsed.data.fullName.trim();
  const trimmedNimNip = parsed.data.nimNip.trim();
  const assignedRole = detection.role;
  const assignedProdiAdmin =
    assignedRole === "dosen" ? detection.isProdiAdmin : false;

  // Pre-validate uniqueness of NIM/NIP & email when Service Role is available
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();

    const { data: existingNim } = await admin
      .from("profiles")
      .select("id")
      .eq("nim_nip", trimmedNimNip)
      .maybeSingle();

    if (existingNim) {
      return {
        status: "error",
        message: "NIM / NIP tersebut sudah terdaftar pada akun lain.",
        fieldErrors: {
          nimNip: "NIM / NIP sudah digunakan.",
        },
      };
    }

    const { data: existingEmail } = await admin
      .from("profiles")
      .select("id")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (existingEmail) {
      return {
        status: "error",
        message: "Alamat email tersebut sudah terdaftar. Silakan masuk.",
        fieldErrors: {
          email: "Email sudah terdaftar.",
        },
      };
    }

    // In local prototype mode, auto-confirm the account via Admin API so dev test emails
    // (such as admin.dev@localhost.test) can sign in immediately without SMTP verification.
    if (allowDevEmails) {
      const { data: created, error: createErr } =
        await admin.auth.admin.createUser({
          email: normalizedEmail,
          password: parsed.data.password,
          email_confirm: true,
          app_metadata: {
            role: assignedRole,
            is_prodi_admin: assignedProdiAdmin,
          },
          user_metadata: {
            full_name: trimmedFullName,
            nim_nip: trimmedNimNip,
          },
        });

      if (createErr) {
        return {
          status: "error",
          message: translateAuthError(createErr.message),
        };
      }

      if (created.user?.id) {
        await admin.from("profiles").upsert(
          {
            id: created.user.id,
            full_name: trimmedFullName,
            nim_nip: trimmedNimNip,
            email: normalizedEmail,
            role: assignedRole,
            is_prodi_admin: assignedProdiAdmin,
          },
          { onConflict: "id" }
        );
      }

      const supabase = await createServerSupabaseClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password: parsed.data.password,
      });

      if (signInErr) {
        return {
          status: "success",
          message:
            "Akun prototipe berhasil dibuat! Silakan masuk menggunakan email dan kata sandi Anda.",
        };
      }

      redirect(sanitizeNextPath(parsed.data.nextPath, assignedRole));
    }
  }

  // Standard Supabase signUp flow (Production ITERA domains or when Service Role key is absent)
  // Jangan kirim role/is_prodi_admin melalui user_metadata yang dapat dimodifikasi klien.
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${getAppUrl()}/auth/callback`,
      data: {
        full_name: trimmedFullName,
        nim_nip: trimmedNimNip,
      },
    },
  });

  if (error) {
    return {
      status: "error",
      message: translateAuthError(error.message),
    };
  }

  // Jika email dosen termasuk daftar INITIAL_PRODI_ADMIN_EMAILS di server,
  // tetapkan hak is_prodi_admin secara eksklusif via Service Role (app_metadata + profiles).
  if (
    assignedProdiAdmin &&
    isSupabaseAdminConfigured() &&
    data.user?.id &&
    (data.user.identities?.length ?? 0) > 0
  ) {
    const admin = createAdminSupabaseClient();
    await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: {
        role: assignedRole,
        is_prodi_admin: true,
      },
    });
    await admin
      .from("profiles")
      .update({
        role: assignedRole,
        is_prodi_admin: true,
      })
      .eq("id", data.user.id);
  }

  if (data.session) {
    redirect(sanitizeNextPath(parsed.data.nextPath, assignedRole));
  }

  return {
    status: "success",
    message:
      "Akun IEE ITERA berhasil dibuat! Silakan periksa kotak masuk email kampus Anda untuk verifikasi sebelum masuk.",
  };
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
