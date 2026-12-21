"use client";

import type { BookingDetailResponse } from "@caterpro/shared";
import {
  ArrowLeft,
  Calendar,
  ChefHat,
  CreditCard,
  Info,
  MapPin,
  NotebookPen,
  Receipt,
  Users,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  BookingProgress,
  BookingStatusBadge,
  BOOKING_STATUS_LABELS,
  PaymentStatusBadge,
} from "@/components/bookings/booking-status";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { menuItemImage } from "@/components/packages/menu-images";
import { shortId } from "@/components/dashboard/dashboard-parts";
import { ApiError, api } from "@/lib/api";
import { cn } from "@/lib/utils";

type DetailsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "notfound" }
  | { status: "ready"; detail: BookingDetailResponse["data"] };

const money = (value: number): string => value.toLocaleString("en-US");

const formatDate = (value: string): string =>
  new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

const formatDateTime = (value: string): string =>
  new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const cardClass = "rounded-2xl border border-[#eaeaea] bg-white p-5";
const cardHeadingClass = "font-heading text-[17px] font-bold text-[#0a0a0a]";
const labelClass = "font-heading text-[13px] font-medium text-[#666666]";
const valueClass = "font-heading text-[15px] font-semibold text-[#0a0a0a]";

/** One label/value row used across the info cards. */
function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <span className={labelClass}>{label}</span>
      <span className={cn(valueClass, "sm:text-right")}>{value}</span>
    </div>
  );
}

/**
 * Dashboard booking details — package, menu, event info, price, status
 * tracker, payment, plus cancel (while pending) and pay (after Completed).
 */
