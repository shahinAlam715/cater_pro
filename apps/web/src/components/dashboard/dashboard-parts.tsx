"use client";

import type { UserProfile } from "@caterpro/shared";
import { Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { UserAvatar } from "@/components/auth/user-avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Formatting helpers (shared by all three role dashboards).           */
/* ------------------------------------------------------------------ */

/** Money without decimals: `102000` → `102,000`. */
export const money = (value: number): string => value.toLocaleString("en-US");

/** Compact money for chart labels: `4200000` → `4.2M`, `18000` → `18k`. */
export const compactMoney = (value: number): string => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
};

export const formatDate = (value: string): string =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const formatDateTime = (value: string): string =>
  new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Stable short label for a booking/payment id: `…c9deda428d92` → `B-428D92`. */
export const shortId = (id: string): string => `B-${id.slice(-6).toUpperCase()}`;

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

interface StatCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
}

/** One KPI tile from the designs (label on top, big value below). */
export function StatCard({ label, value, icon: Icon }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-[#eaeaea] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-heading text-[13px] font-medium text-[#666666]">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e6eddd]">
          <Icon className="size-4 text-[#509101]" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-heading text-[26px] font-bold leading-tight text-[#0a0a0a]">
        {value}
      </p>
    </div>
  );
}

interface SectionProps {
  /** Anchor id the sidebar links to (`#bookings`, `#payments`, …). */
  id: string;
  title: string;
  description?: string;
  /** Right-side action rendered next to the title (e.g. a "View all" link). */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** White card with a heading that doubles as the sidebar scroll target. */
export function Section({ id, title, description, action, children, className }: SectionProps) {
  return (
    <section
      id={id}
      className={cn("scroll-mt-6 rounded-2xl border border-[#eaeaea] bg-white p-5", className)}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-heading text-[17px] font-bold text-[#0a0a0a]">{title}</h2>
          {description && (
            <p className="mt-0.5 font-heading text-[13px] text-[#666666]">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  /** Right-align / narrow columns (numbers, actions). */
  className?: string;
  render: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  emptyIcon?: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  /** Min width before the table scrolls horizontally. */
  minWidth?: number;
}

/** Responsive table — scrolls sideways on narrow screens instead of squashing. */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyIcon = Inbox,
  emptyTitle,
  emptyDescription,
  minWidth = 640,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        className="border-0 p-4 text-left"
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-[#eaeaea]">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  "pb-2.5 font-heading text-[12px] font-semibold tracking-wide text-[#999999] uppercase",
                  column.className,
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-[#f3f4f6] last:border-0">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    "py-3 font-heading text-[14px] leading-[1.5] text-[#0a0a0a]",
                    column.className,
                  )}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface BarChartProps {
  data: { label: string; value: number }[];
  /** Formats the value shown above each bar. */
  format?: (value: number) => string;
}

/** Lightweight monthly-revenue bar chart (pure CSS, no chart library). */
export function BarChart({ data, format = compactMoney }: BarChartProps) {
  const max = Math.max(...data.map((point) => point.value), 1);

  return (
    <div className="flex h-48 items-end gap-2 sm:gap-4" role="img" aria-label="Monthly revenue">
      {data.map((point) => {
        const height = point.value > 0 ? Math.max((point.value / max) * 100, 8) : 3;
        return (
          <div key={point.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-2">
            <span className="font-heading text-[11px] font-semibold text-[#0a0a0a]">
              {point.value > 0 ? format(point.value) : ""}
            </span>
            <div
              className={cn(
                "w-full max-w-12 rounded-t-md",
                point.value > 0 ? "bg-[#509101]" : "bg-[#e5e7eb]",
              )}
              style={{ height: `${height}%` }}
            />
            <span className="font-heading text-[11px] text-[#666666]">{point.label}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Last `count` months as chart buckets (oldest first), labels like "Jul". */
export function lastMonths(count = 6): { key: string; label: string }[] {
  const months: { key: string; label: string }[] = [];
  const now = new Date();
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    months.push({
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleDateString("en-GB", { month: "short" }),
    });
  }
  return months;
}

/** Groups dated amounts into the `lastMonths()` buckets. */
export function monthlyTotals(
  items: { date: string; amount: number }[],
  months = lastMonths(),
): { label: string; value: number }[] {
  const totals = new Map(months.map((month) => [month.key, 0]));
  for (const item of items) {
    const when = new Date(item.date);
    if (Number.isNaN(when.getTime())) continue;
    const key = `${when.getFullYear()}-${when.getMonth()}`;
    if (totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + item.amount);
  }
  return months.map((month) => ({ label: month.label, value: totals.get(month.key) ?? 0 }));
}

/* ------------------------------------------------------------------ */
/* Page header + profile card                                          */
/* ------------------------------------------------------------------ */

interface DashboardHeaderProps {
  title: string;
  user: UserProfile;
}

/** Page title (`Dashboard Overview` / …) plus the signed-in user line. */
export function DashboardHeader({ title, user }: DashboardHeaderProps) {
  const firstName = user.name.split(/\s+/)[0] || user.email;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <header id="overview" className="scroll-mt-6">
      <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-[#0a0a0a] sm:text-[30px]">
        {title}
      </h1>
      <p className="mt-1.5 font-heading text-[14px] text-[#666666]">
        {greeting}, <span className="font-semibold text-[#0a0a0a]">{firstName}</span> ·{" "}
        {user.email}
      </p>
    </header>
  );
}

/** `#profile` section — avatar, identity, and account facts. */
export function ProfileSection({ user }: { user: UserProfile }) {
  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const facts: { label: string; value: string }[] = [
    { label: "Email", value: user.email },
    { label: "Role", value: user.role === "admin" ? "Administrator" : user.role === "manager" ? "Catering Manager" : "Customer" },
    { label: "Email verified", value: user.emailVerified ? "Yes" : "No" },
    { label: "Member since", value: memberSince },
  ];

  return (
    <Section id="profile" title="Profile">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <UserAvatar image={user.image} name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate font-heading text-[17px] font-bold text-[#0a0a0a]">
              {user.name}
            </p>
            <p className="truncate font-heading text-[13px] text-[#666666]">{user.email}</p>
          </div>
        </div>

        <dl className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="rounded-xl bg-[#f9f9f9] p-3">
              <dt className="font-heading text-[12px] text-[#666666]">{fact.label}</dt>
              <dd className="mt-0.5 truncate font-heading text-[14px] font-semibold text-[#0a0a0a]">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
