import type { Dict } from "../types";

/** Package browsing, booking flow and payment-result strings. */
export const enShop: Dict = {
  /* ---------------------------------------------------------------- */
  /* Package browsing (/packages grid, detail page, cards)             */
  /* ---------------------------------------------------------------- */
  "shop.pkg.all.title": "All Catering Packages",
  "shop.pkg.search": "Search by package name",

  // Filter bar
  "shop.pkg.filter.category": "Filter by catering category",
  "shop.pkg.filter.all-categories": "All categories",
  "shop.pkg.filter.price": "Filter by price range",
  "shop.pkg.filter.sort": "Sort packages by price",
  "shop.pkg.filter.clear": "Clear filters",
  "shop.pkg.sort.asc": "Price: Low to High",
  "shop.pkg.sort.desc": "Price: High to Low",
  "shop.pkg.range.all": "Price range",
  "shop.pkg.range.under-500": "Under ৳500",
  "shop.pkg.range.500-999": "৳500 – ৳999",
  "shop.pkg.range.1000-1999": "৳1000 – ৳1999",
  "shop.pkg.range.2000-plus": "৳2000+",

  // Result count / loading / errors / empty states
  "shop.pkg.count.one": "package available",
  "shop.pkg.count.other": "packages available",
  "shop.pkg.loading": "Loading packages…",
  "shop.pkg.error.list-title": "Couldn't load packages",
  "shop.pkg.error.load-title": "Couldn't load this package",
  "shop.pkg.error.desc":
    "The server didn't respond. Check that the API is running, then try again.",
  "shop.pkg.retry": "Try again",
  "shop.pkg.empty.pristine-title": "No packages yet",
  "shop.pkg.empty.pristine-desc":
    "Catering packages will appear here as soon as managers publish them.",
  "shop.pkg.empty.filtered-title": "No packages match your filters",
  "shop.pkg.empty.filtered-desc": "Try a different search, price range, or category.",

  // Pagination
  "shop.pkg.pagination.label": "Pagination",
  "shop.pkg.pagination.prev": "Prev",
  "shop.pkg.pagination.next": "Next",

  // Detail page
  "shop.pkg.notfound.title": "Package not found",
  "shop.pkg.notfound.desc":
    "This catering package doesn't exist or is no longer available.",
  "shop.pkg.notfound.browse": "Browse all packages",
  "shop.pkg.partner": "Catering partner",
  "shop.pkg.per-person": "per person",
  "shop.pkg.person": "person",
  "shop.pkg.min": "min",
  "shop.pkg.guests": "guests",
  "shop.pkg.book-cta": "Book This Package",
  "shop.pkg.menu.title": "Included menu",
  "shop.pkg.menu.empty": "No menu items are listed for this package yet.",
  "shop.pkg.additional": "Additional information",

  // Card
  "shop.pkg.view-details": "View Details",

  /* ---------------------------------------------------------------- */
  /* Booking flow (form, details page, status surfaces)                */
  /* ---------------------------------------------------------------- */
  "shop.book.title": "Booking",
  "shop.book.booking-id": "Booking ID:",
  "shop.book.dashboard": "Dashboard",
  "shop.book.all-packages": "All packages",
  "shop.book.back-to-package": "Back to package",
  "shop.book.notfound.title": "Booking not found",
  "shop.book.notfound.desc":
    "This booking doesn't exist, or it belongs to another account.",
  "shop.book.notfound.browse": "Browse packages",
  "shop.book.error.title": "Couldn't load this booking",

  // Progress tracker
  "shop.book.track": "Track progress",
  "shop.book.progress-aria": "Booking progress",
  "shop.book.current": "Current:",
  "shop.book.event-completed": "Event completed",
  "shop.book.cancelled-banner":
    "This booking was cancelled — no payment is due.",
  "shop.book.rejected-banner":
    "This booking was rejected by the Catering Manager — no payment is due.",

  // Booking form
  "shop.book.heading": "Book:",
  "shop.book.event-type": "Event type",
  "shop.book.event-type.placeholder": "Wedding",
  "shop.book.event-date": "Event date",
  "shop.book.location": "Location",
  "shop.book.location.placeholder": "Event address",
  "shop.book.guests-label": "Number of guests",
  "shop.book.guests": "Guests",
  "shop.book.special": "Special instructions",
  "shop.book.special.placeholder": "Optional",
  "shop.book.min-guests": "minimum",
  "shop.book.min-guests-req": "requires at least",
  "shop.book.min-guests-end": ".",
  "shop.book.price-per-person": "Price per person",
  "shop.book.total": "Total amount",
  "shop.book.no-advance":
    "No advance payment. You pay after the event is completed.",
  "shop.book.submit": "Submit booking request",
  "shop.book.submitting": "Submitting…",
  "shop.book.auth.title": "Sign in to book this package",
  "shop.book.auth.desc":
    "A booking request is tied to your account so you can track its progress and pay after the event.",
  "shop.book.auth.signin": "Sign in",
  "shop.book.auth.register": "Create an account",

  // Booking details page
  "shop.book.event-info": "Event information",
  "shop.book.special-notes": "Special notes",
  "shop.book.none": "None",
  "shop.book.package": "Catering package",
  "shop.book.managed-by": "Managed by",
  "shop.book.view-package": "View package",
  "shop.book.package-gone": "The package for this booking is no longer available.",
  "shop.book.menu-empty": "No menu items are listed for this package.",
  "shop.book.payment": "Payment",
  "shop.book.payment-status": "Payment status",
  "shop.book.transaction-id": "Transaction ID",
  "shop.book.amount": "Amount",
  "shop.book.paid-at": "Paid at",
  "shop.book.pay": "Pay",
  "shop.book.paying": "Processing…",
  "shop.book.fully-paid": "Fully paid — thank you!",
  "shop.book.pay-unlocks":
    "Payment unlocks when the Catering Manager marks the event as Completed.",

  // Cancel flow
  "shop.book.cancel.title": "Changed your plans?",
  "shop.book.cancel.desc":
    "You can cancel this request while it is still pending.",
  "shop.book.cancel.button": "Cancel booking request",
  "shop.book.cancel.confirm": "Cancel this booking request?",
  "shop.book.cancel.irreversible": "This cannot be undone.",
  "shop.book.cancel.yes": "Yes, cancel it",
  "shop.book.cancel.cancelling": "Cancelling…",
  "shop.book.cancel.keep": "Keep booking",

  // Booking summary card
  "shop.book.summary": "Booking summary",
  "shop.book.status": "Status",
  "shop.book.requested": "Requested",
  "shop.book.updated": "Last updated",

  // Toasts
  "shop.book.toast.submitted": "Booking request submitted!",
  "shop.book.toast.submitted-desc":
    "The Catering Manager will review it shortly.",
  "shop.book.toast.submit-error":
    "Could not submit the booking. Please try again.",
  "shop.book.cancel-toast": "Booking request cancelled.",
  "shop.book.cancel-error": "Could not cancel the booking. Please try again.",
  "shop.book.already-paid": "This booking has already been paid.",
  "shop.book.pay-error": "Could not start the payment. Please try again.",
  "shop.book.pay-verified-toast": "Payment verified — thank you!",
  "shop.book.pay-cancelled-toast":
    "Payment cancelled — you can pay anytime after the event completes.",
  "shop.book.pay-verify-error":
    "The payment could not be verified. Please contact support.",

  /* ---------------------------------------------------------------- */
  /* Payment result pages (/payment/success, /payment/failure)         */
  /* ---------------------------------------------------------------- */
  "shop.pay.verifying": "Confirming your payment with Stripe…",
  "shop.pay.success.title": "Payment successful!",
  "shop.pay.received": "received — your booking is fully paid.",
  "shop.pay.transaction": "Transaction",
  "shop.pay.view-bookings": "View My Bookings",
  "shop.pay.view-details": "View booking details",
  "shop.pay.error.title": "Payment not confirmed",
  "shop.pay.error.incomplete": "This payment confirmation link is incomplete.",
  "shop.pay.error.generic":
    "The payment could not be confirmed. Please try again.",
  "shop.pay.retry": "Try again",
  "shop.pay.failure.title": "Payment not completed",
  "shop.pay.failure.desc":
    "Your payment was cancelled or didn't go through, so you have not been charged. You can pay anytime after the Catering Manager marks the event as Completed.",
  "shop.pay.browse": "Browse packages",
};
