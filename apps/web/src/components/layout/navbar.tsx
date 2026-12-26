"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useAuth } from "@/components/auth/auth-provider";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/language/language-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { useLanguage } from "@/lib/i18n/language-provider";

const NAV_LINKS = [
  { labelKey: "site.nav.home", href: "/" },
  { labelKey: "site.nav.services", href: "/#packages" },
  { labelKey: "site.nav.about", href: "/#why-choose" },
  { labelKey: "site.nav.contact", href: "/#contact" },
] as const;

const linkClass =
  "font-heading text-[16px] font-semibold text-ink transition-colors hover:text-[#509101]";

// bg-ink/text-background flip together: black pill + white text in light
// mode, white pill + near-black text in dark mode.
const primaryPill =
  "rounded-full bg-ink px-[18px] py-2.5 font-heading text-[14px] font-semibold leading-[1.4] text-background transition-colors hover:bg-ink-hover";

/** Login/Register pills for guests; name + Dashboard pill for signed-in users. */
function AuthActions({ onNavigate }: { onNavigate?: () => void }) {
  const { status, user } = useAuth();
  const { t } = useLanguage();

  if (status === "loading") {
    // Reserve the final width so the bar does not jump when the session resolves.
    return <span className="inline-block h-10 w-[172px]" aria-hidden="true" />;
  }

  if (status === "authenticated") {
    return (
      <div className="flex items-center gap-2.5">
        {user?.name ? (
          <span
            title={user.name}
            className="max-w-[150px] truncate font-heading text-[14px] font-semibold leading-[1.4] text-ink"
          >
            {user.name}
          </span>
        ) : null}
        <Link href="/dashboard" onClick={onNavigate} className={primaryPill}>
          {t("site.nav.dashboard")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        href="/login"
        onClick={onNavigate}
        className="rounded-full border border-line bg-surface px-[18px] py-[9px] font-heading text-[14px] font-semibold leading-[1.4] text-ink transition-colors hover:bg-surface-hover"
      >
        {t("site.nav.login")}
      </Link>
      <Link href="/register" onClick={onNavigate} className={primaryPill}>
        {t("site.nav.register")}
      </Link>
    </>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface">
      <div className="relative mx-auto flex h-[70px] w-full max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <nav className="hidden items-center gap-6 md:flex" aria-label={t("site.nav.main")}>
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {t(link.labelKey)}
            </Link>
          ))}
        </nav>

        <Logo className="absolute left-1/2 -translate-x-1/2" />

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageToggle />
          <div className="hidden items-center gap-2.5 md:flex">
            <AuthActions />
          </div>

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-3 md:hidden"
            aria-label={open ? t("site.nav.closeMenu") : t("site.nav.openMenu")}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-line bg-surface px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3" aria-label={t("site.nav.mobile")}>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                {t(link.labelKey)}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <AuthActions onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </header>
  );
}
