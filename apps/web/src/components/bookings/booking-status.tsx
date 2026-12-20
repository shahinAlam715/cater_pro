"use client";

import type { BookingStatus, PaymentStatus } from "@caterpro/shared";
import { Ban, Calendar, Check, CheckCheck, ChefHat, Clock } from "lucide-react";

import { cn } from "@/lib/utils";

/** Human labels for every booking status (single source: shared enum). */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  preparation: "Preparation",
  "in-progress": "In Progress",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const STATUS_STYLES: Record<BookingStatus, string> = {
  pending: "bg-[#fef3c7] text-[#92400e]",
  confirmed: "bg-[#dbeafe] text-[#1d4ed8]",
  preparation: "bg-[#e0e7ff] text-[#4338ca]",
  "in-progress": "bg-[#e0e7ff] text-[#4338ca]",
  completed: "bg-[#e6eddd] text-[#457f01]",
  rejected: "bg-[#fee2e2] text-[#b91c1c]",
  cancelled: "bg-[#f3f4f6] text-[#6b7280]",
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
  return (
    <span className={cn(badgeClass, STATUS_STYLES[status], className)}>
      {BOOKING_STATUS_LABELS[status]}
    </span>
  );
}

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  const label =
    status === "paid" ? "Paid" : status === "pending" ? "Unpaid" : status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={cn(badgeClass, PAYMENT_STYLES[status], className)}>{label}</span>;
}

/* ------------------------------------------------------------------ */
/* Progress tracker                                                     */
/* ------------------------------------------------------------------ */

const TRACK_STEPS = [
  { key: "pending", label: "Pending", icon: Clock },
  { key: "confirmed", label: "Confirmed", icon: Check },
  { key: "preparation", label: "Preparation", icon: ChefHat },
  { key: "in-progress", label: "In Progress", icon: Calendar },
  { key: "completed", label: "Completed", icon: CheckCheck },
] as const satisfies ReadonlyArray<{ key: BookingStatus; label: string; icon: typeof Clock }>;

/**
 * Booking/event progress. Active and past steps are green, upcoming steps
 * grey; `cancelled` / `rejected` show a terminal banner instead.
 */
export function BookingProgress({ status }: { status: BookingStatus }) {
  if (status === "cancelled" || status === "rejected") {
    const isCancelled = status === "cancelled";
    return (
      <div
        role="status"
        className={cn(
          "flex items-center gap-3 rounded-xl border p-4",
          isCancelled
            ? "border-[#e5e7eb] bg-[#f9f9f9] text-[#6b7280]"
            : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]",
        )}
      >
        <Ban className="size-5 shrink-0" aria-hidden="true" />
        <p className="font-heading text-[14px] leading-[1.5]">
          {isCancelled
            ? "This booking was cancelled — no payment is due."
            : "This booking was rejected by the Catering Manager — no payment is due."}
        </p>
      </div>
    );
  }

  const currentIndex = TRACK_STEPS.findIndex((step) => step.key === status);

  return (
    <ol
      className="grid grid-cols-5 gap-1 sm:gap-2"
      aria-label={`Booking progress: ${BOOKING_STATUS_LABELS[status]}`}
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
            {/* connector line between steps */}
            {index > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute right-1/2 top-4 hidden h-0.5 w-full sm:block",
                  index <= currentIndex ? "bg-[#509101]" : "bg-[#e5e7eb]",
                )}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-8 items-center justify-center rounded-full border-2 bg-white sm:size-10",
                isDone ? "border-[#509101] text-[#509101]" : "border-[#e5e7eb] text-[#9ca3af]",
                isCurrent && "bg-[#509101] text-white",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span
              className={cn(
                "mt-2 font-heading text-[10px] font-semibold leading-tight sm:text-[12px]",
                isDone ? "text-[#0a0a0a]" : "text-[#9ca3af]",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
