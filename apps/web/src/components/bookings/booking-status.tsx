"use client";

import type { BookingStatus, PaymentStatus } from "@caterpro/shared";
import { Ban, Calendar, Check, CheckCheck, Clock } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n/language-provider";

/** Human labels for every booking status (single source: shared enum). */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  "in-progress": "In Progress",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const STATUS_STYLES: Record<BookingStatus, string> = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  confirmed: "bg-[#dbeafe] text-[#1d4ed8]",
  "in-progress": "bg-[#e0e7ff] text-[#4338ca]",
  completed: "bg-[#e6eddd] text-[#457f01]",
  rejected: "bg-[#fee2e2] text-[#b91c1c]",
  cancelled: "bg-surface-hover text-ink-2",
};

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  paid: "bg-[#e6eddd] text-[#457f01]",
  failed: "bg-[#fee2e2] text-[#b91c1c]",
  refunded: "bg-[#dbeafe] text-[#1d4ed8]",
};

const badgeClass =
  "inline-flex w-fit items-center rounded-full px-3 py-1 font-heading text-[13px] font-semibold leading-[1.4]";

export function BookingStatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const { t } = useLanguage();
  return (
    <span className={cn(badgeClass, STATUS_STYLES[status], className)}>
      {t(`status.${status}`)}
    </span>
  );
}

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const { t } = useLanguage();
  // `pending` shows as "Unpaid" (the customer-facing wording); every other
  // status maps 1:1 onto the shared `status.*` keys.
  const label = status === "pending" ? t("status.unpaid") : t(`status.${status}`);
  return <span className={cn(badgeClass, PAYMENT_STYLES[status], className)}>{label}</span>;
}

/* ------------------------------------------------------------------ */
/* Progress tracker                                                     */
/* ------------------------------------------------------------------ */

const TRACK_STEPS = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "confirmed", label: "Confirmed", icon: Check },
  { key: "in-progress", label: "In Progress", icon: Calendar },
  { key: "completed", label: "Completed", icon: CheckCheck },
] as const satisfies ReadonlyArray<{ key: BookingStatus; label: string; icon: typeof Clock }>;

/**
 * Booking/event progress. Active and past steps are green, upcoming steps
 * grey; `cancelled` / `rejected` show a terminal banner instead.
 */
export function BookingProgress({ status }: { status: BookingStatus }) {
  const { t } = useLanguage();
  const reduceMotion = useReducedMotion();

  if (status === "cancelled" || status === "rejected") {
    const isCancelled = status === "cancelled";
    return (
      <div
        role="status"
        className={cn(
          "flex items-center gap-3 rounded-xl border p-4",
          isCancelled
            ? "border-line bg-surface-2 text-ink-2"
            : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]",
        )}
      >
        <Ban className="size-5 shrink-0" aria-hidden="true" />
        <p className="font-heading text-[14px] leading-[1.5]">
          {isCancelled ? t("shop.book.cancelled-banner") : t("shop.book.rejected-banner")}
        </p>
      </div>
    );
  }

  const currentIndex = TRACK_STEPS.findIndex((step) => step.key === status);
  const statusLabel = t(`status.${status}`);

  return (
    <ol
      className="grid grid-cols-4 gap-1 sm:gap-2"
      aria-label={`${t("shop.book.progress-aria")}: ${statusLabel}`}
    >
      {TRACK_STEPS.map((step, index) => {
        const isDone = index <= currentIndex;
        const isCurrent = index === currentIndex;
        const Icon = step.icon;

        return (
          <li
            key={step.key}
            className="relative flex flex-col items-center text-center"
            aria-current={isCurrent ? "step" : undefined}
          >
            {/* connector line between steps — grows left→right on reveal and
                cross-fades grey→green as the booking advances (live poll) */}
            {index > 0 && (
              <motion.span
                aria-hidden="true"
                initial={reduceMotion ? false : { scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{
                  duration: 0.35,
                  delay: index * 0.14,
                  ease: [0.21, 0.47, 0.32, 0.98] as const,
                }}
                className={cn(
                  "absolute right-1/2 top-4 hidden h-0.5 w-full origin-left transition-colors duration-300 sm:block",
                  index <= currentIndex ? "bg-[#509101]" : "bg-track",
                )}
              />
            )}
            {/* step circle — springs in sequence; colors transition so a
                status change from the5s poll animates instead of jumping */}
            <motion.span
              initial={reduceMotion ? false : { opacity: 0, scale: 0.6 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 22,
                delay: index * 0.14 + 0.08,
              }}
              className={cn(
                "relative z-10 flex size-8 items-center justify-center rounded-full border-2 bg-surface transition-colors duration-300 sm:size-10",
                isDone ? "border-[#509101] text-[#509101]" : "border-line text-ink-3",
                isCurrent && "bg-[#509101] text-white",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {/* gentle pulse on the active step (skipped for reduced motion) */}
              {isCurrent && !reduceMotion ? (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full border-2 border-[#509101]"
                  animate={{ scale: [1, 1.35, 1], opacity: [0.55, 0, 0.55] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                />
              ) : null}
            </motion.span>
            <span
              className={cn(
                "mt-2 font-heading text-[10px] font-semibold leading-tight sm:text-[12px]",
                isDone ? "text-ink" : "text-ink-3",
              )}
            >
              {t(`status.${step.key}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
