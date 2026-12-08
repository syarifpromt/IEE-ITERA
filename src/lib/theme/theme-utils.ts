export const THEME_STORAGE_KEY = "iee-theme";

export type ThemeMode = "light" | "dark";

export interface ThemeRippleOrigin {
  x: number;
  y: number;
}

/**
 * Menormalkan nilai tema tersimpan. Default selalu "light" sesuai spesifikasi.
 */
export function normalizeStoredTheme(
  raw: string | null | undefined
): ThemeMode {
  return raw === "dark" ? "dark" : "light";
}

/**
 * Membatasi progres geseran kapsul ke rentang [0, 1].
 * 0 = Light Mode (Matahari / Siang), 1 = Dark Mode (Bulan / Malam).
 */
export function clampUnitProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Menentukan target tema saat tombol bulat kapsul dilepas setelah digeser.
 */
export function resolveDragTargetTheme(progress: number): ThemeMode {
  return clampUnitProgress(progress) >= 0.5 ? "dark" : "light";
}

/**
 * Menghitung jari-jari lingkaran maksimum dari titik pusat tombol bulat (x, y)
 * ke sudut terjauh viewport agar Circular Ripple menutup seluruh layar secara mulus.
 */
export function computeRippleMaxRadius(
  originX: number,
  originY: number,
  viewportWidth: number,
  viewportHeight: number
): number {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const maxDx = Math.max(originX, safeW - originX);
  const maxDy = Math.max(originY, safeH - originY);
  return Math.ceil(Math.hypot(maxDx, maxDy));
}
