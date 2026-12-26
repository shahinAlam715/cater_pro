"use client";

import { useLanguage } from "@/lib/i18n/language-provider";

/**
 * English ⇄ Bangla switch — shows the CURRENT language ("EN" / "বাং") and
 * flips to the other one on click. Paired with `ThemeToggle` in the navbar,
 * the dashboard header and the auth header; the choice persists in
 * localStorage (`caterpro-lang`).
 */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang, toggleLang } = useLanguage();

  return (
    <button
      type="button"
      aria-label={lang === "en" ? "বাংলায় দেখুন" : "View in English"}
      title={lang === "en" ? "বাংলায় দেখুন" : "View in English"}
      onClick={toggleLang}
      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full font-heading text-[13px] font-semibold text-ink transition-colors hover:bg-surface-3 ${className}`}
    >
      {lang === "en" ? "EN" : "বাং"}
    </button>
  );
}
