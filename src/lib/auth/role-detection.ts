import { z } from "zod";
import type { DevPrototypeRole, UserRole } from "@/types/database";

export type EmailDomainKind =
  | "empty"
  | "invalid_format"
  | "student_itera"
  | "dosen_itera"
  | "external";

export interface EmailRoleDetectionResult {
  normalizedEmail: string;
  domainKind: EmailDomainKind;
  isValid: boolean;
  role: UserRole | null;
  isProdiAdmin: boolean;
  label: string;
  helperMessage: string;
}

export interface DetectEmailRoleOptions {
  allowDevEmails: boolean;
  devRole?: DevPrototypeRole;
  useDevRoleOverride?: boolean;
  initialProdiAdminEmails?: string[];
}

const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function classifyIteraEmailDomain(email: string): {
  normalizedEmail: string;
  domainKind: EmailDomainKind;
} {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    return { normalizedEmail, domainKind: "empty" };
  }

  if (!BASIC_EMAIL_REGEX.test(normalizedEmail)) {
    return { normalizedEmail, domainKind: "invalid_format" };
  }

  const atIndex = normalizedEmail.lastIndexOf("@");
  const domain = normalizedEmail.slice(atIndex + 1);

  if (domain === "student.itera.ac.id") {
    return { normalizedEmail, domainKind: "student_itera" };
  }

  if (domain === "itera.ac.id" || domain.endsWith(".itera.ac.id")) {
    return { normalizedEmail, domainKind: "dosen_itera" };
  }

  return { normalizedEmail, domainKind: "external" };
}

export function mapDevRoleToProfile(devRole: DevPrototypeRole): {
  role: UserRole;
  isProdiAdmin: boolean;
  label: string;
} {
  switch (devRole) {
    case "dosen_prodi_admin":
      return {
        role: "dosen",
        isProdiAdmin: true,
        label: "Dosen Pengelola Prodi (Mode Uji Coba)",
      };
    case "dosen":
      return {
        role: "dosen",
        isProdiAdmin: false,
        label: "Dosen ITERA (Mode Uji Coba)",
      };
    case "mahasiswa":
    default:
      return {
        role: "mahasiswa",
        isProdiAdmin: false,
        label: "Mahasiswa Teknik Industri (Mode Uji Coba)",
      };
  }
}

export function detectIteraRoleFromEmail(
  email: string,
  options: DetectEmailRoleOptions
): EmailRoleDetectionResult {
  const { normalizedEmail, domainKind } = classifyIteraEmailDomain(email);
  const adminSet = new Set(
    (options.initialProdiAdminEmails ?? []).map((item) =>
      item.trim().toLowerCase()
    )
  );
  const isInitialAdmin = adminSet.has(normalizedEmail);

  if (domainKind === "empty") {
    return {
      normalizedEmail,
      domainKind,
      isValid: false,
      role: null,
      isProdiAdmin: false,
      label: "Menunggu input email kampus ITERA",
      helperMessage:
        "Masukkan email @student.itera.ac.id (Mahasiswa) atau @itera.ac.id (Dosen).",
    };
  }

  if (domainKind === "invalid_format") {
    return {
      normalizedEmail,
      domainKind,
      isValid: false,
      role: null,
      isProdiAdmin: false,
      label: "Format email belum valid",
      helperMessage: "Periksa kembali penulisan alamat email Anda.",
    };
  }

  // In prototype mode, an explicit role override allows testing any role cleanly
  if (
    options.allowDevEmails &&
    options.useDevRoleOverride &&
    options.devRole
  ) {
    const mapped = mapDevRoleToProfile(options.devRole);
    const elevatedAdmin =
      mapped.role === "dosen" && (mapped.isProdiAdmin || isInitialAdmin);

    return {
      normalizedEmail,
      domainKind,
      isValid: true,
      role: mapped.role,
      isProdiAdmin: elevatedAdmin,
      label: elevatedAdmin
        ? "Dosen Pengelola Prodi (Mode Uji Coba)"
        : mapped.label,
      helperMessage:
        "Mode prototipe lokal aktif: peran mengikuti pilihan uji coba Anda.",
    };
  }

  if (domainKind === "student_itera") {
    return {
      normalizedEmail,
      domainKind,
      isValid: true,
      role: "mahasiswa",
      isProdiAdmin: false,
      label: "Terdeteksi: Mahasiswa Teknik Industri",
      helperMessage: "Domain resmi mahasiswa ITERA terverifikasi.",
    };
  }

  if (domainKind === "dosen_itera") {
    return {
      normalizedEmail,
      domainKind,
      isValid: true,
      role: "dosen",
      isProdiAdmin: isInitialAdmin,
      label: isInitialAdmin
        ? "Terdeteksi: Dosen Pengelola Prodi TI ITERA"
        : "Terdeteksi: Dosen ITERA",
      helperMessage: isInitialAdmin
        ? "Email terdaftar pada daftar Pengelola Prodi TI ITERA."
        : "Domain resmi dosen/institusi ITERA terverifikasi.",
    };
  }

  // External / non-ITERA email
  if (options.allowDevEmails) {
    const selectedRole: DevPrototypeRole = isInitialAdmin
      ? "dosen_prodi_admin"
      : options.devRole ?? "mahasiswa";
    const mapped = mapDevRoleToProfile(selectedRole);

    return {
      normalizedEmail,
      domainKind,
      isValid: true,
      role: mapped.role,
      isProdiAdmin: mapped.isProdiAdmin || (mapped.role === "dosen" && isInitialAdmin),
      label: mapped.label,
      helperMessage:
        "Email non-ITERA diizinkan karena ALLOW_DEV_EMAILS aktif. Pilih peran uji coba di bawah.",
    };
  }

  return {
    normalizedEmail,
    domainKind,
    isValid: false,
    role: null,
    isProdiAdmin: false,
    label: "Domain bukan email resmi ITERA",
    helperMessage:
      "Gunakan email resmi kampus @student.itera.ac.id (Mahasiswa) atau @itera.ac.id (Dosen).",
  };
}

export const LoginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .email("Format alamat email tidak valid."),
  password: z
    .string()
    .min(6, "Kata sandi minimal 6 karakter."),
  nextPath: z.string().optional(),
});

export const RegisterFormSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Nama lengkap minimal 3 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  nimNip: z
    .string()
    .trim()
    .min(5, "NIM / NIP minimal 5 karakter.")
    .max(30, "NIM / NIP maksimal 30 karakter.")
    .regex(
      /^[A-Za-z0-9.\-_/\s]+$/,
      "NIM / NIP hanya boleh berisi huruf, angka, titik, atau tanda hubung."
    ),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .email("Format alamat email tidak valid."),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter untuk keamanan akun."),
  devRole: z
    .enum(["mahasiswa", "dosen", "dosen_prodi_admin"])
    .optional(),
  useDevRoleOverride: z.boolean().optional(),
  nextPath: z.string().optional(),
});
