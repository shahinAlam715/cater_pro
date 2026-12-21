"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { useAuth } from "@/components/auth/auth-provider";
import { Logo } from "@/components/brand/logo";

const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Catering Services", href: "/#packages" },
  { label: "About Us", href: "/#why-choose" },
  { label: "Contact", href: "/#contact" },
] as const;

const linkClass =
  "font-heading text-[16px] font-semibold text-[#111111] transition-colors hover:text-[#509101]";

const primaryPill =
  "rounded-full bg-[#050505] px-[18px] py-2.5 font-heading text-[14px] font-semibold leading-[1.4] text-white transition-colors hover:bg-[#1f1f1f]";

/** Login/Register pills for guests; name + Dashboard pill for signed-in users. */
function AuthActions({ onNavigate }: { onNavigate?: () => void }) {
  const { status, user } = useAuth();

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
            className="max-w-[150px] truncate font-heading text-[14px] font-semibold leading-[1.4] text-[#111111]"
          >
            {user.name}
          </span>
        ) : null}
        <Link href="/dashboard" onClick={onNavigate} className={primaryPill}>
          Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <Link
        href="/login"
        onClick={onNavigate}
        className="rounded-full border border-[#eaeaea] bg-white px-[18px] py-[9px] font-heading text-[14px] font-semibold leading-[1.4] text-[#050505] transition-colors hover:bg-[#f5f5f5]"
      >
        Login
      </Link>
      <Link href="/register" onClick={onNavigate} className={primaryPill}>
        Register
      </Link>
    </>
  );
}

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#f3f3f3] bg-white">
      <div className="relative mx-auto flex h-[70px] w-full max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
          {NAV_LINKS.map((link) => (
            <Link key={link.label} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
        </nav>

        <Logo className="absolute left-1/2 -translate-x-1/2" />

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2.5 md:flex">
            <AuthActions />
          </div>

          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-full text-[#050505] transition-colors hover:bg-[#f3f3f3] md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-[#f3f3f3] bg-white px-5 py-4 md:hidden">
          <nav className="flex flex-col gap-3" aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className={linkClass}
              >
                {link.label}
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
