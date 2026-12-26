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
  PaymentStatusBadge,
} from "@/components/bookings/booking-status";
import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { menuItemImage } from "@/components/packages/menu-images";
import { shortId } from "@/components/dashboard/dashboard-parts";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";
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

const cardClass = "rounded-2xl border border-line bg-surface p-5";
const cardHeadingClass = "font-heading text-[17px] font-bold text-ink";
const labelClass = "font-heading text-[13px] font-medium text-ink-2";
const valueClass = "font-heading text-[15px] font-semibold text-ink";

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
  const { t } = useLanguage();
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
      toast.info(t("shop.book.pay-cancelled-toast"));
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
          toast.success(t("shop.book.pay-verified-toast"), {
            description: `${t("shop.pay.transaction")} ${response.data.payment.transactionId} · ৳${money(response.data.payment.amount)}`,
          });
        })
        .catch((error: unknown) => {
          toast.error(
            error instanceof ApiError
              ? error.message
              : t("shop.book.pay-verify-error"),
          );
        })
        .finally(() => setRetryKey((key) => key + 1));
    }
  }, [id, state, t]);

  const reload = (): void => {
    setState({ status: "loading" });
    setRetryKey((key) => key + 1);
  };

  async function handleCancel() {
    setAction("cancelling");
    try {
      await api.patch(`/api/v1/bookings/${id}/cancel`);
      toast.success(t("shop.book.cancel-toast"));
      setConfirmingCancel(false);
      reload();
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("shop.book.cancel-error"),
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
        toast.success(t("shop.book.already-paid"));
        reload();
        return;
      }
      // Full page navigation — Stripe's hosted checkout lives on its domain.
      window.location.href = response.data.url;
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : t("shop.book.pay-error"),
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
        <Skeleton className="h-4 w-40 bg-skeleton" />
        <Skeleton className="h-9 w-72 bg-skeleton" />
        <Skeleton className="h-36 w-full rounded-2xl bg-skeleton" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Skeleton className="h-64 w-full rounded-2xl bg-skeleton" />
            <Skeleton className="h-72 w-full rounded-2xl bg-skeleton" />
          </div>
          <div className="space-y-6">
            <Skeleton className="h-56 w-full rounded-2xl bg-skeleton" />
            <Skeleton className="h-40 w-full rounded-2xl bg-skeleton" />
          </div>
        </div>
      </div>
    );
  }

  if (state.status === "notfound") {
    return (
      <div>
        {backLink("/dashboard", t("shop.book.dashboard"))}
        <div className="mt-6">
          <EmptyState
            icon={Receipt}
            title={t("shop.book.notfound.title")}
            description={t("shop.book.notfound.desc")}
            action={
              <Link
                href="/packages"
                className="inline-block rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
              >
                {t("shop.book.notfound.browse")}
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
        {backLink("/dashboard", t("shop.book.dashboard"))}
        <div className="mt-6">
          <EmptyState
            icon={WifiOff}
            title={t("shop.book.error.title")}
            description={t("shop.pkg.error.desc")}
            action={
              <button
                type="button"
                onClick={reload}
                className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
              >
                <WifiOff className="size-4" aria-hidden="true" />
                {t("shop.pkg.retry")}
              </button>
            }
          />
        </div>
      </div>
    );
  }

  const { booking, package: pkg, manager, payment } = state.detail;
  const statusLabel = t(`status.${booking.bookingStatus}`);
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
        {pkg
          ? backLink(`/packages/${pkg._id}`, t("shop.book.back-to-package"))
          : backLink("/packages", t("shop.book.all-packages"))}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-ink sm:text-[30px]">
              {t("shop.book.title")} {shortId(booking._id)}
            </h1>
            <p className="mt-1 font-heading text-[13px] text-ink-2">
              {t("shop.book.booking-id")} {booking._id}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.bookingStatus} className="px-4 py-1.5 text-[14px]" />
            <PaymentStatusBadge status={booking.paymentStatus} className="px-4 py-1.5 text-[14px]" />
          </div>
        </div>
      </div>

      {/* Progress tracker */}
      <section className={cardClass} aria-label={t("shop.book.progress-aria")}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className={cardHeadingClass}>{t("shop.book.track")}</h2>
          <span className="font-heading text-[13px] text-ink-2">
            {booking.bookingStatus === "completed"
              ? t("shop.book.event-completed")
              : `${t("shop.book.current")} ${statusLabel}`}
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
              {t("shop.book.event-info")}
            </h2>
            <div className="space-y-3.5">
              <InfoRow label={t("shop.book.event-type")} value={booking.eventType} />
              <InfoRow label={t("shop.book.event-date")} value={formatDate(booking.eventDate)} />
              <InfoRow
                label={t("shop.book.location")}
                value={
                  <span className="inline-flex items-center gap-1.5 sm:justify-end">
                    <MapPin className="size-4 text-[#509101]" aria-hidden="true" />
                    {booking.eventLocation}
                  </span>
                }
              />
              <InfoRow
                label={t("shop.book.guests-label")}
                value={
                  <span className="inline-flex items-center gap-1.5 sm:justify-end">
                    <Users className="size-4 text-[#509101]" aria-hidden="true" />
                    {booking.guestCount} {t("shop.pkg.guests")}
                  </span>
                }
              />
              <div>
                <p className={cn(labelClass, "mb-1 flex items-center gap-1.5")}>
                  <NotebookPen className="size-3.5 text-[#509101]" aria-hidden="true" />
                  {t("shop.book.special-notes")}
                </p>
                <p className="rounded-lg bg-surface-2 p-3 font-heading text-[14px] leading-[1.6] text-ink-2">
                  {booking.specialRequirements || t("shop.book.none")}
                </p>
              </div>
            </div>
          </section>

          {/* Catering package */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4 flex items-center gap-2")}>
              <ChefHat className="size-5 text-[#509101]" aria-hidden="true" />
              {t("shop.book.package")}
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
                    <h3 className="font-heading text-[18px] font-bold text-ink">{pkg.name}</h3>
                    <span className="rounded-full bg-[#e6eddd] px-2.5 py-0.5 font-heading text-[12px] font-semibold text-[#457f01]">
                      {pkg.category}
                    </span>
                  </div>
                  <p className="mt-1.5 font-heading text-[14px] leading-[1.5] text-ink-2">
                    {pkg.description}
                  </p>
                  <p className="mt-2 font-heading text-[14px] font-medium text-ink-2">
                    <span className="text-[#509101]">৳{money(pkg.pricePerPerson)}</span> /{" "}
                    {t("shop.pkg.person")} · {t("shop.pkg.min")} {pkg.minimumGuests}{" "}
                    {t("shop.pkg.guests")}
                  </p>
                  {manager && (
                    <p className="mt-2 font-heading text-[13px] text-ink-2">
                      {t("shop.book.managed-by")}{" "}
                      <span className="font-semibold text-ink">
                        {manager.businessName ?? manager.name}
                      </span>
                      {manager.address ? ` · ${manager.address}` : ""}
                    </p>
                  )}
                  <Link
                    href={`/packages/${pkg._id}`}
                    className="mt-3 inline-block rounded-lg border border-[#509101] px-4 py-1.5 font-heading text-[13px] font-semibold text-[#509101] transition-colors hover:bg-[#509101] hover:text-white"
                  >
                    {t("shop.book.view-package")}
                  </Link>
                </div>
              </div>
            ) : (
              <p className="font-heading text-[14px] text-ink-2">
                {t("shop.book.package-gone")}
              </p>
            )}
          </section>

          {/* Included menu */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4")}>{t("shop.pkg.menu.title")}</h2>
            {!pkg || pkg.menuItems.length === 0 ? (
              <p className="font-heading text-[14px] text-ink-2">
                {t("shop.book.menu-empty")}
              </p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {pkg.menuItems.map((item, index) => (
                  <li
                    key={`${item.name}-${index}`}
                    className="flex gap-3 rounded-xl border border-line bg-surface-2 p-3"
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
                        <h3 className="font-heading text-[14px] font-semibold text-ink">
                          {item.name}
                        </h3>
                        <span className="rounded-full bg-[#e6eddd] px-2 py-0.5 font-heading text-[11px] font-semibold text-[#457f01]">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 font-heading text-[12px] leading-[1.5] text-ink-2">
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
              {t("shop.book.payment")}
            </h2>

            <div className="space-y-3">
              <InfoRow
                label={t("shop.book.price-per-person")}
                value={`৳${money(booking.pricePerPerson)}`}
              />
              <InfoRow label={t("shop.book.guests")} value={String(booking.guestCount)} />
              <div className="flex items-center justify-between border-t border-line pt-3">
                <span className="font-heading text-[15px] font-semibold text-ink">
                  {t("shop.book.total")}
                </span>
                <span className="font-heading text-[22px] font-bold text-[#509101]">
                  ৳{money(booking.totalAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className={labelClass}>{t("shop.book.payment-status")}</span>
                <PaymentStatusBadge status={booking.paymentStatus} />
              </div>

              {payment && (
                <div className="space-y-2 rounded-lg bg-surface-2 p-3">
                  <InfoRow label={t("shop.book.transaction-id")} value={payment.transactionId} />
                  <InfoRow
                    label={t("shop.book.amount")}
                    value={`৳${money(payment.amount)} ${payment.currency}`}
                  />
                  {payment.paidAt && (
                    <InfoRow label={t("shop.book.paid-at")} value={formatDateTime(payment.paidAt)} />
                  )}
                </div>
              )}

              <p className="flex items-start gap-2 font-heading text-[13px] leading-[1.5] text-ink-2">
                <Info className="mt-0.5 size-4 shrink-0 text-[#509101]" aria-hidden="true" />
                {t("shop.book.no-advance")}
              </p>
            </div>

            {canPay && (
              <button
                type="button"
                onClick={handlePay}
                disabled={action === "paying"}
                className="mt-4 w-full rounded-lg bg-[#509101] py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {action === "paying"
                  ? t("shop.book.paying")
                  : `${t("shop.book.pay")} ৳${money(booking.totalAmount)}`}
              </button>
            )}
            {!canPay && booking.paymentStatus === "paid" && (
              <p className="mt-4 rounded-lg bg-[#e6eddd] px-3 py-2 text-center font-heading text-[13px] font-semibold text-[#457f01]">
                {t("shop.book.fully-paid")}
              </p>
            )}
            {booking.bookingStatus !== "completed" && booking.paymentStatus !== "paid" && (
              <p className="mt-4 rounded-lg border border-dashed border-line px-3 py-2 text-center font-heading text-[13px] text-ink-2">
                {t("shop.book.pay-unlocks")}
              </p>
            )}
          </section>

          {/* Cancel (pending only) */}
          {canCancel && (
            <section className={cardClass}>
              <h2 className={cn(cardHeadingClass, "mb-2")}>{t("shop.book.cancel.title")}</h2>
              {!confirmingCancel ? (
                <>
                  <p className="mb-3 font-heading text-[13px] leading-[1.5] text-ink-2">
                    {t("shop.book.cancel.desc")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(true)}
                    className="w-full rounded-lg border border-[#dc2626] py-2.5 font-heading text-[14px] font-semibold text-[#dc2626] transition-colors hover:bg-[#dc2626] hover:text-white"
                  >
                    {t("shop.book.cancel.button")}
                  </button>
                </>
              ) : (
                <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
                  <p className="font-heading text-[14px] font-semibold text-[#b91c1c]">
                    {t("shop.book.cancel.confirm")}
                  </p>
                  <p className="mt-1 font-heading text-[13px] text-ink-2">
                    {t("shop.book.cancel.irreversible")}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={handleCancel}
                      disabled={action === "cancelling"}
                      className="flex-1 rounded-lg bg-[#dc2626] py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#b91c1c] disabled:opacity-60"
                    >
                      {action === "cancelling"
                        ? t("shop.book.cancel.cancelling")
                        : t("shop.book.cancel.yes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={action === "cancelling"}
                      className="flex-1 rounded-lg border border-line bg-surface py-2 font-heading text-[14px] font-semibold text-ink transition-colors hover:bg-surface-hover disabled:opacity-60"
                    >
                      {t("shop.book.cancel.keep")}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Booking summary */}
          <section className={cardClass}>
            <h2 className={cn(cardHeadingClass, "mb-4")}>{t("shop.book.summary")}</h2>
            <div className="space-y-3">
              <InfoRow
                label={t("shop.book.status")}
                value={<BookingStatusBadge status={booking.bookingStatus} />}
              />
              <InfoRow
                label={t("shop.book.requested")}
                value={booking.createdAt ? formatDateTime(booking.createdAt) : "—"}
              />
              <InfoRow
                label={t("shop.book.updated")}
                value={booking.updatedAt ? formatDateTime(booking.updatedAt) : "—"}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
