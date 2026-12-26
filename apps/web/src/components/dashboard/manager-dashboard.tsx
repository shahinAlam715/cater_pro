"use client";

import type {
  Booking,
  BookingListResponse,
  BookingStatus,
  CateringPackage,
  PaginatedResponse,
  PaymentRecord,
  UserProfile,
} from "@caterpro/shared";
import {
  BadgeCheck,
  CalendarCheck,
  Clock,
  CreditCard,
  Inbox,
  Package,
  Receipt,
  Wallet,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { BookingStatusBadge, PaymentStatusBadge } from "@/components/bookings/booking-status";
import {
  BarChart,
  DashboardHeader,
  DataTable,
  Section,
  StatCard,
  formatDate,
  money,
  monthlyTotals,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { useDashboardNav } from "@/components/dashboard/dashboard-nav";
import { PackageManager } from "@/components/dashboard/package-manager";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";
import { cn } from "@/lib/utils";

type ManagerData = {
  bookings: Booking[];
  packages: CateringPackage[];
  payments: PaymentRecord[];
};

/** Status pills on the Confirmed Events view (`Manager Confirmed Events.pdf`). */
const EVENT_FILTERS = [
  { status: "confirmed" },
  { status: "in-progress" },
  { status: "completed" },
] as const;

type EventFilter = (typeof EVENT_FILTERS)[number]["status"];

/**
 * One-click advance per status (the Update column of the events table).
 * `label` is an `mgr.events.step.*` i18n key, translated at the usage site.
 */
const NEXT_STEP: Partial<
  Record<BookingStatus, { next: BookingStatus; label: string }>
> = {
  confirmed: { next: "in-progress", label: "mgr.events.step.in-progress" },
  "in-progress": { next: "completed", label: "mgr.events.step.completed" },
};

const METHOD_LABELS: Record<string, string> = {
  sslcommerz: "SSLCommerz",
  simulated: "Simulated",
  stripe: "Stripe",
};

const methodLabel = (method: string): string => METHOD_LABELS[method] ?? method;

const skeletonRows = (
  <div className="space-y-3" aria-busy="true">
    {[0, 1].map((row) => (
      <Skeleton key={row} className="h-14 w-full rounded-xl bg-skeleton" />
    ))}
  </div>
);

/** A payments-table row: a settled payment, or an event awaiting payment. */
type PaymentRow =
  | { kind: "payment"; key: string; customerName: string; payment: PaymentRecord }
  | { kind: "awaiting"; key: string; customerName: string; booking: Booking };

/**
 * Manager dashboard (the `Manager *.pdf` set): KPI tiles, monthly revenue
 * chart, booking requests with Accept/Reject (both on the overview and on
 * their own view), the confirmed-events progress table, package CRUD,
 * payments & revenue, and the profile.
 */
export function ManagerDashboard({ user }: { user: UserProfile }) {
  const [data, setData] = useState<ManagerData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [eventFilter, setEventFilter] = useState<EventFilter>("confirmed");
  const { active } = useDashboardNav();
  const { t } = useLanguage();

  const load = useCallback(() => {
    let cancelled = false;

    Promise.all([
      api.get<BookingListResponse>("/api/v1/bookings"),
      api.get<PaginatedResponse<CateringPackage>>("/api/v1/services?limit=100"),
      api.get<{ data: PaymentRecord[] }>("/api/v1/payments"),
    ])
      .then(([bookings, services, payments]) => {
        if (cancelled) return;
        setData({
          bookings: bookings.data,
          // Package/payment lists are global; keep only what this manager owns.
          packages: services.data.filter((pkg) => pkg.managerId === user.id),
          payments: payments.data.filter((payment) => payment.managerId === user.id),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setData(null);
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user.id]);

  useEffect(() => load(), [load, retryKey]);

  /** Single mutation used by Accept/Reject and the events Update column. */
  async function updateStatus(booking: Booking, status: BookingStatus, message: string) {
    setBusyId(booking._id);
    try {
      await api.patch(`/api/v1/bookings/${booking._id}/status`, { status });
      toast.success(message);
      setRetryKey((key) => key + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("mgr.toast.updateFailed"),
      );
    } finally {
      setBusyId(null);
    }
  }

  const accept = (booking: Booking) =>
    updateStatus(
      booking,
      "confirmed",
      `${t("mgr.toast.booking")} ${shortId(booking._id)} ${t("mgr.toast.accepted")}`,
    );
  const reject = (booking: Booking) =>
    updateStatus(
      booking,
      "rejected",
      `${t("mgr.toast.booking")} ${shortId(booking._id)} ${t("mgr.toast.rejected")}`,
    );

  const bookings = data?.bookings ?? [];
  const packages = data?.packages ?? [];
  const payments = data?.payments ?? [];

  const pending = bookings.filter((booking) => booking.bookingStatus === "pending");
  const completed = bookings.filter(
    (booking) => booking.bookingStatus === "completed",
  );
  const revenue = payments
    .filter((payment) => payment.paymentStatus === "paid")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const revenueSeries = monthlyTotals(
    payments
      .filter((payment) => payment.paymentStatus === "paid")
      .map((payment) => ({
        date: payment.paidAt ?? payment.createdAt ?? "",
        amount: payment.amount,
      })),
  );

  const bookingsByPackage = new Map<string, number>();
  for (const booking of bookings) {
    bookingsByPackage.set(
      booking.packageId,
      (bookingsByPackage.get(booking.packageId) ?? 0) + 1,
    );
  }

  /* ---------------- payments derivations ---------------- */

  const bookingById = new Map(bookings.map((booking) => [booking._id, booking]));
  const paidPayments = payments.filter((payment) => payment.paymentStatus === "paid");
  // "Awaiting payment" = events the manager completed but the customer
  // hasn't paid for yet (payment unlocks on Completed — see the events note).
  const awaitingPayment = bookings.filter(
    (booking) => booking.bookingStatus === "completed" && booking.paymentStatus !== "paid",
  );
  const pendingAmount = awaitingPayment.reduce((sum, booking) => sum + booking.totalAmount, 0);

  const paymentRows: PaymentRow[] = [
    ...paidPayments.map((payment) => ({
      kind: "payment" as const,
      key: `p-${payment._id}`,
      customerName: bookingById.get(payment.bookingId)?.customerName ?? "—",
      payment,
    })),
    ...awaitingPayment.map((booking) => ({
      kind: "awaiting" as const,
      key: `b-${booking._id}`,
      customerName: booking.customerName ?? "—",
      booking,
    })),
  ];

  /* ---------------- shared renderers ---------------- */

  const renderAction = (booking: Booking) => {
    const isBusy = busyId === booking._id;
    return (
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void accept(booking)}
          disabled={isBusy}
          className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
        >
          {t("mgr.requests.accept")}
        </button>
        <button
          type="button"
          onClick={() => void reject(booking)}
          disabled={isBusy}
          className="rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60"
        >
          {t("mgr.requests.reject")}
        </button>
      </div>
    );
  };

  /* ---------------- columns ---------------- */

  /** Overview card + requests view share these, minus Location/Package. */
  const overviewRequestColumns: Column<Booking>[] = [
    {
      key: "customer",
      header: t("mgr.col.customer"),
      render: (booking) => booking.customerName ?? "—",
    },
    {
      key: "event",
      header: t("mgr.col.event"),
      render: (booking) => <span className="font-semibold">{booking.eventType}</span>,
    },
    { key: "date", header: t("mgr.col.date"), render: (booking) => formatDate(booking.eventDate) },
    {
      key: "guests",
      header: t("mgr.col.guests"),
      className: "text-right",
      render: (booking) => String(booking.guestCount),
    },
    {
      key: "total",
      header: t("mgr.col.total"),
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "action",
      header: t("mgr.col.action"),
      className: "text-right",
      render: renderAction,
    },
  ];

  /** Full requests table (`Manager Booking Requests.pdf`). */
  const requestColumns: Column<Booking>[] = [
    {
      key: "customer",
      header: t("mgr.col.customer"),
      render: (booking) => booking.customerName ?? "—",
    },
    {
      key: "event",
      header: t("mgr.col.event"),
      render: (booking) => <span className="font-semibold">{booking.eventType}</span>,
    },
    { key: "date", header: t("mgr.col.date"), render: (booking) => formatDate(booking.eventDate) },
    {
      key: "location",
      header: t("mgr.col.location"),
      render: (booking) => booking.eventLocation,
    },
    {
      key: "guests",
      header: t("mgr.col.guests"),
      className: "text-right",
      render: (booking) => String(booking.guestCount),
    },
    {
      key: "package",
      header: t("mgr.col.package"),
      render: (booking) => booking.packageName ?? "—",
    },
    {
      key: "total",
      header: t("mgr.col.total"),
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "action",
      header: t("mgr.col.action"),
      className: "text-right",
      render: renderAction,
    },
  ];

  /** Confirmed-events table (`Manager Confirmed Events.pdf`). */
  const eventColumns: Column<Booking>[] = [
    {
      key: "customer",
      header: t("mgr.col.customer"),
      render: (booking) => booking.customerName ?? "—",
    },
    { key: "date", header: t("mgr.col.date"), render: (booking) => formatDate(booking.eventDate) },
    {
      key: "location",
      header: t("mgr.col.location"),
      render: (booking) => booking.eventLocation,
    },
    {
      key: "guests",
      header: t("mgr.col.guests"),
      className: "text-right",
      render: (booking) => String(booking.guestCount),
    },
    {
      key: "package",
      header: t("mgr.col.package"),
      render: (booking) => booking.packageName ?? "—",
    },
    {
      key: "total",
      header: t("mgr.col.total"),
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "progress",
      header: t("mgr.col.progress"),
      render: (booking) => <BookingStatusBadge status={booking.bookingStatus} />,
    },
    {
      key: "update",
      header: t("mgr.col.update"),
      className: "text-right",
      render: (booking) => {
        const step = NEXT_STEP[booking.bookingStatus];
        if (!step) {
          // Completed — nothing left for the manager to advance.
          return (
            <span className="font-heading text-[13px] font-semibold text-ink-2">
              {t("mgr.events.done")}
            </span>
          );
        }
        const isBusy = busyId === booking._id;
        return (
          <button
            type="button"
            onClick={() =>
              void updateStatus(
                booking,
                step.next,
                `${t("mgr.toast.booking")} ${shortId(booking._id)} → ${t(step.label)}.`,
              )
            }
            disabled={isBusy}
            className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
          >
            {t(step.label)}
          </button>
        );
      },
    },
  ];

  /** Payments & Revenue table (`Manager Payments.pdf`). */
  const paymentColumns: Column<PaymentRow>[] = [
    {
      key: "customer",
      header: t("mgr.col.customer"),
      render: (row) => row.customerName,
    },
    {
      key: "amount",
      header: t("mgr.col.amount"),
      className: "text-right",
      render: (row) => (
        <span className="font-semibold">
          ৳{money(row.kind === "payment" ? row.payment.amount : row.booking.totalAmount)}
        </span>
      ),
    },
    {
      key: "method",
      header: t("mgr.col.method"),
      render: (row) => (row.kind === "payment" ? methodLabel(row.payment.paymentMethod) : "—"),
    },
    {
      key: "transaction",
      header: t("mgr.col.transaction"),
      render: (row) =>
        row.kind === "payment" ? (
          <span className="font-semibold">{row.payment.transactionId}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "status",
      header: t("mgr.col.status"),
      render: (row) =>
        row.kind === "payment" ? (
          <PaymentStatusBadge status={row.payment.paymentStatus} />
        ) : (
          <span className="inline-flex w-fit items-center rounded-full bg-[#fef3c7] px-3 py-1 font-heading text-[13px] font-semibold text-[#92400e]">
            {t("status.awaiting")}
          </span>
        ),
    },
    {
      key: "view",
      header: t("mgr.col.view"),
      className: "text-right",
      render: (row) => (
        <Link
          href={`/dashboard/customer/bookings/${
            row.kind === "payment" ? row.payment.bookingId : row.booking._id
          }`}
          className="inline-block rounded-lg border border-line bg-surface px-3 py-1.5 font-heading text-[13px] font-semibold text-ink transition-colors hover:bg-surface-hover"
        >
          {t("mgr.col.view")}
        </Link>
      ),
    },
  ];

  /* ---------------- render ---------------- */

  const loading = data === null && !failed;

  // Profile only needs the session user — available even while the rest
  // of the dashboard data is loading or failed.
  if (active === "profile") {
    return <ProfileEditor user={user} />;
  }

  if (failed) {
    return (
      <div className="space-y-6">
        <DashboardHeader title={t("mgr.overview.title")} user={user} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-6">
          <p className="flex items-center gap-2 font-heading text-[14px] text-ink-2">
            <WifiOff className="size-4" aria-hidden="true" />
            {t("mgr.error.load")}
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetryKey((key) => key + 1);
            }}
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            {t("mgr.error.retry")}
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Booking requests ---------------- */

  if (active === "requests") {
    return (
      <Section
        id="requests"
        title={t("mgr.requests.title")}
        description={t("mgr.requests.description")}
        action={
          pending.length > 0 ? (
            <span className="rounded-full bg-[#fef3c7] px-3 py-1 font-heading text-[12px] font-semibold text-[#92400e]">
              {pending.length} {t("mgr.requests.pendingCount")}
            </span>
          ) : undefined
        }
      >
        {loading ? (
          skeletonRows
        ) : (
          <>
            <DataTable
              columns={requestColumns}
              rows={pending}
              rowKey={(booking) => booking._id}
              minWidth={960}
              emptyIcon={Inbox}
              emptyTitle={t("mgr.requests.emptyTitle")}
              emptyDescription={t("mgr.requests.emptyDescription")}
            />
            <p className="mt-3 font-heading text-[13px] text-ink-2">
              {t("mgr.requests.priceNote")}
            </p>
          </>
        )}
      </Section>
    );
  }

  /* ---------------- Confirmed events ---------------- */

  if (active === "events") {
    const rows = bookings.filter((booking) => booking.bookingStatus === eventFilter);

    return (
      <Section
        id="events"
        title={t("mgr.events.title")}
        description={t("mgr.events.description")}
      >
        {/* Status filter pills */}
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {EVENT_FILTERS.map((filter) => (
            <button
              key={filter.status}
              type="button"
              onClick={() => setEventFilter(filter.status)}
              aria-pressed={eventFilter === filter.status}
              className={cn(
                "rounded-lg px-4 py-2.5 font-heading text-[14px] font-semibold transition-colors",
                eventFilter === filter.status
                  ? "bg-[#509101] text-white"
                  : "bg-surface-hover text-ink-2 hover:bg-track hover:text-ink",
              )}
            >
              {t(`status.${filter.status}`)}
            </button>
          ))}
        </div>

        {loading ? (
          skeletonRows
        ) : (
          <>
            <DataTable
              columns={eventColumns}
              rows={rows}
              rowKey={(booking) => booking._id}
              minWidth={960}
              emptyIcon={BadgeCheck}
              emptyTitle={t(`mgr.events.empty.${eventFilter}`)}
              emptyDescription={t("mgr.events.emptyDescription")}
            />
            <p className="mt-3 font-heading text-[13px] text-ink-2">
              {t("mgr.events.payNote")}
            </p>
          </>
        )}
      </Section>
    );
  }

  /* ---------------- Packages ---------------- */

  if (active === "packages") {
    return (
      <PackageManager
        packages={packages}
        loading={loading}
        bookingsByPackage={bookingsByPackage}
        onChanged={() => setRetryKey((key) => key + 1)}
      />
    );
  }

  /* ---------------- Payments & Revenue ---------------- */

  if (active === "payments") {
    return (
      <Section
        id="payments"
        title={t("mgr.payments.title")}
        description={t("mgr.payments.description")}
      >
        {loading ? (
          skeletonRows
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard
                label={t("mgr.payments.revenueReceived")}
                value={`৳${money(revenue)}`}
                icon={Wallet}
              />
              <StatCard
                label={t("mgr.payments.successful")}
                value={String(paidPayments.length)}
                icon={Receipt}
              />
              <StatCard
                label={t("mgr.payments.awaiting")}
                value={String(awaitingPayment.length)}
                icon={Clock}
              />
              <StatCard
                label={t("mgr.payments.pendingAmount")}
                value={`৳${money(pendingAmount)}`}
                icon={CreditCard}
              />
            </div>

            <div className="mt-5">
              <DataTable
                columns={paymentColumns}
                rows={paymentRows}
                rowKey={(row) => row.key}
                minWidth={820}
                emptyIcon={Wallet}
                emptyTitle={t("mgr.payments.emptyTitle")}
                emptyDescription={t("mgr.payments.emptyDescription")}
              />
            </div>
          </>
        )}
      </Section>
    );
  }

  /* ---------------- Overview (default) ---------------- */

  return (
    <div className="space-y-6">
      <DashboardHeader title={t("mgr.overview.title")} user={user} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-24 rounded-2xl bg-skeleton" />
          ))
        ) : (
          <>
            <StatCard
              label={t("mgr.overview.packages")}
              value={String(packages.length)}
              icon={Package}
            />
            <StatCard
              label={t("mgr.overview.bookingRequests")}
              value={String(pending.length)}
              icon={Inbox}
            />
            <StatCard
              label={t("mgr.overview.completedEvents")}
              value={String(completed.length)}
              icon={CalendarCheck}
            />
            <StatCard
              label={t("mgr.overview.totalRevenue")}
              value={`৳${money(revenue)}`}
              icon={Wallet}
            />
          </>
        )}
      </div>

      {/* Monthly revenue */}
      <Section
        id="revenue"
        title={t("mgr.revenue.title")}
        description={t("mgr.revenue.description")}
      >
        {loading ? (
          <Skeleton className="h-48 w-full rounded-xl bg-skeleton" aria-busy="true" />
        ) : payments.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center font-heading text-[14px] text-ink-2">
            {t("mgr.revenue.empty")}
          </p>
        ) : (
          <BarChart data={revenueSeries} />
        )}
      </Section>

      {/* Booking requests — Accept/Reject right on the overview */}
      <Section
        id="recent-requests"
        title={t("mgr.requests.title")}
        description={t("mgr.requests.descriptionOverview")}
        action={
          pending.length > 0 ? (
            <span className="rounded-full bg-[#fef3c7] px-3 py-1 font-heading text-[12px] font-semibold text-[#92400e]">
              {pending.length} {t("mgr.requests.pendingCount")}
            </span>
          ) : undefined
        }
      >
        {loading ? (
          skeletonRows
        ) : (
          <DataTable
            columns={overviewRequestColumns}
            rows={pending}
            rowKey={(booking) => booking._id}
            minWidth={760}
            emptyIcon={Inbox}
            emptyTitle={t("mgr.requests.emptyTitle")}
            emptyDescription={t("mgr.requests.emptyDescription")}
          />
        )}
      </Section>
    </div>
  );
}
