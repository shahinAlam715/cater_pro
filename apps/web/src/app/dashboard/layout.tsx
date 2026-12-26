"use client";

import { type Role } from "@caterpro/shared";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useAuth } from "@/components/auth/auth-provider";
import { UserAvatar } from "@/components/auth/user-avatar";
import {
  DashboardNavContext,
  type DashboardNavValue,
} from "@/components/dashboard/dashboard-nav";
import { LanguageToggle } from "@/components/language/language-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/lib/i18n/language-provider";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  /** `#view` id — clicking swaps the right-hand panel in place. */
  href: string;
}

/**
 * Sidebar navigation per role — mirrors the menus in the dashboard PDFs
 * (`apps/web/public/* Dashboard.pdf`). Every item switches the dashboard
 * home to that view (tab-style, click-driven; the `#view` in the URL is
 * kept in sync via `history.replaceState` so refreshes restore it).
 */
const NAV: Record<Role, NavItem[]> = {
  customer: [
    { label: "dash.nav.overview", href: "/dashboard#overview" },
    { label: "dash.nav.explore", href: "/dashboard#explore" },
    { label: "dash.nav.mybookings", href: "/dashboard#mybookings" },
    { label: "dash.nav.profile", href: "/dashboard#profile" },
  ],
  manager: [
    { label: "dash.nav.overview", href: "/dashboard#overview" },
    { label: "dash.nav.packages", href: "/dashboard#packages" },
    { label: "dash.nav.requests", href: "/dashboard#requests" },
    { label: "dash.nav.events", href: "/dashboard#events" },
    { label: "dash.nav.payments", href: "/dashboard#payments" },
    { label: "dash.nav.profile", href: "/dashboard#profile" },
  ],
  admin: [
    { label: "dash.nav.overview", href: "/dashboard#overview" },
    { label: "dash.nav.managers", href: "/dashboard#managers" },
    { label: "dash.nav.customers", href: "/dashboard#customers" },
    { label: "dash.nav.packages", href: "/dashboard#packages" },
    { label: "dash.nav.categories", href: "/dashboard#categories" },
    { label: "dash.nav.bookings", href: "/dashboard#bookings" },
    { label: "dash.nav.transactions", href: "/dashboard#transactions" },
    { label: "dash.nav.profile", href: "/dashboard#profile" },
  ],
};

/**
 * Initial view for a fresh mount: deep links like `/dashboard#profile`
 * open straight on that view. Runs during SSR too, where `window` is
 * undefined (the skeleton renders first either way, so hydration matches).
 */
function initialActiveView(): string {
  if (typeof window === "undefined") return "overview";
  return window.location.hash.replace(/^#/, "") || "overview";
}

function DashboardSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex h-14 items-center justify-between border-b px-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-8 w-40" />
      </div>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-5 w-80" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </main>
    </div>
  );
}

/**
 * Authenticated shell for /dashboard/*.
 *
 * Layout (per the dashboard PDFs): left sidebar with the signed-in user's
 * round avatar → username → "Back to home page" (in place of the logo), then
 * the role's navigation; content on the right with the role badge and sign
 * out. On mobile the sidebar collapses to a top block with a horizontal,
 * scrollable nav.
 *
 * The proxy already redirected cookie-less visitors; this is the client-side
 * backstop that also handles expired/revoked sessions (the API rejects them,
 * `loadSession` returns null, and we send the user to /login).
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { status, user, signOut } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [active, setActive] = useState<string>(initialActiveView);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?next=/dashboard");
    }
  }, [status, router]);

  // Sanitize the active id against the role's nav (a stale/manual `#hash`
  // that isn't a view of this role falls back to `overview`).
  const navValue = useMemo<DashboardNavValue>(() => {
    const nav = user ? NAV[user.role] : [];
    const known = nav.some((item) => item.href === `/dashboard#${active}`);
    return { active: known ? active : "overview", setActive };
  }, [user, active]);

  if (status === "loading" || !user) {
    return <DashboardSkeleton />;
  }

  async function handleSignOut() {
    await signOut();
    router.replace("/");
    router.refresh();
  }

  const nav = NAV[user.role];

  const shell = (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Sidebar — logo spot becomes the user's avatar block */}
      <aside className="flex w-full shrink-0 flex-col gap-4 border-b border-line bg-surface px-4 py-4 lg:w-60 lg:gap-7 lg:border-r lg:border-b-0 lg:px-4 lg:py-6">
        <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-2">
          <UserAvatar image={user.image} name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-heading text-[15px] font-semibold text-ink">
              {user.name}
            </p>
            <Link
              href="/"
              className="font-heading text-[13px] font-medium text-[#509101] underline-offset-2 hover:underline"
            >
              {t("dash.shell.backHome")}
            </Link>
          </div>
        </div>

        <nav
          aria-label={t("dash.shell.navAria")}
          className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col lg:gap-1.5 lg:overflow-x-visible lg:pb-0"
        >
          {nav.map((item) => {
            const hash = item.href.includes("#") ? item.href.split("#")[1] : null;
            const isActive = hash !== null && navValue.active === hash;

            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={(event) => {
                  if (!hash) return;
                  // On the dashboard home: swap the panel in place instead of
                  // navigating. Elsewhere (e.g. the booking details page) let
                  // the link navigate to /dashboard normally.
                  if (window.location.pathname !== "/dashboard") return;
                  event.preventDefault();
                  setActive(hash);
                  // Next 16 syncs native history updates with its router.
                  window.history.replaceState(null, "", `/dashboard#${hash}`);
                  window.scrollTo({ top: 0 });
                }}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 font-heading text-[14px] font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-[#509101] text-white"
                    : "text-ink-2 hover:bg-surface-hover hover:text-ink",
                )}
                aria-current={isActive ? "page" : undefined}
              >
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Content column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
          <p className="truncate font-heading text-[13px] text-ink-2 lg:hidden">
            {user.email}
          </p>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <LanguageToggle />
            <Badge variant="outline">{t(`role.${user.role}`)}</Badge>
            <Button variant="ghost" size="sm" onClick={() => void handleSignOut()}>
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t("dash.shell.signOut")}</span>
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        <footer className="border-t border-line py-4">
          <p className="px-4 text-center font-heading text-[13px] text-ink-2">
            © {new Date().getFullYear()} CaterPro
          </p>
        </footer>
      </div>
    </div>
  );

  return <DashboardNavContext.Provider value={navValue}>{shell}</DashboardNavContext.Provider>;
}
