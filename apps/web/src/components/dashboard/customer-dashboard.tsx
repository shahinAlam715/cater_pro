"use client";

import type {
  Booking,
  BookingListResponse,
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
  ProfileSection,
  Section,
  StatCard,
  formatDate,
  money,
  shortId,
  type Column,
} from "@/components/dashboard/dashboard-parts";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";

const loadingRows = [0, 1, 2];

/**
 * Customer dashboard (`Customer Dashboard.pdf`): KPI tiles, the recent
 * bookings table with per-row Pay/Cancel actions, and the profile card.
 */
export function CustomerDashboard({ user }: { user: UserProfile }) {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    let cancelled = false;

    api
      .get<BookingListResponse>("/api/v1/bookings")
      .then((response) => {
        if (!cancelled) setBookings(response.data);
      })
      .catch(() => {
        if (!cancelled) {
          setBookings(null);
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => load(), [load, retryKey]);

  async function handleCancel(booking: Booking) {
    setBusyId(booking._id);
    try {
      await api.patch(`/api/v1/bookings/${booking._id}/cancel`);
      toast.success("Booking request cancelled.");
      setRetryKey((key) => key + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not cancel the booking.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handlePay(booking: Booking) {
    setBusyId(booking._id);
    try {
      const response = await api.post<{
        data: { payment: { transactionId: string; amount: number } };
      }>(`/api/v1/bookings/${booking._id}/pay`);
      toast.success("Payment recorded!", {
        description: `Transaction ${response.data.payment.transactionId} · ৳${money(response.data.payment.amount)}`,
      });
      setRetryKey((key) => key + 1);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not process the payment.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const rows = bookings ?? [];
  const paidTotal = rows
    .filter((booking) => booking.paymentStatus === "paid")
    .reduce((sum, booking) => sum + booking.totalAmount, 0);

  const columns: Column<Booking>[] = [
    {
      key: "booking",
      header: "Booking",
      render: (booking) => (
        <div>
          <p className="font-semibold">{shortId(booking._id)}</p>
          <p className="text-[13px] text-[#666666]">
            {booking.packageName ?? "Catering package"}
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
      key: "total",
      header: "Total",
      className: "text-right",
      render: (booking) => (
        <span className="font-semibold">৳{money(booking.totalAmount)}</span>
      ),
    },
    {
      key: "payment",
      header: "Payment",
      render: (booking) => <PaymentStatusBadge status={booking.paymentStatus} />,
    },
    {
      key: "status",
      header: "Status",
      render: (booking) => <BookingStatusBadge status={booking.bookingStatus} />,
    },
    {
      key: "action",
      header: "Action",
      className: "text-right",
      render: (booking) => {
        const isBusy = busyId === booking._id;
        const canCancel = booking.bookingStatus === "pending";
        const canPay =
          booking.bookingStatus === "completed" && booking.paymentStatus !== "paid";

        return (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canPay && (
              <button
                type="button"
                onClick={() => void handlePay(booking)}
                disabled={isBusy}
                className="rounded-lg bg-[#509101] px-3 py-1.5 font-heading text-[13px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:opacity-60"
              >
                {isBusy ? "Paying…" : "Pay now"}
              </button>
            )}
            {canCancel && (
              <button
                type="button"
                onClick={() => void handleCancel(booking)}
                disabled={isBusy}
                className="rounded-lg border border-[#dc2626] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white disabled:opacity-60"
              >
                {isBusy ? "Cancelling…" : "Cancel"}
              </button>
            )}
            <Link
              href={`/dashboard/customer/bookings/${booking._id}`}
              className="rounded-lg border border-[#e5e7eb] px-3 py-1.5 font-heading text-[13px] font-semibold text-[#0a0a0a] transition-colors hover:border-[#509101] hover:text-[#509101]"
            >
              View
            </Link>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <DashboardHeader title="Dashboard Overview" user={user} />

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {bookings === null && !failed ? (
          loadingRows.concat(loadingRows.length).map((row) => (
            <Skeleton key={row} className="h-24 rounded-2xl bg-[#e6e6e6]" />
          ))
        ) : (
          <>
            <StatCard
              label="Total Bookings"
              value={String(rows.length)}
              icon={ClipboardList}
            />
            <StatCard
              label="Pending"
              value={String(rows.filter((b) => b.bookingStatus === "pending").length)}
              icon={Clock}
            />
            <StatCard
              label="Confirmed"
              value={String(
                rows.filter(
                  (b) =>
                    b.bookingStatus === "confirmed" ||
                    b.bookingStatus === "preparation" ||
                    b.bookingStatus === "in-progress",
                ).length,
              )}
              icon={ListChecks}
            />
            <StatCard label="Total Paid" value={`৳${money(paidTotal)}`} icon={Wallet} />
          </>
        )}
      </div>

      {/* Recent bookings */}
      <Section
        id="bookings"
        title="Recent bookings"
        description="Your latest booking requests and their live status."
        action={
          <Link
            href="/packages"
            className="font-heading text-[13px] font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            Explore packages
          </Link>
        }
      >
        {failed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4">
            <p className="flex items-center gap-2 font-heading text-[14px] text-[#6b7280]">
              <WifiOff className="size-4" aria-hidden="true" />
              Couldn&apos;t load your bookings.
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
        ) : bookings === null ? (
          <div className="space-y-3" aria-busy="true">
            {loadingRows.map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl bg-[#f0f0f0]" />
            ))}
          </div>
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            rowKey={(booking) => booking._id}
            minWidth={760}
            emptyTitle="No bookings yet"
            emptyDescription="Booking requests you send to catering managers will appear here."
          />
        )}
      </Section>

      <ProfileSection user={user} />
    </div>
  );
}
