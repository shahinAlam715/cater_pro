"use client";

import type {
  Booking,
  BookingListResponse,
  CateringPackage,
  PaginatedResponse,
  PaymentRecord,
  UserProfile,
} from "@caterpro/shared";
import {
  ClipboardList,
  Clock,
  ListChecks,
  Wallet,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  BookingStatusBadge,
  PaymentStatusBadge,
} from "@/components/bookings/booking-status";
import {
  DashboardHeader,
  DataTable,
  Section,
  StatCard,
  formatDate,
  money,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { useDashboardNav } from "@/components/dashboard/dashboard-nav";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { PackageCard, PackageCardSkeleton } from "@/components/packages/package-card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";

type CustomerData = {
  bookings: Booking[];
  packages: CateringPackage[];
  payments: PaymentRecord[];
};

/** How many packages the in-dashboard Explore grid shows before "View all". */
const EXPLORE_LIMIT = 6;

/**
 * Customer dashboard (`Customer Dashboard.pdf` + `Customer My Bookings.pdf`)
 * — **tab-style views**: the sidebar swaps the panel below between
 * Overview (KPIs + payment history), Explore Packages (card grid), My
 * Bookings (View / Cancel / Pay Now → Stripe once the manager marks the
 * event Completed), and the editable Profile. The bookings list polls
 * silently so a manager's status change shows up without a manual refresh.
 */
export function CustomerDashboard({ user }: { user: UserProfile }) {
  const { t } = useLanguage();
  const [data, setData] = useState<CustomerData | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { active } = useDashboardNav();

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
          packages: services.data,
          payments: payments.data,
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
  }, []);

  useEffect(() => load(), [load, retryKey]);

  // Auto-refresh: the manager's Confirm/In Progress/Complete must reach this
  // screen without the customer reloading. Silent (no loading skeleton, no
  // failed state) — a transient poll error just keeps the last snapshot.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      api
        .get<BookingListResponse>("/api/v1/bookings")
        .then((response) =>
          setData((prev) => (prev ? { ...prev, bookings: response.data } : prev)),
        )
        .catch(() => {
          /* keep the last snapshot */
        });
    }, 5_000);
    return () => clearInterval(timer);
  }, []);

  async function handleCancel(booking: Booking) {
    setBusyId(booking._id);
    try {
      await api.patch(`/api/v1/bookings/${booking._id}/cancel`);
      toast.success(t("dash.customer.cancelToast"));
      setRetryKey((key) => key + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("dash.customer.cancelError"),
      );
    } finally {
      setBusyId(null);
    }
  }

  /**
   * Pay Now — opens Stripe's hosted payment page for the full amount. The
   * server returns the checkout URL; the browser navigates there (a full
   * page load, since checkout lives on Stripe's domain) and Stripe brings
   * the customer back to the booking details page, which verifies the
   * session server-side.
   */
  async function handlePay(booking: Booking) {
    setBusyId(booking._id);
    try {
      const response = await api.post<{
        data: { url: string | null; alreadyPaid: boolean };
      }>(`/api/v1/bookings/${booking._id}/pay`);
      if (response.data.alreadyPaid || !response.data.url) {
        // Stripe already captured the money (e.g. a redirect was missed).
        toast.success(t("dash.customer.alreadyPaid"));
        setRetryKey((key) => key + 1);
        return;
      }
      window.location.href = response.data.url;
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("dash.customer.payError"),
      );
    } finally {
      setBusyId(null);
    }
  }

  const rows = data?.bookings ?? [];
  const explore = (data?.packages ?? []).slice(0, EXPLORE_LIMIT);
  const paidTotal = rows
    .filter((booking) => booking.paymentStatus === "paid")
    .reduce((sum, booking) => sum + booking.totalAmount, 0);

  const columns: Column<Booking>[] = [
    {
      key: "id",
      header: t("dash.col.id"),
      render: (booking) => (
        <span className="font-semibold">{shortId(booking._id)}</span>
      ),
    },
    {
      key: "package",
      header: t("dash.col.package"),
      render: (booking) => booking.packageName ?? t("dash.customer.packageFallback"),
    },
    {
      key: "date",
      header: t("dash.col.date"),
      render: (booking) => formatDate(booking.eventDate),
    },
    {
      key: "guests",
      header: t("dash.col.guests"),
      className: "text-right",
      render: (booking) => String(booking.guestCount),
    },
    {
      key: "total",
      header: t("dash.col.total"),
      className: "text-right",
      render: (booking) => (
        <span className="font-semibold">৳{money(booking.totalAmount)}</span>
      ),
    },
    {
      key: "payment",
      header: t("dash.col.payment"),
      render: (booking) => <PaymentStatusBadge status={booking.paymentStatus} />,
    },
    {
      key: "status",
      header: t("dash.col.status"),
      render: (booking) => <BookingStatusBadge status={booking.bookingStatus} />,
    },
    {
      key: "action",
      header: t("dash.col.action"),
      className: "text-right",
      render: (booking) => {
        const isBusy = busyId === booking._id;
        const canCancel = booking.bookingStatus === "pending";
        const canPay = booking.bookingStatus === "completed" && booking.paymentStatus !== "paid";

        return (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canPay && (
              <button
                type="button"
                onClick={() => void handlePay(booking)}
                disabled={isBusy}
                className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
              >
                {isBusy ? t("dash.customer.processing") : t("dash.customer.payNow")}
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                onClick={() => void handleCancel(booking)}
                disabled={isBusy}
                className="rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60"
              >
                {isBusy ? t("dash.customer.cancelling") : t("dash.customer.cancel")}
              </button>
            )}
            <Link
              href={`/dashboard/customer/bookings/${booking._id}`}
              className="rounded-lg border border-line px-3 py-1.5 font-heading text-[13px] font-semibold text-ink transition-colors hover:border-[#509101] hover:text-[#509101]"
            >
              {t("dash.customer.view")}
            </Link>
          </div>
        );
      },
    },
  ];

  const loading = data === null && !failed;
  const paymentRows = data?.payments ?? [];

  /** Payment history table (every verified Stripe transaction). */
  const paymentColumns: Column<PaymentRecord>[] = [
    {
      key: "transaction",
      header: t("dash.pay.transaction"),
      render: (payment) => (
        <span className="font-mono text-[12px] text-ink-2">{payment.transactionId}</span>
      ),
    },
    {
      key: "booking",
      header: t("dash.pay.booking"),
      render: (payment) => (
        <span className="font-semibold">{shortId(payment.bookingId)}</span>
      ),
    },
    {
      key: "amount",
      header: t("dash.pay.amount"),
      className: "text-right",
      render: (payment) => (
        <span className="font-semibold">৳{money(payment.amount)}</span>
      ),
    },
    {
      key: "method",
      header: t("dash.pay.method"),
      render: (payment) => <span className="capitalize">{payment.paymentMethod}</span>,
    },
    {
      key: "status",
      header: t("dash.col.status"),
      render: (payment) => <PaymentStatusBadge status={payment.paymentStatus} />,
    },
    {
      key: "date",
      header: t("dash.pay.paidAt"),
      render: (payment) => {
        const at = payment.paidAt ?? payment.createdAt;
        return at ? formatDate(at) : "—";
      },
    },
  ];

  // Profile only needs the session user — available even while the rest
  // of the dashboard data is loading or failed.
  if (active === "profile") {
    return <ProfileEditor user={user} />;
  }

  if (failed) {
    return (
      <div className="space-y-6">
        <DashboardHeader title={t("dash.customer.overviewTitle")} user={user} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-6">
          <p className="flex items-center gap-2 font-heading text-[14px] text-ink-2">
            <WifiOff className="size-4" aria-hidden="true" />
            {t("dash.customer.loadFailed")}
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetryKey((key) => key + 1);
            }}
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            {t("dash.customer.tryAgain")}
          </button>
        </div>
      </div>
    );
  }

  /* ---------------- Explore Packages ---------------- */

  if (active === "explore") {
    return (
      <Section
        id="explore"
        title={t("dash.customer.exploreTitle")}
        description={t("dash.customer.exploreDesc")}
        action={
          <Link
            href="/packages"
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            {t("dash.customer.viewAllPackages")}
          </Link>
        }
      >
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((row) => (
              <PackageCardSkeleton key={row} />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {explore.map((pkg) => (
              <PackageCard key={String(pkg._id)} pkg={pkg} />
            ))}
          </div>
        )}
      </Section>
    );
  }

  /* ---------------- My Bookings ---------------- */

  if (active === "mybookings") {
    return (
      <Section
        id="mybookings"
        title={t("dash.customer.myBookingsTitle")}
        description={t("dash.customer.myBookingsDesc")}
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-skeleton" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(booking) => booking._id}
            minWidth={880}
            emptyTitle={t("dash.customer.noBookings")}
            emptyDescription={t("dash.customer.noBookingsDesc")}
          />
        )}
      </Section>
    );
  }

  /* ---------------- Overview (default) ---------------- */

  return (
    <div className="space-y-6">
      <DashboardHeader title={t("dash.customer.overviewTitle")} user={user} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-24 rounded-2xl bg-skeleton" />
          ))
        ) : (
          <>
            <StatCard
              label={t("dash.customer.kpiTotalBookings")}
              value={String(rows.length)}
              icon={ClipboardList}
            />
            <StatCard
              label={t("status.pending")}
              value={String(rows.filter((b) => b.bookingStatus === "pending").length)}
              icon={Clock}
            />
            <StatCard
              label={t("status.confirmed")}
              value={String(
                rows.filter(
                  (b) =>
                    b.bookingStatus === "confirmed" ||
                    b.bookingStatus === "in-progress",
                ).length,
              )}
              icon={ListChecks}
            />
            <StatCard label={t("dash.customer.kpiTotalPaid")} value={`৳${money(paidTotal)}`} icon={Wallet} />
          </>
        )}
      </div>

      {/* Payment history — every verified transaction */}
      <Section
        id="payments"
        title={t("dash.customer.paymentsTitle")}
        description={t("dash.customer.paymentsDesc")}
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-skeleton" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={paymentColumns}
            rows={paymentRows}
            rowKey={(payment) => payment._id}
            minWidth={760}
            emptyTitle={t("dash.customer.noPayments")}
            emptyDescription={t("dash.customer.noPaymentsDesc")}
          />
        )}
      </Section>
    </div>
  );
}
