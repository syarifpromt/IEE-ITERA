/**
 * IEE ITERA — Shared Security Input & Storage Path Validators
 * Mencegah path traversal pada Supabase Storage serta skema URL berbahaya (Stored XSS).
 */

const ENCODED_TRAVERSAL_PATTERN = /%2e|%2f|%5c/i;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

/**
 * Memvalidasi path objek PDF di Supabase Storage agar bebas path traversal,
 * backslash, segmen "." / "..", null byte, dan sesuai prefix wajib bila diberikan.
 */
export function isSafePdfStoragePath(
  rawPath: string,
  requiredPrefix?: string
): boolean {
  if (typeof rawPath !== "string") return false;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (CONTROL_CHAR_PATTERN.test(trimmed)) return false;
  if (trimmed.startsWith("/") || trimmed.includes("\\")) return false;
  if (trimmed.includes("//") || ENCODED_TRAVERSAL_PATTERN.test(trimmed)) {
    return false;
  }

  const segments = trimmed.split("/");
  if (segments.some((seg) => seg.length === 0 || seg === "." || seg === "..")) {
    return false;
  }

  if (!trimmed.toLowerCase().endsWith(".pdf")) {
    return false;
  }

  if (requiredPrefix) {
    if (!trimmed.startsWith(requiredPrefix)) return false;
    if (trimmed.length <= requiredPrefix.length) return false;
  }

  return true;
}

/**
 * Memvalidasi URL dokumen publik agar hanya mengizinkan https://, http://,
 * atau jalur lokal /samples/... (menolak javascript:, data:, vbscript:, dll.).
 */
export function isSafeDocumentUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (CONTROL_CHAR_PATTERN.test(trimmed) || /\s/.test(trimmed)) return false;

  if (trimmed.startsWith("/samples/")) {
    if (
      trimmed.includes("..") ||
      trimmed.includes("\\") ||
      trimmed.includes("//") ||
      ENCODED_TRAVERSAL_PATTERN.test(trimmed)
    ) {
      return false;
    }
    return trimmed.toLowerCase().endsWith(".pdf");
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Mengembalikan URL dokumen yang aman untuk atribut href/src, atau "#" bila tidak valid.
 */
export function sanitizeDocumentUrl(rawUrl: string): string {
  return isSafeDocumentUrl(rawUrl) ? rawUrl.trim() : "#";
}
