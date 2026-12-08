import assert from "node:assert/strict";
import test from "node:test";
import {
  clampUnitProgress,
  computeRippleMaxRadius,
  normalizeStoredTheme,
  resolveDragTargetTheme,
} from "./theme-utils.ts";

test("normalizeStoredTheme menggunakan default light dan hanya menerima dark secara eksplisit", () => {
  assert.equal(normalizeStoredTheme(null), "light");
  assert.equal(normalizeStoredTheme(undefined), "light");
  assert.equal(normalizeStoredTheme(""), "light");
  assert.equal(normalizeStoredTheme("system"), "light");
  assert.equal(normalizeStoredTheme("light"), "light");
  assert.equal(normalizeStoredTheme("dark"), "dark");
});

test("clampUnitProgress & resolveDragTargetTheme menentukan snap Matahari (light) vs Bulan (dark)", () => {
  assert.equal(clampUnitProgress(-0.4), 0);
  assert.equal(clampUnitProgress(1.8), 1);
  assert.equal(clampUnitProgress(Number.NaN), 0);

  assert.equal(resolveDragTargetTheme(0), "light");
  assert.equal(resolveDragTargetTheme(0.49), "light");
  assert.equal(resolveDragTargetTheme(0.5), "dark");
  assert.equal(resolveDragTargetTheme(1), "dark");
});

test("computeRippleMaxRadius menghitung jarak Euclidean ke sudut terjauh di desktop dan mobile", () => {
  // Klik dari pojok kanan atas navbar desktop 1280x720 -> jarak ke pojok kiri bawah
  const desktopRadius = computeRippleMaxRadius(1200, 34, 1280, 720);
  assert.equal(desktopRadius, Math.ceil(Math.hypot(1200, 686)));

  // Klik dari topbar mobile 360x800
  const mobileRadius = computeRippleMaxRadius(310, 28, 360, 800);
  assert.equal(mobileRadius, Math.ceil(Math.hypot(310, 772)));
});
