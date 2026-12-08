"use client";

import * as React from "react";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  clampUnitProgress,
  resolveDragTargetTheme,
  type ThemeMode,
  type ThemeRippleOrigin,
} from "@/lib/theme/theme-utils";
import { cn } from "@/lib/utils";

export interface DayNightThemeSwitchProps {
  size?: "sm" | "md";
  className?: string;
}

const CAPSULE_METRICS = {
  sm: {
    trackW: 46,
    trackH: 23,
    pad: 2.5,
    knob: 18,
    travel: 23, // 46 - 5 - 18
    trackClass: "h-[23px] w-[46px]",
    knobClass: "h-[18px] w-[18px] top-[2.5px] left-[2.5px]",
    restTranslateClass: "translate-x-0 dark:translate-x-[23px]",
  },
  md: {
    trackW: 54,
    trackH: 27,
    pad: 3,
    knob: 21,
    travel: 27, // 54 - 6 - 21
    trackClass: "h-[27px] w-[54px]",
    knobClass: "h-[21px] w-[21px] top-[3px] left-[3px]",
    restTranslateClass: "translate-x-0 dark:translate-x-[27px]",
  },
} as const;

const CLICK_ROLL_DURATION_MS = 380;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Kapsul interaktif Klik & Geser (Drag/Swipe) dengan animasi gelinding 360°:
 * - Saat diklik atau dilepas, bola Matahari/Bulan menggelinding penuh 360° melintasi
 *   kapsul sambil berubah wujud (Matahari <-> Bulan) dan mengganti latar (Awan <-> Bintang),
 *   lalu begitu mendarat di ujung kapsul langsung memancarkan Circular Ripple Reveal ke seluruh layar.
 */
