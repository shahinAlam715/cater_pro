"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

/** Always-true server snapshot: during SSR/first paint we have not mounted yet. */
const subscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

/**
 * Light ⇄ dark theme switch (persisted by next-themes in localStorage).
 *
 * `useSyncExternalStore` serves the mount check (false on the server, true on
 * the client), so the icon markup matches the server render and never
 * hydration-mismatches — the theme itself is applied to <html> by next-themes
 * before paint (no flash).
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, getClientMounted, getServerMounted);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-3 ${className}`}
    >
      {isDark ? (
        <Sun className="size-5" aria-hidden="true" />
      ) : (
        <Moon className="size-5" aria-hidden="true" />
      )}
    </button>
  );
}
