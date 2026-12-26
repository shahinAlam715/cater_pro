"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";

import { dictionaries } from "./dictionaries";
import { readLang, setLang, subscribeLang, type Lang } from "./lang";

interface LanguageValue {
  /** Active language. */
  lang: Lang;
  /** Switch language explicitly. */
  setLang: (lang: Lang) => void;
  /** Flip English ⇄ Bangla (for the toggle button). */
  toggleLang: () => void;
  /** Translate a key: current language → English fallback → the key itself. */
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageValue | null>(null);

/**
 * Provides the active language to the whole app.
 *
 * The language comes from `useSyncExternalStore`: the server snapshot is
 * always `"en"` so SSR markup and the first client render agree (no
 * hydration mismatch), then React picks up the persisted/browser choice
 * immediately after hydration.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribeLang, readLang, () => "en" as Lang);

  // Keep the document language in sync so screen readers, browser translation
  // and the Bangla font fallback (`html[lang="bn"]` in globals.css) work.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageValue>(
    () => ({
      lang,
      setLang,
      toggleLang: () => setLang(lang === "en" ? "bn" : "en"),
      t: (key: string) => dictionaries[lang][key] ?? dictionaries.en[key] ?? key,
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Access the active language + translator. Must be used under `LanguageProvider`. */
export function useLanguage(): LanguageValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within <LanguageProvider>");
  return ctx;
}
