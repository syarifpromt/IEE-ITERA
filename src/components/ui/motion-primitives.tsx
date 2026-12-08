"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

function formatDisplayScore(num: number, maxDecimals: number): string {
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(num * factor) / factor;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(maxDecimals).replace(/\.?0+$/, "");
}

export interface AnimatedScoreProps {
  value: number;
  durationMs?: number;
  maxDecimals?: number;
  animateOnMount?: boolean;
  className?: string;
}

/**
 * Menginterpolasi angka skor secara halus (60fps, tabular-nums) saat nilai berubah
 * atau saat rapor nilai baru dibuka. Menghormati prefers-reduced-motion.
 */
export function AnimatedScore({
  value,
  durationMs = 320,
  maxDecimals = 2,
  animateOnMount = false,
  className,
}: AnimatedScoreProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = React.useState<number>(safeTarget);
  const previousRef = React.useRef<number>(safeTarget);
  const mountedRef = React.useRef<boolean>(false);

  React.useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const isFirstRun = !mountedRef.current;
    mountedRef.current = true;

    const from = isFirstRun
      ? animateOnMount
        ? 0
        : safeTarget
      : previousRef.current;
    const to = safeTarget;

    if (prefersReduced || from === to || durationMs <= 0) {
      previousRef.current = to;
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplayValue(current);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        previousRef.current = to;
        setDisplayValue(to);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      previousRef.current = to;
    };
  }, [safeTarget, durationMs, animateOnMount]);

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {formatDisplayScore(displayValue, maxDecimals)}
    </span>
  );
}

export interface AnimatedProgressBarProps {
  value: number;
  max: number;
  tone?: "cobalt" | "emerald" | "gold" | "auto";
  className?: string;
  barClassName?: string;
}

/**
 * Progress bar proporsional terakselerasi GPU (transform: scaleX) untuk
 * menampilkan rasio pencapaian poin soal atau progres validasi secara halus.
 */
export function AnimatedProgressBar({
  value,
  max,
  tone = "auto",
  className,
  barClassName,
}: AnimatedProgressBarProps) {
  const ratio =
    max > 0 ? Math.max(0, Math.min(1, Number(value || 0) / Number(max))) : 0;
  const [mountedRatio, setMountedRatio] = React.useState<number>(ratio);

  React.useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setMountedRatio(ratio);
    });
    return () => window.cancelAnimationFrame(id);
  }, [ratio]);

  const resolvedColor =
    tone === "emerald"
      ? "bg-[#059669] dark:bg-[#10B981]"
      : tone === "gold"
        ? "bg-[#C9A236] dark:bg-[#EAB308]"
        : tone === "cobalt"
          ? "bg-[#0B5AA2] dark:bg-[#38BDF8]"
          : ratio >= 0.85
            ? "bg-[#059669] dark:bg-[#10B981]"
            : ratio >= 0.6
              ? "bg-[#0B5AA2] dark:bg-[#38BDF8]"
              : "bg-[#C9A236] dark:bg-[#EAB308]";

  return (
    <div
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F7] dark:bg-[#1E293B]",
        className
      )}
      aria-hidden="true"
    >
      <div
        className={cn(
          "h-full w-full origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
          resolvedColor,
          barClassName
        )}
        style={{ transform: `scaleX(${mountedRatio})` }}
      />
    </div>
  );
}

export interface ShimmerBarProps {
  className?: string;
}

/**
 * Indikator loading shimmer berjalan yang halus untuk proses unggah berkas
 * maupun analisis AI 9Router.
 */
export function ShimmerBar({ className }: ShimmerBarProps) {
  return (
    <div
      className={cn(
        "relative h-1.5 w-full overflow-hidden rounded-full bg-[#EAF4FB] dark:bg-[#0F2942]",
        className
      )}
      aria-hidden="true"
    >
      <div className="animate-iee-shimmer absolute inset-y-0 left-0 w-2/5 rounded-full bg-gradient-to-r from-transparent via-[#0B5AA2] dark:via-[#38BDF8] to-transparent" />
    </div>
  );
}
