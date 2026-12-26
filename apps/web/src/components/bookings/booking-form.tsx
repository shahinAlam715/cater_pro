"use client";

import { createBookingSchema, type Booking, type CateringPackage } from "@caterpro/shared";
import { ArrowLeft, Info, LogIn, WifiOff } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth/auth-provider";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";
import { zodFieldErrors } from "@/lib/validation";

/** Money display: `102000` → `102,000` (matches the design mockup). */
const money = (value: number): string => value.toLocaleString("en-US");

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 font-heading text-[15px] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none";

const labelClass = "block font-heading text-[14px] font-semibold text-ink";

type FormState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; pkg: CateringPackage };

/**
 * Booking request form (`Booking Details.pdf`).
 *
 * The price fields are display-only: the API recomputes `pricePerPerson` and
 * `totalAmount` from the package document, so whatever the form sends (or
 * tampers with) cannot change what the customer owes.
 */
export function BookingForm() {
  const { t } = useLanguage();
  const params = useParams<{ id: string }>();
  const packageId = params.id;
  const router = useRouter();
  const { status: authStatus } = useAuth();

  const [state, setState] = useState<FormState>({ status: "loading" });
  const [retryKey, setRetryKey] = useState(0);

  const [eventType, setEventType] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventLocation, setEventLocation] = useState("");
  const [guestCount, setGuestCount] = useState("");
  const [specialRequirements, setSpecialRequirements] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    api
      .get<{ data: { package: CateringPackage } }>(`/api/v1/services/${packageId}`)
      .then((response) => {
        if (!cancelled) setState({ status: "ready", pkg: response.data.package });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [packageId, retryKey]);

  const pkg = state.status === "ready" ? state.pkg : null;
  const today = new Date().toISOString().slice(0, 10);
  const guests = Number.parseInt(guestCount, 10);
  const total = pkg && guests > 0 ? pkg.pricePerPerson * guests : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pkg) return;

    const parsed = createBookingSchema.safeParse({
      packageId,
      eventType,
      eventDate,
      eventLocation,
      guestCount,
      specialRequirements: specialRequirements.trim() || undefined,
    });

    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }
    if (parsed.data.guestCount < pkg.minimumGuests) {
      setFieldErrors({
        guestCount: `${pkg.name} ${t("shop.book.min-guests-req")} ${pkg.minimumGuests} ${t("shop.pkg.guests")}${t("shop.book.min-guests-end")}`,
      });
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await api.post<{ data: Booking }>("/api/v1/bookings", parsed.data);
      toast.success(t("shop.book.toast.submitted"), {
        description: t("shop.book.toast.submitted-desc"),
      });
      router.push(`/dashboard/customer/bookings/${response.data._id}`);
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : t("shop.book.toast.submit-error");
      toast.error(message);
      setSubmitting(false);
    }
  }

  const backLink = (
    <Link
      href={`/packages/${packageId}`}
      className="inline-flex items-center gap-1.5 font-heading text-[14px] font-semibold text-[#509101] transition-colors hover:text-[#457f01]"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {t("shop.book.back-to-package")}
    </Link>
  );

  if (state.status === "loading") {
    return (
      <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8" aria-busy="true">
        <Skeleton className="h-4 w-32 bg-skeleton" />
        <Skeleton className="mt-6 h-9 w-2/3 bg-skeleton" />
        <div className="mt-6 space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-16 w-full bg-skeleton" />
            <Skeleton className="h-16 w-full bg-skeleton" />
          </div>
          <Skeleton className="h-16 w-full bg-skeleton" />
          <Skeleton className="h-16 w-full bg-skeleton" />
          <Skeleton className="h-24 w-full bg-skeleton" />
          <Skeleton className="h-24 w-full bg-skeleton" />
          <Skeleton className="h-12 w-full bg-skeleton" />
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8">
        {backLink}
        <div className="mt-6">
          <EmptyState
            icon={WifiOff}
            title={t("shop.pkg.error.load-title")}
            description={t("shop.pkg.error.desc")}
            action={
              <button
                type="button"
                onClick={() => {
                  setState({ status: "loading" });
                  setRetryKey((key) => key + 1);
                }}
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

  // The booking needs an authenticated customer (the dashboard owns it after).
  if (authStatus === "loading") {
    return (
      <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8" aria-busy="true">
        <Skeleton className="h-4 w-32 bg-skeleton" />
        <Skeleton className="mt-6 h-9 w-2/3 bg-skeleton" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl bg-skeleton" />
      </div>
    );
  }

  if (authStatus === "unauthenticated") {
    return (
      <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8">
        {backLink}
        <div className="mt-6">
          <EmptyState
            icon={LogIn}
            title={t("shop.book.auth.title")}
            description={t("shop.book.auth.desc")}
            action={
              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link
                  href={`/login?next=/packages/${packageId}/book`}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#509101] px-5 py-2 font-heading text-[14px] font-semibold text-white transition-colors hover:bg-[#457f01]"
                >
                  <LogIn className="size-4" aria-hidden="true" />
                  {t("shop.book.auth.signin")}
                </Link>
                <Link
                  href={`/register?next=/packages/${packageId}/book`}
                  className="font-heading text-[14px] font-semibold text-[#509101] underline-offset-4 hover:underline"
                >
                  {t("shop.book.auth.register")}
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[760px] px-5 py-8 sm:px-8">
      {backLink}

      {/* "Book: <package name>" — heading from the design */}
      <h1 className="mt-5 font-heading text-[26px] font-bold leading-[1.2] text-ink sm:text-[30px]">
        {t("shop.book.heading")} <span className="text-[#509101]">{pkg?.name}</span>
      </h1>
      <p className="mt-2 font-heading text-[14px] text-ink-2">
        {pkg?.category} · {money(pkg?.pricePerPerson ?? 0)} {t("shop.pkg.per-person")} ·{" "}
        {t("shop.book.min-guests")} {pkg?.minimumGuests} {t("shop.pkg.guests")}
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-7"
      >
        {/* Event type · Event date */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="event-type" className={labelClass}>
              {t("shop.book.event-type")}
            </label>
            <input
              id="event-type"
              type="text"
              value={eventType}
              onChange={(event) => setEventType(event.target.value)}
              placeholder={t("shop.book.event-type.placeholder")}
              aria-invalid={fieldErrors.eventType ? true : undefined}
              className={`${inputClass} mt-2 ${fieldErrors.eventType ? "border-[#dc2626]" : ""}`}
            />
            {fieldErrors.eventType && (
              <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
                {fieldErrors.eventType}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="event-date" className={labelClass}>
              {t("shop.book.event-date")}
            </label>
            <input
              id="event-date"
              type="date"
              min={today}
              value={eventDate}
              onChange={(event) => setEventDate(event.target.value)}
              aria-invalid={fieldErrors.eventDate ? true : undefined}
              className={`${inputClass} mt-2 ${fieldErrors.eventDate ? "border-[#dc2626]" : ""}`}
            />
            {fieldErrors.eventDate && (
              <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
                {fieldErrors.eventDate}
              </p>
            )}
          </div>
        </div>

        {/* Location */}
        <div>
          <label htmlFor="event-location" className={labelClass}>
            {t("shop.book.location")}
          </label>
          <input
            id="event-location"
            type="text"
            value={eventLocation}
            onChange={(event) => setEventLocation(event.target.value)}
            placeholder={t("shop.book.location.placeholder")}
            aria-invalid={fieldErrors.eventLocation ? true : undefined}
            className={`${inputClass} mt-2 ${fieldErrors.eventLocation ? "border-[#dc2626]" : ""}`}
          />
          {fieldErrors.eventLocation && (
            <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
              {fieldErrors.eventLocation}
            </p>
          )}
        </div>

        {/* Guests */}
        <div>
          <label htmlFor="guest-count" className={labelClass}>
            {t("shop.book.guests-label")} ({t("shop.pkg.min")} {pkg?.minimumGuests})
          </label>
          <input
            id="guest-count"
            type="number"
            min={1}
            inputMode="numeric"
            value={guestCount}
            onChange={(event) => setGuestCount(event.target.value)}
            placeholder={String(pkg?.minimumGuests ?? "")}
            aria-invalid={fieldErrors.guestCount ? true : undefined}
            className={`${inputClass} mt-2 ${fieldErrors.guestCount ? "border-[#dc2626]" : ""}`}
          />
          {fieldErrors.guestCount && (
            <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
              {fieldErrors.guestCount}
            </p>
          )}
        </div>

        {/* Special instructions */}
        <div>
          <label htmlFor="special-requirements" className={labelClass}>
            {t("shop.book.special")}
          </label>
          <textarea
            id="special-requirements"
            rows={3}
            value={specialRequirements}
            onChange={(event) => setSpecialRequirements(event.target.value)}
            placeholder={t("shop.book.special.placeholder")}
            aria-invalid={fieldErrors.specialRequirements ? true : undefined}
            className={`mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-heading text-[15px] text-ink placeholder:text-ink-3 focus:border-[#509101] focus:outline-none ${
              fieldErrors.specialRequirements ? "border-[#dc2626]" : ""
            }`}
          />
          {fieldErrors.specialRequirements && (
            <p role="alert" className="mt-1 font-heading text-[13px] text-[#dc2626]">
              {fieldErrors.specialRequirements}
            </p>
          )}
        </div>

        {/* Price summary — display only; the server computes the real amount */}
        <div className="rounded-xl border border-line bg-surface-2 p-4">
          <div className="flex items-center justify-between font-heading text-[15px] text-ink-2">
            <span>{t("shop.book.price-per-person")}</span>
            <span className="font-semibold text-ink">
              ৳{money(pkg?.pricePerPerson ?? 0)}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 font-heading text-[17px]">
            <span className="font-semibold text-ink">{t("shop.book.total")}</span>
            <span className="font-bold text-[#509101]">৳{money(total)}</span>
          </div>
          <p className="mt-3 flex items-start gap-2 font-heading text-[13px] leading-[1.5] text-ink-2">
            <Info className="mt-0.5 size-4 shrink-0 text-[#509101]" aria-hidden="true" />
            {t("shop.book.no-advance")}
          </p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-[#509101] py-3.5 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-10"
        >
          {submitting ? t("shop.book.submitting") : t("shop.book.submit")}
        </button>
      </form>
    </div>
  );
}
