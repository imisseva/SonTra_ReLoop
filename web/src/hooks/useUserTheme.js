import { useCallback, useEffect, useState } from "react";

export const USER_THEME_STORAGE_KEY = "sr_user_theme";

/**
 * Reads the persisted customer portal theme ("light" | "dark"), defaulting to "light".
 */
export function readStoredUserTheme() {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(USER_THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

/**
 * Persists the customer portal theme to localStorage safely.
 */
export function persistUserTheme(theme) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(USER_THEME_STORAGE_KEY, theme === "dark" ? "dark" : "light");
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

/**
 * Manages light/dark mode state scoped to the customer dashboard portal.
 */
export function useUserTheme() {
  const [theme, setTheme] = useState(readStoredUserTheme);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      persistUserTheme(next);
      return next;
    });
  }, []);

  useEffect(() => {
    persistUserTheme(theme);
    const root = typeof document !== "undefined" ? document.documentElement : null;
    if (!root || typeof root.setAttribute !== "function") return undefined;
    root.setAttribute("data-sr-theme", theme);
    return () => {
      if (typeof root.removeAttribute === "function") {
        root.removeAttribute("data-sr-theme");
      }
    };
  }, [theme]);

  return {
    theme,
    isDark: theme === "dark",
    setTheme,
    toggleTheme,
  };
}
