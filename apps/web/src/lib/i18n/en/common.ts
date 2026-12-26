import type { Dict } from "../types";

/**
 * Shared labels used across every surface: booking/payment statuses and
 * account roles. Status keys are read dynamically as `status.${value}` —
 * never redefine these keys in another namespace.
 */
export const enCommon: Dict = {
  // Booking lifecycle (shared `BOOKING_STATUSES` enum)
  "status.pending": "Pending",
  "status.confirmed": "Confirmed",
  "status.in-progress": "In Progress",
  "status.completed": "Completed",
  "status.rejected": "Rejected",
  "status.cancelled": "Cancelled",
  // Payment state (shared `PAYMENT_STATUSES` + client-derived rows)
  "status.paid": "Paid",
  "status.failed": "Failed",
  "status.refunded": "Refunded",
  "status.awaiting": "Awaiting Payment",
  "status.unpaid": "Unpaid",
  // Roles (shared `ROLE_LABELS`)
  "role.admin": "Admin",
  "role.manager": "Catering Manager",
  "role.customer": "Customer",
};