export function BookingDetails() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { user } = useAuth();

  const [state, setState] = useState<DetailsState>({ status: "loading" });
  const [retryKey, setRetryKey] = useState(0);
  const [action, setAction] = useState<"idle" | "cancelling" | "paying">("idle");
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api
      .get<BookingDetailResponse>(`/api/v1/bookings/${id}`)
      .then((response) => {
        if (!cancelled) setState({ status: "ready", detail: response.data });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 404) {
          setState({ status: "notfound" });
        } else {
          setState({ status: "error" });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, retryKey]);

  // Live status: the manager's Confirm/In Progress/Complete (and the Pay
  // button it unlocks) must appear here without a manual refresh. Silent —
  // only replaces an already-loaded snapshot, never touches loading/error.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      api
        .get<BookingDetailResponse>(`/api/v1/bookings/${id}`)
        .then((response) =>
          setState((prev) =>
            prev.status === "ready" ? { status: "ready", detail: response.data } : prev,
          ),
        )
        .catch(() => {
          /* keep the last snapshot */
        });
    }, 5_000);
    return () => clearInterval(timer);
  }, [id]);

  // Stripe Checkout sends the browser back with ?payment=success&session_id=…
  // (or ?payment=cancelled). Parsed from window.location.search to avoid a
  // useSearchParams/Suspense boundary; the verify call re-checks the session
  // with Stripe and is idempotent server-side. Runs once the first snapshot
  // is in, so its refresh can't be overwritten by the initial fetch.
  useEffect(() => {
    if (state.status !== "ready") return;

    const params = new URLSearchParams(window.location.search);
    const outcome = params.get("payment");
    if (!outcome) return;

    // Strip the query so a refresh doesn't replay the flow.
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);

    if (outcome === "cancelled") {
      toast.info("Payment cancelled — you can pay anytime after the event completes.");
      return;
    }

    const sessionId = params.get("session_id");
    if (outcome === "success" && sessionId) {
      api
        .post<{ data: { payment: { transactionId: string; amount: number } } }>(
          `/api/v1/bookings/${id}/pay/verify`,
          { sessionId },
        )
        .then((response) => {
          toast.success("Payment verified — thank you!", {
            description: `Transaction ${response.data.payment.transactionId} · ৳${money(response.data.payment.amount)}`,
          });
        })
        .catch((error: unknown) => {
          toast.error(
            error instanceof ApiError
              ? error.message
              : "The payment could not be verified. Please contact support.",
          );
        })
        .finally(() => setRetryKey((key) => key + 1));
    }
  }, [id, state]);

  const reload = (): void => {
    setState({ status: "loading" });
    setRetryKey((key) => key + 1);
  };

  async function handleCancel() {
    setAction("cancelling");
    try {
      await api.patch(`/api/v1/bookings/${id}/cancel`);
      toast.success("Booking request cancelled.");
      setConfirmingCancel(false);
      reload();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not cancel the booking. Please try again.",
      );
    } finally {
      setAction("idle");
    }
  }

  async function handlePay() {
    setAction("paying");
    try {
      const response = await api.post<{
        data: { url: string | null; alreadyPaid: boolean };
      }>(`/api/v1/bookings/${id}/pay`);
      if (response.data.alreadyPaid || !response.data.url) {
        // Stripe already captured the money (e.g. a redirect was missed).
        toast.success("This booking has already been paid.");
        reload();
        return;
      }
      // Full page navigation — Stripe's hosted checkout lives on its domain.
      window.location.href = response.data.url;
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Could not start the payment. Please try again.",
      );
    } finally {
      setAction("idle");
    }
  }

  const backLink = (href: string, label: string) => (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 font-heading text-[14px] font-semibold text-[#509101] transition-colors hover:text-[#457f01]"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-4 w-40 bg-[#e6e6e6]" />
        <Skeleton className="h-9 w-72 bg-[#e6e6e6]" />
        <Skeleton className="h-36 w-full rounded-2xl bg-[#e6e6e6]" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Skeleton className="h-64 w-full rounded-2xl bg-[#e6e6e6]" />
            <Skeleton className="h-72 w-full rounded-2xl bg-[#e6e6e6]" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-56 w-full rounded-2xl bg-[#e6e6e6]" />
            <Skeleton className="h-40 w-full rounded-2xl bg-[#e6e6e6]" />
          </div>
        </div>
      </div>
    );
  }

  if (state.status === "notfound") {
    return (
      <div>
        {backLink("/dashboard", "Dashboard")}
        <div className="mt-6">
          <EmptyState
            icon={Receipt}
            title="Booking not found"
            description="This booking doesn't exist, or it belongs to another account."
            action={
              <Link
                href="/packages"
                className="inline-block rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
              >
                Browse packages
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div>
        {backLink("/dashboard", "Dashboard")}
        <div className="mt-6">
          <EmptyState
            icon={WifiOff}
            title="Couldn't load this booking"
            description="The server didn't respond. Check that the API is running, then try again."
            action={
              <button
                type="button"
                onClick={reload}
                className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
              >
                <WifiOff className="size-4" aria-hidden="true" />
                Try again
              </button>
            }
          />
        </div>
      </div>
    );
  }

  const { booking, package: pkg, manager, payment } = state.detail;
  // Cancel/pay are customer actions — the API enforces ownership too
  // (`assertOwner`), but the buttons must not render for a manager or
  // admin viewing the booking from their dashboard.
  const isOwner = user !== null && user.id === booking.customerId;
  const canCancel = isOwner && booking.bookingStatus === "pending";
  const canPay = isOwner && booking.bookingStatus === "completed" && booking.paymentStatus !== "paid";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        {pkg ? backLink(`/packages/${pkg._id}`, "Back to package") : backLink("/packages", "All packages")}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-[#0a0a0a] sm:text-[30px]">
              Booking {shortId(booking._id)}
            </h1>
            <p className="mt-1 font-heading text-[13px] text-[#666666]">
              Booking ID: {booking._id}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.bookingStatus} className="px-4 py-1.5 text-[14px]" />
            <PaymentStatusBadge status={booking.paymentStatus} className="px-4 py-1.5 text-[14px]" />
          </div>
        </div>
      </div>

      {/* Progress tracker */}
      <section className={cardClass} aria-label="Booking progress">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className={cardHeadingClass}>Track progress</h2>
          <span className="font-heading text-[13px] text-[#666666]">
            {booking.bookingStatus === "completed"
              ? "Event completed"
              : `Current: ${BOOKING_STATUS_LABELS[booking.bookingStatus]}`}
          </span>
        </div>
        <BookingProgress status={booking.bookingStatus} />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: event + package + menu */}
        <div className="space-y-6 lg:col-span-2">
          {/* Event information */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4 flex items-center gap-2")}>
              <Calendar className="size-5 text-[#509101]" aria-hidden="true" />
              Event information
            </h2>
            <div className="space-y-3.5">
              <InfoRow label="Event type" value={booking.eventType} />
              <InfoRow label="Event date" value={formatDate(booking.eventDate)} />
              <InfoRow
                label="Location"
                value={
                  <span className="inline-flex items-center gap-1.5 sm:justify-end">
                    <MapPin className="size-4 text-[#509101]" aria-hidden="true" />
                    {booking.eventLocation}
                  </span>
                }
              />
              <InfoRow
                label="Number of guests"
                value={
                  <span className="inline-flex items-center gap-1.5 sm:justify-end">
                    <Users className="size-4 text-[#509101]" aria-hidden="true" />
                    {booking.guestCount} guests
                  </span>
                }
              />
              <div>
                <p className={cn(labelClass, "mb-1 flex items-center gap-1.5")}>
                  <NotebookPen className="size-3.5 text-[#509101]" aria-hidden="true" />
                  Special notes
                </p>
                <p className="rounded-lg bg-[#f9f9f9] p-3 font-heading text-[14px] leading-[1.6] text-[#5c5c5c]">
                  {booking.specialRequirements || "None"}
                </p>
              </div>
            </div>
          </section>

          {/* Catering package */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4 flex items-center gap-2")}>
              <ChefHat className="size-5 text-[#509101]" aria-hidden="true" />
              Catering package
            </h2>

            {pkg ? (
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-[#e6eddd] sm:aspect-square sm:w-40">
                  {pkg.image ? (
                    <Image
                      src={pkg.image}
                      alt={pkg.name}
                      fill
                      sizes="(min-width: 640px) 160px, 100vw"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center">
                      <ChefHat className="size-8 text-[#509101]" aria-hidden="true" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-heading text-[18px] font-bold text-[#0a0a0a]">{pkg.name}</h3>
                    <span className="rounded-full bg-[#e6eddd] px-2.5 py-0.5 font-heading text-[12px] font-semibold text-[#457f01]">
                      {pkg.category}
                    </span>
                  </div>
                  <p className="mt-1.5 font-heading text-[14px] leading-[1.5] text-[#666666]">
                    {pkg.description}
                  </p>
                  <p className="mt-2 font-heading text-[14px] font-medium text-[#5c5c5c]">
                    <span className="text-[#509101]">৳{money(pkg.pricePerPerson)}</span> / person ·
                    min {pkg.minimumGuests} guests
                  </p>
                  {manager && (
                    <p className="mt-2 font-heading text-[13px] text-[#666666]">
                      Managed by{" "}
                      <span className="font-semibold text-[#0a0a0a]">
                        {manager.businessName ?? manager.name}
                      </span>
                      {manager.address ? ` · ${manager.address}` : ""}
                    </p>
                  )}
                  <Link
                    href={`/packages/${pkg._id}`}
                    className="mt-3 inline-block rounded-lg border border-[#509101] px-4 py-1.5 font-heading text-[13px] font-semibold text-[#509101] transition-colors hover:bg-[#509101] hover:text-white"
                  >
                    View package
                  </Link>
                </div>
              </div>
            ) : (
              <p className="font-heading text-[14px] text-[#666666]">
                The package for this booking is no longer available.
              </p>
            )}
          </section>

          {/* Included menu */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4")}>Included menu</h2>
            {!pkg || pkg.menuItems.length === 0 ? (
              <p className="font-heading text-[14px] text-[#666666]">
                No menu items are listed for this package.
              </p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {pkg.menuItems.map((item, index) => (
                  <li
                    key={`${item.name}-${index}`}
                    className="flex gap-3 rounded-xl border border-[#eaeaea] bg-[#f9f9f9] p-3"
                  >
                    <div className="relative aspect-square size-16 shrink-0 overflow-hidden rounded-lg bg-[#e6eddd]">
                      <Image
                        src={menuItemImage(item)}
                        alt={item.name}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-[14px] font-semibold text-[#0a0a0a]">
                          {item.name}
                        </h3>
                        <span className="rounded-full bg-[#e6eddd] px-2 py-0.5 font-heading text-[11px] font-semibold text-[#457f01]">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 font-heading text-[12px] leading-[1.5] text-[#666666]">
                        {item.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right: payment + booking summary */}
        <div className="space-y-6">
          {/* Payment summary */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4 flex items-center gap-2")}>
              <CreditCard className="size-5 text-[#509101]" aria-hidden="true" />
              Payment
            </h2>

            <div className="space-y-3">
              <InfoRow label="Price per person" value={`৳${money(booking.pricePerPerson)}`} />
              <InfoRow label="Guests" value={String(booking.guestCount)} />
              <div className="flex items-center justify-between border-t border-[#eaeaea] pt-3">
                <span className="font-heading text-[15px] font-semibold text-[#0a0a0a]">
                  Total amount
                </span>
                <span className="font-heading text-[22px] font-bold text-[#509101]">
                  ৳{money(booking.totalAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className={labelClass}>Payment status</span>
                <PaymentStatusBadge status={booking.paymentStatus} />
              </div>

              {payment && (
                <div className="space-y-2 rounded-lg bg-[#f9f9f9] p-3">
                  <InfoRow label="Transaction ID" value={payment.transactionId} />
                  <InfoRow label="Amount" value={`৳${money(payment.amount)} ${payment.currency}`} />
                  {payment.paidAt && (
                    <InfoRow label="Paid at" value={formatDateTime(payment.paidAt)} />
                  )}
                </div>
              )}

              <p className="flex items-start gap-2 font-heading text-[13px] leading-[1.5] text-[#666666]">
                <Info className="mt-0.5 size-4 shrink-0 text-[#509101]" aria-hidden="true" />
                No advance payment. You pay after the event is completed.
              </p>
            </div>

            {canPay && (
              <button
                type="button"
                onClick={handlePay}
                disabled={action === "paying"}
                className="mt-4 w-full rounded-lg bg-[#509101] py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {action === "paying" ? "Processing…" : `Pay ৳${money(booking.totalAmount)}`}
              </button>
            )}
            {!canPay && booking.paymentStatus === "paid" && (
              <p className="mt-4 rounded-lg bg-[#e6eddd] px-3 py-2 text-center font-heading text-[13px] font-semibold text-[#457f01]">
                Fully paid — thank you!
              </p>
            )}
            {booking.bookingStatus !== "completed" && booking.paymentStatus !== "paid" && (
              <p className="mt-4 rounded-lg border border-dashed border-[#e5e7eb] px-3 py-2 text-center font-heading text-[13px] text-[#6b7280]">
                Payment unlocks when the Catering Manager marks the event as Completed.
              </p>
            )}
          </section>

          {/* Cancel (pending only) */}
          {canCancel && (
            <section className={cardClass}>
              <h2 className={cn(cardHeadingClass, "mb-2")}>Changed your plans?</h2>
              {!confirmingCancel ? (
                <>
                  <p className="mb-3 font-heading text-[13px] leading-[1.5] text-[#666666]">
                    You can cancel this request while it is still pending.
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(true)}
                    className="w-full rounded-lg border border-[#dc2626] py-2.5 font-heading text-[14px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white"
                  >
                    Cancel booking request
                  </button>
                </>
              ) : (
                <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
                  <p className="font-heading text-[14px] font-semibold text-[#b91c1c]">
                    Cancel this booking request?
                  </p>
                  <p className="mt-1 font-heading text-[13px] text-[#666666]">
                    This cannot be undone.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={action === "cancelling"}
                      className="flex-1 rounded-lg bg-[#dc2626] py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#b91c1c] disabled:opacity-60"
                    >
                      {action === "cancelling" ? "Cancelling…" : "Yes, cancel it"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={action === "cancelling"}
                      className="flex-1 rounded-lg border border-[#e5e7eb] bg-white py-2 font-heading text-[14px] font-semibold text-[#0a0a0a] transition-colors hover:bg-[#f5f5f5] disabled:opacity-60"
                    >
                      Keep booking
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Booking summary */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4")}>Booking summary</h2>
            <div className="space-y-3">
              <InfoRow label="Status" value={<BookingStatusBadge status={booking.bookingStatus} />} />
              <InfoRow
                label="Requested"
                value={booking.createdAt ? formatDateTime(booking.createdAt) : "—"}
              />
              <InfoRow
                label="Last updated"
                value={booking.updatedAt ? formatDateTime(booking.updatedAt) : "—"}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
