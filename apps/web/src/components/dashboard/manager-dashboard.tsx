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
  BadgeCheck,
  CalendarCheck,
  Inbox,
  Package,
  Wallet,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { PaymentStatusBadge } from "@/components/bookings/booking-status";
import {
  BarChart,
  DashboardHeader,
  DataTable,
  Section,
  StatCard,
  formatDate,
  formatDateTime,
  money,
  monthlyTotals,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { useDashboardNav } from "@/components/dashboard/dashboard-nav";
import { ProfileEditor } from "@/components/dashboard/profile-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";

type ManagerData = {
  bookings: Booking[];
  packages: CateringPackage[];
  payments: PaymentRecord[];
};

/**
 * Manager dashboard (`Manager Dashboard.pdf`): KPI tiles, monthly revenue
 * chart, booking requests with Accept/Reject, plus packages, completed
 * events, payments, and profile sections.
 */
export function ManagerDashboard({ user }: { user: UserProfile }) {
  const [data, setData] = useState<ManagerData | null>(null);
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

  async function handleStatus(booking: Booking, status: "confirmed" | "rejected") {
    setBusyId(booking._id);
    try {
      await api.patch(`/api/v1/bookings/${booking._id}/status`, { status });
      toast.success(
        status === "confirmed"
          ? `Booking ${shortId(booking._id)} confirmed.`
          : `Booking ${shortId(booking._id)} rejected.`,
      );
      setRetryKey((key) => key + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not update the booking.",
      );
    } finally {
      setBusyId(null);
    }
  }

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

  /* ---------------- columns ---------------- */

  const packageColumns: Column<CateringPackage>[] = [
    {
      key: "name",
      header: "Package",
      render: (pkg) => (
        <div>
          <p className="font-semibold">{pkg.name}</p>
          <p className="text-[13px] text-[#666666]">
            {bookingsByPackage.get(String(pkg._id)) ?? 0} bookings
          </p>
        </div>
      ),
    },
    { key: "category", header: "Category", render: (pkg) => pkg.category },
    {
      key: "price",
      header: "Price / person",
      className: "text-right",
      render: (pkg) => <span className="font-semibold">৳{money(pkg.pricePerPerson)}</span>,
    },
    {
      key: "min",
      header: "Min guests",
      className: "text-right",
      render: (pkg) => String(pkg.minimumGuests),
    },
    {
      key: "status",
      header: "Status",
      render: (pkg) => (
        <span
          className={
            pkg.isAvailable
              ? "font-heading text-[13px] font-semibold text-[#457f01]"
              : "font-heading text-[13px] font-semibold text-[#6b7280]"
          }
        >
          {pkg.isAvailable ? "Available" : "Unavailable"}
        </span>
      ),
    },
  ];

  const requestColumns: Column<Booking>[] = [
    {
      key: "event",
      header: "Event",
      render: (booking) => (
        <div>
          <p className="font-semibold">{booking.eventType}</p>
          <p className="text-[13px] text-[#666666]">
            {booking.customerName ?? "Customer"} · {booking.packageName ?? "Package"}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (booking) => formatDate(booking.eventDate),
    },
    {
      key: "guests",
      header: "Guests",
      className: "text-right",
      render: (booking) => String(booking.guestCount),
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "action",
      header: "Action",
      className: "text-right",
      render: (booking) => {
        const isBusy = busyId === booking._id;
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void handleStatus(booking, "confirmed")}
              disabled={isBusy}
              className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => void handleStatus(booking, "rejected")}
              disabled={isBusy}
              className="rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60"
            >
              Reject
            </button>
          </div>
        );
      },
    },
  ];

  const eventColumns: Column<Booking>[] = [
    {
      key: "event",
      header: "Event",
      render: (booking) => (
        <div>
          <p className="font-semibold">{booking.eventType}</p>
          <p className="text-[13px] text-[#666666]">{booking.packageName ?? "Package"}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (booking) => formatDate(booking.eventDate),
    },
    {
      key: "customer",
      header: "Customer",
      render: (booking) => booking.customerName ?? "—",
    },
    {
      key: "total",
      header: "Total",
      className: "text-right",
      render: (booking) => <span className="font-semibold">৳{money(booking.totalAmount)}</span>,
    },
    {
      key: "payment",
      header: "Payment",
      render: (booking) => <PaymentStatusBadge status={booking.paymentStatus} />,
    },
  ];

  const paymentColumns: Column<PaymentRecord>[] = [
    {
      key: "transaction",
      header: "Transaction",
      render: (payment) => (
        <div>
          <p className="font-semibold">{payment.transactionId}</p>
          <p className="text-[13px] text-[#666666]">{shortId(payment.bookingId)}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      className: "text-right",
      render: (payment) => <span className="font-semibold">৳{money(payment.amount)}</span>,
    },
    {
      key: "date",
      header: "Paid at",
      render: (payment) =>
        payment.paidAt || payment.createdAt ? formatDateTime(payment.paidAt ?? payment.createdAt!) : "—",
    },
    {
      key: "status",
      header: "Status",
      render: (payment) => <PaymentStatusBadge status={payment.paymentStatus} />,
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
        <DashboardHeader title="Manager Overview" user={user} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed p-6">
          <p className="flex items-center gap-2 font-heading text-[14px] text-[#6b7280]">
            <WifiOff className="size-4" aria-hidden="true" />
            Couldn&apos;t load your dashboard data.
          </p>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setRetryKey((key) => key + 1);
            }}
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            Try again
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
        title="Booking requests"
        description="Incoming requests for your packages — accept or reject them."
        action={
          pending.length > 0 ? (
            <span className="rounded-full bg-[#fef3c7] px-3 py-1 font-heading text-[12px] font-semibold text-[#92400e]">
              {pending.length} pending
            </span>
          ) : undefined
        }
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={requestColumns}
            rows={pending}
            rowKey={(booking) => booking._id}
            minWidth={720}
            emptyIcon={Inbox}
            emptyTitle="No pending requests"
            emptyDescription="New booking requests for your packages will appear here."
          />
        )}
      </Section>
    );
  }

  if (active === "events") {
    return (
      <Section
        id="events"
        title="Completed events"
        description="Events you have marked as completed."
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={eventColumns}
            rows={completed}
            rowKey={(booking) => booking._id}
            minWidth={720}
            emptyIcon={BadgeCheck}
            emptyTitle="No completed events yet"
            emptyDescription="Events you advance to Completed will be listed here."
          />
        )}
      </Section>
    );
  }

  if (active === "packages") {
    return (
      <Section
        id="packages"
        title="My packages"
        description="Packages you publish for customers to browse."
        action={
          <Link
            href="/packages"
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            View public page
          </Link>
        }
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={packageColumns}
            rows={packages}
            rowKey={(pkg) => String(pkg._id)}
            minWidth={680}
            emptyIcon={Package}
            emptyTitle="No packages yet"
            emptyDescription="Packages assigned to your account will appear here."
          />
        )}
      </Section>
    );
  }

  if (active === "payments") {
    return (
      <Section id="payments" title="Payments" description="Payments received for your events.">
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            {[0, 1].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={paymentColumns}
            rows={payments}
            rowKey={(payment) => payment._id}
            minWidth={600}
            emptyIcon={Wallet}
            emptyTitle="No payments yet"
            emptyDescription="Payments for your completed events will be listed here."
          />
        )}
      </Section>
    );
  }

  /* ---------------- Overview (default) ---------------- */

  return (
    <div className="space-y-6">
      <DashboardHeader title="Manager Overview" user={user} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          [0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-24 rounded-2xl bg-[#e6e6e6]" />
          ))
        ) : (
          <>
            <StatCard label="Packages" value={String(packages.length)} icon={Package} />
            <StatCard
              label="Booking Requests"
              value={String(pending.length)}
              icon={Inbox}
            />
            <StatCard
              label="Completed Events"
              value={String(completed.length)}
              icon={CalendarCheck}
            />
            <StatCard label="Total Revenue" value={`৳${money(revenue)}`} icon={Wallet} />
          </>
        )}
      </div>

      {/* Monthly revenue */}
      <Section
        id="revenue"
        title="Monthly revenue"
        description="Payments received over the last six months."
      >
        {loading ? (
          <Skeleton className="h-48 w-full rounded-xl bg-[#f0f0f0]" aria-busy="true" />
        ) : payments.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center font-heading text-[14px] text-[#6b7280]">
            No payments yet — revenue appears here once customers pay for completed
            events.
          </p>
        ) : (
          <BarChart data={revenueSeries} />
        )}
      </Section>
    </div>
  );
}