export function DayNightThemeSwitch({
  size = "md",
  className,
}: DayNightThemeSwitchProps) {
  const { isDark, setTheme } = useTheme();
  const m = CAPSULE_METRICS[size];

  const knobRef = React.useRef<HTMLSpanElement | null>(null);
  const rollRafRef = React.useRef<number | null>(null);
  const clearInlineRafRef = React.useRef<number | null>(null);

  const dragSessionRef = React.useRef<{
    pointerId: number;
    startX: number;
    baseProgress: number;
    moved: boolean;
  } | null>(null);

  // null = resting state (100% CSS dark:* driven -> zero FOUC & zero hydration mismatch)
  // number [0..1] = active live drag OR active 360° rolling click animation
  const [liveProgress, setLiveProgress] = React.useState<number | null>(null);
  const liveProgressRef = React.useRef<number | null>(null);

  const updateLiveProgress = React.useCallback((next: number | null) => {
    liveProgressRef.current = next;
    setLiveProgress(next);
  }, []);

  const cancelActiveAnimations = React.useCallback(() => {
    if (rollRafRef.current !== null) {
      window.cancelAnimationFrame(rollRafRef.current);
      rollRafRef.current = null;
    }
    if (clearInlineRafRef.current !== null) {
      window.cancelAnimationFrame(clearInlineRafRef.current);
      clearInlineRafRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    return () => {
      cancelActiveAnimations();
    };
  }, [cancelActiveAnimations]);

  const getKnobCenterOrigin = React.useCallback(
    (fallbackEvent?: { clientX: number; clientY: number }): ThemeRippleOrigin => {
      const el = knobRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }
      return {
        x: fallbackEvent?.clientX ?? 0,
        y: fallbackEvent?.clientY ?? 28,
      };
    },
    []
  );

  /**
   * Menggelindingkan bola dari posisi fromProgress ke targetTheme (0 atau 1)
   * secara live 60fps di dalam kapsul, lalu tepat saat mendarat memicu
   * Circular Ripple Reveal dari koordinat bola yang baru mendarat.
   */
  const animateRollToTheme = React.useCallback(
    (
      targetTheme: ThemeMode,
      fromProgress: number,
      durationMs: number,
      fallbackOrigin?: { clientX: number; clientY: number }
    ) => {
      cancelActiveAnimations();

      const targetProgress = targetTheme === "dark" ? 1 : 0;
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const distance = Math.abs(targetProgress - fromProgress);
      if (prefersReduced || distance < 0.02 || durationMs <= 0) {
        updateLiveProgress(null);
        setTheme(targetTheme, getKnobCenterOrigin(fallbackOrigin));
        return;
      }

      const effectiveDuration = Math.max(130, Math.round(durationMs * distance));
      const startTime = performance.now();
      updateLiveProgress(fromProgress);

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const rawT = Math.min(1, elapsed / effectiveDuration);
        const easedT = easeInOutCubic(rawT);
        const currentP =
          fromProgress + (targetProgress - fromProgress) * easedT;

        updateLiveProgress(currentP);

        if (rawT < 1) {
          rollRafRef.current = window.requestAnimationFrame(tick);
          return;
        }

        // Pastikan frame pendaratan akhir (p = 0 atau p = 1) terlukis sempurna di layar lebih dulu,
        // lalu pada frame berikutnya baca titik pusat bola & pancarkan Circular Ripple Reveal.
        rollRafRef.current = window.requestAnimationFrame(() => {
          rollRafRef.current = null;
          const landedOrigin = getKnobCenterOrigin(fallbackOrigin);
          setTheme(targetTheme, landedOrigin);

          clearInlineRafRef.current = window.requestAnimationFrame(() => {
            clearInlineRafRef.current = null;
            updateLiveProgress(null);
          });
        });
      };

      rollRafRef.current = window.requestAnimationFrame(tick);
    },
    [cancelActiveAnimations, getKnobCenterOrigin, setTheme, updateLiveProgress]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    cancelActiveAnimations();

    const baseProgress =
      liveProgressRef.current !== null
        ? liveProgressRef.current
        : isDark
          ? 1
          : 0;

    dragSessionRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      baseProgress,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    const dx = event.clientX - session.startX;
    if (!session.moved && Math.abs(dx) < 3) return;

    session.moved = true;
    const nextProgress = clampUnitProgress(
      session.baseProgress + dx / m.travel
    );
    updateLiveProgress(nextProgress);
  };

  const finishPointerInteraction = (
    event: React.PointerEvent<HTMLButtonElement>,
    cancelled: boolean
  ) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore
    }

    const wasDragged = session.moved;
    const currentP =
      liveProgressRef.current !== null
        ? liveProgressRef.current
        : clampUnitProgress(
            session.baseProgress + (event.clientX - session.startX) / m.travel
          );

    dragSessionRef.current = null;

    if (cancelled) {
      updateLiveProgress(null);
      return;
    }

    const fallbackOrigin = { clientX: event.clientX, clientY: event.clientY };

    if (!wasDragged) {
      const startP = liveProgressRef.current ?? (isDark ? 1 : 0);
      const nextTheme: ThemeMode = startP >= 0.5 ? "light" : "dark";
      animateRollToTheme(
        nextTheme,
        startP,
        CLICK_ROLL_DURATION_MS,
        fallbackOrigin
      );
      return;
    }

    const targetTheme = resolveDragTargetTheme(currentP);
    animateRollToTheme(targetTheme, currentP, 280, fallbackOrigin);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const currentP = liveProgressRef.current ?? (isDark ? 1 : 0);
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      const nextTheme: ThemeMode = currentP >= 0.5 ? "light" : "dark";
      animateRollToTheme(nextTheme, currentP, CLICK_ROLL_DURATION_MS);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      animateRollToTheme("dark", currentP, CLICK_ROLL_DURATION_MS);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      animateRollToTheme("light", currentP, CLICK_ROLL_DURATION_MS);
    }
  };

  const isAnimatingOrDragging = liveProgress !== null;
  const p = liveProgress ?? (isDark ? 1 : 0);
  // Kurva busur momentum di tengah lintasan (0 di ujung, 1.0 tepat di tengah gelindingan)
  const midRollArc = isAnimatingOrDragging ? Math.sin(p * Math.PI) : 0;
  // Sudut gelinding penuh 360 derajat searah gerak bola (0deg <-> 360deg)
  const rollAngleDeg = p * 360;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={
        isDark
          ? "Mode malam aktif — klik atau geser ke mode siang"
          : "Mode siang aktif — klik atau geser ke mode malam"
      }
      title={
        isDark
          ? "Mode Malam (Klik atau geser ke Siang)"
          : "Mode Siang (Klik atau geser ke Malam)"
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointerInteraction(e, false)}
      onPointerCancel={(e) => finishPointerInteraction(e, true)}
      onKeyDown={handleKeyDown}
      className={cn(
        "group/theme relative inline-flex min-h-[36px] shrink-0 cursor-grab items-center justify-center select-none touch-none focus-visible:outline-none active:cursor-grabbing",
        className
      )}
    >
      {/* Capsule Pill Track — Harmonized with IEE ITERA Stitch Cerulean & Deep Slate-Navy */}
      <span
        className={cn(
          "relative block overflow-hidden rounded-full ring-1 ring-inset ring-[#BFD5EB] transition-[box-shadow] duration-200 hover:ring-[#3288C8]/65 dark:ring-[#243E5C] dark:hover:ring-[#38BDF8]/55 shadow-[inset_0_1px_2px_rgba(11,90,162,0.10)] dark:shadow-[inset_0_1px_3px_rgba(2,6,23,0.6)] group-focus-visible/theme:ring-2 group-focus-visible/theme:ring-[#3288C8]",
          m.trackClass
        )}
      >
        {/* 1A. Daytime Backdrop — Stitch Soft Cerulean Sky */}
        <span
          aria-hidden="true"
          style={isAnimatingOrDragging ? { opacity: 1 - p } : undefined}
          className={cn(
            "pointer-events-none absolute inset-0 bg-gradient-to-r from-[#D3E6F7] via-[#E3F0FB] to-[#EEF5FC]",
            !isAnimatingOrDragging && "opacity-100 dark:opacity-0"
          )}
        />

        {/* 1B. Nighttime Backdrop — IEE ITERA Deep Cobalt Slate-Navy */}
        <span
          aria-hidden="true"
          style={isAnimatingOrDragging ? { opacity: p } : undefined}
          className={cn(
            "pointer-events-none absolute inset-0 bg-gradient-to-r from-[#08111F] via-[#0D1F38] to-[#132C4E]",
            !isAnimatingOrDragging && "opacity-0 dark:opacity-100"
          )}
        />

        {/* 2A. Daytime Layered Clouds Scene (Right Side of Capsule, viewBox 54x27) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 54 27"
          fill="none"
          style={
            isAnimatingOrDragging
              ? {
                  opacity: 1 - p,
                  transform: `translate3d(${(p * 4).toFixed(2)}px, ${(p * 11).toFixed(2)}px, 0)`,
                }
              : undefined
          }
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full",
            !isAnimatingOrDragging &&
              "translate-y-0 opacity-100 dark:translate-y-3 dark:opacity-0"
          )}
        >
          <g className="animate-iee-cloud-drift" opacity="0.55">
            <circle cx="33.5" cy="21" r="5.6" fill="#B5D2EE" />
            <circle cx="41.5" cy="19.5" r="7" fill="#B5D2EE" />
            <circle cx="49" cy="21" r="5.6" fill="#B5D2EE" />
          </g>
          <g className="animate-iee-cloud-drift">
            <circle cx="35" cy="22.6" r="5.2" fill="#FFFFFF" />
            <circle cx="42.5" cy="21.2" r="6.2" fill="#FFFFFF" />
            <circle cx="49.5" cy="22" r="5.2" fill="#FFFFFF" />
            <rect
              x="31.5"
              y="7.4"
              width="10"
              height="2.7"
              rx="1.35"
              fill="#FFFFFF"
              fillOpacity="0.92"
            />
            <circle cx="35.4" cy="7.4" r="2" fill="#FFFFFF" fillOpacity="0.94" />
            <circle cx="38.5" cy="7.8" r="1.6" fill="#FFFFFF" fillOpacity="0.92" />
          </g>
        </svg>

        {/* 2B. Nighttime Twinkling Stars Scene (Left Side of Capsule, viewBox 54x27) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 54 27"
          fill="none"
          style={
            isAnimatingOrDragging
              ? {
                  opacity: p,
                  transform: `translate3d(${((1 - p) * -4).toFixed(2)}px, ${((1 - p) * -11).toFixed(2)}px, 0)`,
                }
              : undefined
          }
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full",
            !isAnimatingOrDragging &&
              "-translate-y-3 opacity-0 dark:translate-y-0 dark:opacity-100"
          )}
        >
          <path
            d="M12 6.2L12.85 8.4L15 9.25L12.85 10.1L12 12.3L11.15 10.1L9 9.25L11.15 8.4L12 6.2Z"
            fill="#FACC15"
            className="animate-iee-star-twinkle origin-[12px_9.25px]"
          />
          <path
            d="M21.2 14L21.75 15.45L23.2 16L21.75 16.55L21.2 18L20.65 16.55L19.2 16L20.65 15.45L21.2 14Z"
            fill="#7DD3FC"
            className="animate-iee-star-twinkle-delayed origin-[21.2px_16px]"
          />
          <circle cx="18.5" cy="7.2" r="0.9" fill="#E2E8F0" fillOpacity="0.9" />
          <circle cx="8.8" cy="18" r="0.95" fill="#7DD3FC" fillOpacity="0.85" />
          <circle cx="15.5" cy="20.8" r="0.75" fill="#F8FAFC" fillOpacity="0.75" />
          <circle cx="25.5" cy="8.8" r="0.75" fill="#FDE68A" fillOpacity="0.8" />
        </svg>

        {/* 3. Translating Outer Knob Shell (Carries Smooth Gaussian Soft-Light & 360° Rolling Orb) */}
        <span
          ref={knobRef}
          style={
            isAnimatingOrDragging
              ? {
                  transform: `translate3d(${(p * m.travel).toFixed(2)}px, 0, 0) scale(${(1 + 0.07 * midRollArc).toFixed(3)})`,
                }
              : undefined
          }
          className={cn(
            "absolute flex items-center justify-center rounded-full will-change-transform",
            m.knobClass,
            !isAnimatingOrDragging && m.restTranslateClass
          )}
        >
          {/* 3A. Sun Wide Atmospheric Soft-Light Bloom (closest-side Gaussian decay -> 0% at edge, zero hard ring) */}
          <span
            aria-hidden="true"
            style={
              isAnimatingOrDragging
                ? {
                    opacity: 1 - p,
                    transform: `scale(${(1 + 0.14 * midRollArc).toFixed(3)})`,
                  }
                : undefined
            }
            className={cn(
              "pointer-events-none absolute -inset-[3.5px] rounded-full bg-[radial-gradient(closest-side,rgba(254,243,199,0.55)_0%,rgba(254,240,138,0.38)_58%,rgba(254,240,138,0.18)_76%,rgba(254,249,195,0.05)_90%,rgba(254,249,195,0)_100%)] transition-transform duration-200 group-hover/theme:scale-105",
              !isAnimatingOrDragging && "opacity-100 dark:opacity-0"
            )}
          />

          {/* 3B. Moon Subtle Smooth Soft-Light Aura ("sedikit softlight" — closest-side Gaussian decay) */}
          <span
            aria-hidden="true"
            style={
              isAnimatingOrDragging
                ? {
                    opacity: p,
                    transform: `scale(${(1 + 0.1 * midRollArc).toFixed(3)})`,
                  }
                : undefined
            }
            className={cn(
              "pointer-events-none absolute -inset-[2.5px] rounded-full bg-[radial-gradient(closest-side,rgba(224,242,254,0.5)_0%,rgba(224,242,254,0.38)_64%,rgba(186,230,253,0.2)_78%,rgba(147,197,253,0.07)_90%,rgba(125,211,252,0)_100%)] transition-transform duration-200 group-hover/theme:scale-105",
              !isAnimatingOrDragging && "opacity-0 dark:opacity-100"
            )}
          />

          {/* 4. 360° Rolling Sphere Container (No hard overflow clip on outer softlight rim!) */}
          <span
            aria-hidden="true"
            style={
              isAnimatingOrDragging
                ? {
                    transform: `rotate(${rollAngleDeg.toFixed(1)}deg)`,
                  }
                : undefined
            }
            className="relative h-full w-full rounded-full will-change-transform"
          >
            {/* 4A. SUN — Continuous Multi-Stop Gaussian Orb (Core melts seamlessly into smooth softlight edge) */}
            <span
              style={isAnimatingOrDragging ? { opacity: 1 - p } : undefined}
              className={cn(
                "pointer-events-none absolute -inset-[2.5px] rounded-full bg-[radial-gradient(closest-side,#FFFBEB_0%,#FEF08A_38%,#FACC15_60%,rgba(250,204,21,0.92)_69%,rgba(253,224,71,0.64)_77%,rgba(254,240,138,0.34)_85%,rgba(254,243,199,0.13)_92%,rgba(254,249,195,0.03)_97%,rgba(254,249,195,0)_100%)]",
                !isAnimatingOrDragging && "opacity-100 dark:opacity-0"
              )}
            >
              {/* Off-center 3D warm highlight inside core so 360° rolling motion stays fluid and visible */}
              <span className="absolute inset-[2.5px] rounded-full bg-[radial-gradient(closest-side_at_34%_28%,rgba(255,255,255,0.92)_0%,rgba(255,253,235,0.46)_40%,rgba(255,251,215,0.1)_68%,rgba(255,251,215,0)_92%)]" />
            </span>

            {/* 4B. MOON — Pearlescent Orb with Smooth Feathered Soft-Light Edge & Soft Craters */}
            <span
              style={isAnimatingOrDragging ? { opacity: p } : undefined}
              className={cn(
                "pointer-events-none absolute -inset-[0.5px] flex items-center justify-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_33%_28%,#FFFFFF_0%,#ECF4FC_46%,#9BB8D6_100%)] [-webkit-mask-image:radial-gradient(closest-side,#000_83%,rgba(0,0,0,0.68)_91%,rgba(0,0,0,0.22)_96%,transparent_100%)] [mask-image:radial-gradient(closest-side,#000_83%,rgba(0,0,0,0.68)_91%,rgba(0,0,0,0.22)_96%,transparent_100%)]",
                !isAnimatingOrDragging && "opacity-0 dark:opacity-100"
              )}
            >
              <svg viewBox="0 0 24 24" fill="none" className="h-full w-full">
                {/* Soft Upper-Right Crater */}
                <circle
                  cx="15.1"
                  cy="8.8"
                  r="2.45"
                  fill="#6A89AA"
                  fillOpacity="0.38"
                />
                {/* Soft Medium Lower-Left Crater */}
                <circle
                  cx="8.8"
                  cy="14.3"
                  r="1.8"
                  fill="#6A89AA"
                  fillOpacity="0.32"
                />
                {/* Soft Small Bottom-Right Crater */}
                <circle
                  cx="14.5"
                  cy="16.3"
                  r="1.3"
                  fill="#6A89AA"
                  fillOpacity="0.34"
                />
              </svg>
            </span>
          </span>
        </span>
      </span>
    </button>
  );
}
