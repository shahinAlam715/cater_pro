/**
 * Language store for English ⇄ Bangla switching.
 *
 * Deliberately framework-agnostic (plain module + DOM events) so it can back a
 * `useSyncExternalStore` in the provider: the server snapshot is always `"en"`
 * (matches the SSR markup, no hydration mismatch) and the client snapshot is
 * the persisted choice — React re-renders right after hydration if they differ.
 *
 * Persistence: `localStorage["caterpro-lang"]`; first visit falls back to the
 * browser language (`bn*` → Bangla, else English).
 */

export type Lang = "en" | "bn";

export const LANGS: readonly Lang[] = ["en", "bn"] as const;

const STORAGE_KEY = "caterpro-lang";
const CHANGE_EVENT = "caterpro-lang-change";

function isLang(value: unknown): value is Lang {
  return value === "en" || value === "bn";
}

/** Current language: stored preference, else browser language, else English. */
export function readLang(): Lang {
  if (typeof window === "undefined") return "en";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // Private mode / storage disabled — fall through to the browser language.
  }
  const nav = window.navigator.language?.toLowerCase() ?? "";
  return nav.startsWith("bn") ? "bn" : "en";
}

/** Subscribe to language changes (same tab + cross-tab `storage` events). */
export function subscribeLang(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Persist + broadcast a language change. */
export function setLang(lang: Lang): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Storage disabled — the in-memory event still updates this tab.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
