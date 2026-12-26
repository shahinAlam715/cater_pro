"use client";

import { CheckCircle2, ListChecks, XCircle } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import { ApiError, api } from "@/lib/api";
import { useLanguage } from "@/lib/i18n/language-provider";

/** Wire shape of `POST /api/v1/bookings/:id/pay/verify` (server-priced). */
type VerifyResult = {
  data: {
    payment: { transactionId: string; amount: number; paidAt?: string };
  };
};

type ResultState =
  | { status: "verifying" }
  | { status: "success"; transactionId: string; amount: number; bookingId: string }
  /** `retryable` is false when the link itself is incomplete (no params). */
  | { status: "error"; message: string; retryable: boolean };

const money = (value: number): string => value.toLocaleString("en-US");

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#509101] px-6 py-3 font-heading text-[15px] font-semibold text-white transition-colors hover:bg-[#457f01]";
const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-line px-6 py-3 font-heading text-[15px] font-semibold text-ink transition-colors hover:bg-surface-2";

/**
 * Result panel for `/payment/success` — runs the server-side verification of
 * the Stripe Checkout redirect (`session_id` + `booking_id` carried on the
 * query). Verification is idempotent, so a refresh simply re-confirms the
 * same single payment record.
 */
export function PaymentSuccess() {
  const { t } = useLanguage();
  const [state, setState] = useState<ResultState>({ status: "verifying" });
  const [attempt, setAttempt] = useState(0);
  const reduceMotion = useReducedMotion();

  /** Result icon pops in with a spring (no motion for reduced-motion users). */
  const pop = {
    initial: reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5 },
    animate: { opacity: 1, scale: 1 },
    transition: reduceMotion
      ? { duration: 0.2 }
      : ({ type: "spring", stiffness: 260, damping: 16 } as const),
  };

  useEffect(() => {
    let cancelled = false;

    const query = new URLSearchParams(window.location.search);
    const sessionId = query.get("session_id");
    const bookingId = query.get("booking_id");

    // Missing params never reach the API — they resolve as an incomplete
    // link below (all setState happens in these async callbacks).
    const verification =
      sessionId && bookingId
        ? api.post<VerifyResult>(`/api/v1/bookings/${bookingId}/pay/verify`, { sessionId })
        : Promise.reject(new Error("incomplete-link"));

    verification
      .then((response) => {
        if (cancelled || !bookingId) return;
        setState({
          status: "success",
          transactionId: response.data.payment.transactionId,
          amount: response.data.payment.amount,
          bookingId,
        });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const incomplete = !(sessionId && bookingId);
        setState({
          status: "error",
          // Stored as a translation key (or a raw server message, which `t`
          // passes through unchanged) and translated at render time.
          message: incomplete
            ? "shop.pay.error.incomplete"
            : error instanceof ApiError
              ? error.message
              : "shop.pay.error.generic",
          retryable: !incomplete,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  /** Reset to the spinner, then re-run the verification effect. */
  function retry() {
    setState({ status: "verifying" });
    setAttempt((value) => value + 1);
  }

  if (state.status === "verifying") {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center" aria-busy="true">
        <Spinner className="size-8 text-[#509101]" />
        <p className="font-heading text-[15px] text-ink-2">
          {t("shop.pay.verifying")}
        </p>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <motion.span
          {...pop}
          className="flex size-16 items-center justify-center rounded-full bg-[#e6eddd]"
        >
          <CheckCircle2 className="size-8 text-[#509101]" aria-hidden="true" />
        </motion.span>
        <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-ink">
          {t("shop.pay.success.title")}
        </h1>
        <p className="font-heading text-[15px] leading-[1.6] text-ink-2">
          ৳{money(state.amount)} {t("shop.pay.received")}
        </p>
        <p className="rounded-lg bg-surface-2 px-4 py-2 font-mono text-[13px] text-ink-2">
          {t("shop.pay.transaction")} {state.transactionId}
        </p>

        <div className="mt-3 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/dashboard#mybookings" className={primaryButtonClass}>
            <ListChecks className="size-4" aria-hidden="true" />
            {t("shop.pay.view-bookings")}
          </Link>
          <Link
            href={`/dashboard/customer/bookings/${state.bookingId}`}
            className={secondaryButtonClass}
          >
            {t("shop.pay.view-details")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <motion.span
        {...pop}
        className="flex size-16 items-center justify-center rounded-full bg-[#fef2f2]"
      >
        <XCircle className="size-8 text-[#dc2626]" aria-hidden="true" />
      </motion.span>
      <h1 className="font-heading text-[26px] font-bold leading-[1.2] text-ink">
        {t("shop.pay.error.title")}
      </h1>
      <p className="max-w-sm font-heading text-[15px] leading-[1.6] text-ink-2">
        {t(state.message)}
      </p>

      <div className="mt-3 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/dashboard#mybookings" className={primaryButtonClass}>
          <ListChecks className="size-4" aria-hidden="true" />
          {t("shop.pay.view-bookings")}
        </Link>
        {state.retryable ? (
          <button type="button" onClick={retry} className={secondaryButtonClass}>
            {t("shop.pay.retry")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
