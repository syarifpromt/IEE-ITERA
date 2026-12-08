"use client";

import * as React from "react";
import {
  THEME_STORAGE_KEY,
  computeRippleMaxRadius,
  normalizeStoredTheme,
  type ThemeMode,
  type ThemeRippleOrigin,
} from "@/lib/theme/theme-utils";

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

export interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  setTheme: (next: ThemeMode, origin?: ThemeRippleOrigin) => void;
  toggleTheme: (origin?: ThemeRippleOrigin) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

const themeListeners = new Set<() => void>();

function emitThemeChange() {
  for (const listener of themeListeners) {
    listener();
  }
}

function subscribeThemeStore(listener: () => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

function getClientThemeSnapshot(): ThemeMode {
  if (typeof document === "undefined") return "light";
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getServerThemeSnapshot(): ThemeMode {
  return "light";
}

function applyThemeToDocument(next: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (next === "dark") {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", next === "dark" ? "#0B1120" : "#0B5AA2");
  }
}

/**
 * Skrip inline sinkron di <head> untuk mencegah kilatan putih (FOUC) ketika
 * pengguna me-reload halaman dalam keadaan Dark Mode. Default tetap Light Mode.
 */
export function ThemeInitScript() {
  const inlineCode = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=document.documentElement;if(t==="dark"){d.classList.add("dark");d.style.colorScheme="dark";}else{d.classList.remove("dark");d.style.colorScheme="light";}}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: inlineCode }} />;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = React.useSyncExternalStore(
    subscribeThemeStore,
    getClientThemeSnapshot,
    getServerThemeSnapshot
  );

  // Sync across multiple open tabs
  React.useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next = normalizeStoredTheme(event.newValue);
      applyThemeToDocument(next);
      emitThemeChange();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = React.useCallback(
    (next: ThemeMode, origin?: ThemeRippleOrigin) => {
      if (typeof window === "undefined" || typeof document === "undefined") {
        return;
      }

      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota / private browsing restrictions
      }

      const current = getClientThemeSnapshot();
      if (current === next) {
        applyThemeToDocument(next);
        emitThemeChange();
        return;
      }

      const root = document.documentElement;
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      const docWithVt = document as DocumentWithViewTransition;

      if (
        !prefersReducedMotion &&
        typeof docWithVt.startViewTransition === "function"
      ) {
        const originX = origin?.x ?? Math.round(window.innerWidth / 2);
        const originY = origin?.y ?? 28;
        const maxRadius = computeRippleMaxRadius(
          originX,
          originY,
          window.innerWidth,
          window.innerHeight
        );

        root.style.setProperty("--theme-ripple-x", `${Math.round(originX)}px`);
        root.style.setProperty("--theme-ripple-y", `${Math.round(originY)}px`);
        root.style.setProperty("--theme-ripple-r", `${maxRadius}px`);
        root.classList.add("iee-theme-vt");

        try {
          const transition = docWithVt.startViewTransition(() => {
            applyThemeToDocument(next);
            emitThemeChange();
          });
          transition.finished.finally(() => {
            root.classList.remove("iee-theme-vt");
          });
          return;
        } catch {
          root.classList.remove("iee-theme-vt");
        }
      }

      if (!prefersReducedMotion) {
        root.classList.add("iee-theme-crossfade");
        applyThemeToDocument(next);
        emitThemeChange();
        window.setTimeout(() => {
          root.classList.remove("iee-theme-crossfade");
        }, 310);
        return;
      }

      applyThemeToDocument(next);
      emitThemeChange();
    },
    []
  );

  const toggleTheme = React.useCallback(
    (origin?: ThemeRippleOrigin) => {
      const current = getClientThemeSnapshot();
      setTheme(current === "dark" ? "light" : "dark", origin);
    },
    [setTheme]
  );

  const value = React.useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === "dark",
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: "light",
      isDark: false,
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }
  return ctx;
}
