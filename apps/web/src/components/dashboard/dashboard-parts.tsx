"use client";

import type { UserProfile } from "@caterpro/shared";
import { Inbox, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { useLanguage } from "@/lib/i18n/language-provider";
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
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-heading text-[13px] font-medium text-ink-2">{label}</p>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e6eddd]">
          <Icon className="size-4 text-[#509101]" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 font-heading text-[26px] font-bold leading-tight text-ink">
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
      className={cn("scroll-mt-6 rounded-2xl border border-line bg-surface p-5", className)}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-heading text-[17px] font-bold text-ink">{title}</h2>
          {description && (
            <p className="mt-0.5 font-heading text-[13px] text-ink-2">{description}</p>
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
          <tr className="border-b border-line">
            {columns.map((column) => (
              <th
                key={column.key}
                className={cn(
                  "pb-2.5 font-heading text-[12px] font-semibold tracking-wide text-ink-3 uppercase",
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
            <tr key={rowKey(row)} className="border-b border-line last:border-0">
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    "py-3 font-heading text-[14px] leading-[1.5] text-ink",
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
  const { t } = useLanguage();
  const max = Math.max(...data.map((point) => point.value), 1);

  return (
    <div
      className="flex h-48 items-end gap-2 sm:gap-4"
      role="img"
      aria-label={t("dash.chart.aria")}
    >
      {data.map((point) => {
        const height = point.value > 0 ? Math.max((point.value / max) * 100, 8) : 3;
        return (
          <div key={point.label} className="flex h-full min-w-0 flex-1 flex-col items-center gap-2">
            <span className="font-heading text-[11px] font-semibold text-ink">
              {point.value > 0 ? format(point.value) : ""}
            </span>
            <div
              className={cn(
                "w-full max-w-12 rounded-t-md",
                point.value > 0 ? "bg-[#509101]" : "bg-track",
              )}
              style={{ height: `${height}%` }}
            />
            <span className="font-heading text-[11px] text-ink-2">{point.label}</span>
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
  const { t } = useLanguage();
  const firstName = user.name.split(/\s+/)[0] || user.email;
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t("dash.header.morning")
      : hour < 18
        ? t("dash.header.afternoon")
        : t("dash.header.evening");

  return (
    <header id="overview" className="scroll-mt-6">
      <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-ink sm:text-[30px]">
        {title}
      </h1>
      <p className="mt-1.5 font-heading text-[14px] text-ink-2">
        {greeting}, <span className="font-semibold text-ink">{firstName}</span> ·{" "}
        {user.email}
      </p>
    </header>
  );
}
