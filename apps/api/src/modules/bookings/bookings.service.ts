import type {
  BookingDetailResponse,
  BookingListResponse,
  BookingPayment,
  BookingStatus,
  CreateBookingInput,
  Role,
} from "@caterpro/shared";
import { ObjectId, type Document, type Filter } from "mongodb";
import type Stripe from "stripe";

import { dataBase } from "../../config/db.js";
import { getEnv } from "../../config/env.js";
import { ApiError } from "../../lib/http.js";
import { getStripe } from "../../lib/stripe.js";
import { paymentCollection, type Payment } from "../payments/payments.model.js";
import { findManager, findPackageById } from "../service/services.service.js";
import { bookingCollection, type Booking } from "./bookings.model.js";

/**
 * Booking business logic.
 *
 * Rules enforced here (never trusted from the client):
 *  - `pricePerPerson` comes from the package document;
 *  - `totalAmount = pricePerPerson × guestCount` is computed on the server;
 *  - guests ≥ the package's `minimumGuests`;
 *  - only the owner (or admin) sees/edits a booking, only the owning manager
 *    (or admin) advances its status;
 *  - cancel is allowed only while `pending`;
 *  - payment (Stripe Checkout) opens only after the manager marked the event
 *    `completed`, and the booking flips to `paid` only after the server has
 *    verified the session against Stripe — never from client input.
 */

/** Who is acting — structurally `AuthContext` from the authenticate middleware. */
export interface BookingViewer {
  userId: string;
  role: Role;
}

/* ------------------------------------------------------------------ */
/* Lookup helpers (ids are mixed string/ObjectId across collections). */
/* ------------------------------------------------------------------ */

const findBookingById = async (id: string): Promise<Booking | null> => {
  const byString = await bookingCollection.findOne({ _id: id });
  if (byString) return byString;

  if (!ObjectId.isValid(id)) return null;

  const doc = await dataBase.collection("bookings").findOne({ _id: new ObjectId(id) });
  return (doc as unknown as Booking | null) ?? null;
};

/* ------------------------------------------------------------------ */
/* Serialization — DB documents → wire shapes (ISO dates, string ids). */
/* ------------------------------------------------------------------ */

const iso = (value: Date | string | undefined): string | undefined =>
  value === undefined ? undefined : new Date(value).toISOString();

function toWireBooking(doc: Booking): BookingListResponse["data"][number] {
  // `stripeSessionId` is intentionally dropped — Stripe ids stay server-side.
  const { _id, eventDate, createdAt, updatedAt, stripeSessionId: _session, ...rest } = doc;
  return {
    ...rest,
    _id: String(_id ?? ""),
    eventDate: iso(eventDate) ?? "",
    ...(iso(createdAt) ? { createdAt: iso(createdAt) } : {}),
    ...(iso(updatedAt) ? { updatedAt: iso(updatedAt) } : {}),
  };
}

function toWirePayment(doc: Payment): BookingPayment {
  const { _id, paidAt, createdAt, ...rest } = doc;
  return {
    ...rest,
    _id: String(_id ?? ""),
    ...(iso(paidAt) ? { paidAt: iso(paidAt) } : {}),
    ...(iso(createdAt) ? { createdAt: iso(createdAt) } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Access control                                                      */
/* ------------------------------------------------------------------ */

function assertCanView(booking: Booking, viewer: BookingViewer): void {
  if (viewer.role === "admin") return;
  if (booking.customerId === viewer.userId) return;
  if (booking.managerId === viewer.userId) return;
  throw new ApiError(403, "FORBIDDEN", "You do not have access to this booking.");
}

function assertOwner(booking: Booking, viewer: BookingViewer): void {
  if (viewer.role === "admin") return;
  if (booking.customerId === viewer.userId) {
    return;
  }
  throw new ApiError(403, "FORBIDDEN", "Only the customer who booked can do this.");
}

/* ------------------------------------------------------------------ */
/* Operations                                                          */
/* ------------------------------------------------------------------ */

/**
 * Creates a booking request. The price fields are derived exclusively from
 * the package document — `CreateBookingInput` has no amount fields at all.
 */
export async function createBooking(
  input: CreateBookingInput,
  customerId: string,
): Promise<BookingListResponse["data"][number]> {
  const pkg = await findPackageById(input.packageId);
  if (!pkg) {
    throw new ApiError(404, "NOT_FOUND", "Package not found.");
  }
  if (!pkg.isAvailable) {
    throw new ApiError(409, "CONFLICT", "This package is not available for booking.");
  }
  if (input.guestCount < pkg.minimumGuests) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `${pkg.name} requires at least ${pkg.minimumGuests} guests.`,
    );
  }

  const eventDate = new Date(input.eventDate);
  if (Number.isNaN(eventDate.getTime())) {
    throw new ApiError(400, "VALIDATION_ERROR", "Event date is not a valid date.");
  }
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  if (eventDate < startOfToday) {
    throw new ApiError(400, "VALIDATION_ERROR", "Event date must be today or later.");
  }

  // Server-owned money: package price × guest count. No client input involved.
  const pricePerPerson = pkg.pricePerPerson;
  const totalAmount = pricePerPerson * input.guestCount;

  const now = new Date();
  const doc: Booking = {
    customerId,
    managerId: pkg.managerId,
    packageId: String(pkg._id),
    eventType: input.eventType,
    eventDate,
    eventLocation: input.eventLocation,
    guestCount: input.guestCount,
    ...(input.specialRequirements ? { specialRequirements: input.specialRequirements } : {}),
    pricePerPerson,
    totalAmount,
    bookingStatus: "pending",
    paymentStatus: "pending",
    createdAt: now,
    updatedAt: now,
  };

  const result = await bookingCollection.insertOne(doc);
  return toWireBooking({ ...doc, _id: String(result.insertedId) });
}

/** Booking detail for the dashboard: booking + package + manager + payment. */
export async function getBookingDetail(
  id: string,
  viewer: BookingViewer,
): Promise<BookingDetailResponse["data"] | null> {
  let booking = await findBookingById(id);
  if (!booking) return null;

  assertCanView(booking, viewer);

  const pkg = booking.packageId ? await findPackageById(booking.packageId) : null;
  const manager = pkg?.managerId ? await findManager(pkg.managerId) : null;

  let payment = await paymentCollection.findOne(
    { bookingId: String(booking._id ?? id) },
    { sort: { createdAt: -1 } },
  );

  // Lazy settlement: a Stripe payment whose success redirect never ran
  // (closed tab) is picked up here, so the page flips to Paid on its own.
  if (
    !payment &&
    booking.bookingStatus === "completed" &&
    booking.paymentStatus !== "paid"
  ) {
    const settled = await settleFromStoredSession(booking);
    if (settled) {
      booking = settled.booking;
      payment = settled.payment;
    }
  }

  return {
    booking: toWireBooking(booking),
    package: pkg,
    manager: manager
      ? {
          id: String(manager._id ?? ""),
          name: manager.name,
          phone: manager.phone,
          address: manager.address,
          businessName: manager.businessName,
          businessDescription: manager.businessDescription,
          businessImage: manager.businessImage,
        }
      : null,
    payment: payment ? toWirePayment(payment) : null,
  };
}

/** Scoped list: customers see their own, managers theirs, admins everything. */
export async function listBookings(viewer: BookingViewer): Promise<BookingListResponse["data"]> {
  const filter: Filter<Booking> =
    viewer.role === "admin"
      ? {}
      : viewer.role === "manager"
        ? { managerId: viewer.userId }
        : { customerId: viewer.userId };

  const docs = await bookingCollection.find(filter).sort({ createdAt: -1 }).toArray();
  const bookings = docs.map(toWireBooking);
  await attachLabels(bookings);
  return bookings;
}

/**
 * Bulk-joins `packageName` / `customerName` onto list rows so dashboards can
 * render tables without an N+1 round trip. Ids are mixed string/ObjectId, so
 * the `$in` matches both shapes for every id.
 */
async function attachLabels(bookings: BookingListResponse["data"]): Promise<void> {
  const packageIds = [...new Set(bookings.map((b) => b.packageId).filter(Boolean))];
  const customerIds = [...new Set(bookings.map((b) => b.customerId).filter(Boolean))];

  const [packageNames, customerNames] = await Promise.all([
    findNamesBy("services", packageIds),
    findNamesBy("users", customerIds),
  ]);

  for (const booking of bookings) {
    const packageName = packageNames.get(booking.packageId);
    if (packageName) booking.packageName = packageName;
    const customerName = customerNames.get(booking.customerId);
    if (customerName) booking.customerName = customerName;
  }
}

/**
 * Loads `_id → name` for the given ids, matching each as both its plain
 * string and ObjectId form (ids are mixed across collections).
 */
async function findNamesBy(collection: string, ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();

  const values: (string | ObjectId)[] = [];
  for (const id of ids) {
    values.push(id);
    if (ObjectId.isValid(id)) values.push(new ObjectId(id));
  }

  const docs = await dataBase
    .collection(collection)
    .find({ _id: { $in: values } } as unknown as Filter<Document>, { projection: { name: 1 } })
    .toArray();

  return new Map(docs.map((doc) => [String(doc._id), String(doc.name ?? "")]));
}

/** Customer cancels their own request — only while it is still pending. */
export async function cancelBooking(
  id: string,
  viewer: BookingViewer,
): Promise<BookingListResponse["data"][number]> {
  const booking = await findBookingById(id);
  if (!booking) {
    throw new ApiError(404, "NOT_FOUND", "Booking not found.");
  }
  assertOwner(booking, viewer);

  if (booking.bookingStatus !== "pending") {
    throw new ApiError(
      409,
      "CONFLICT",
      `Only pending bookings can be cancelled — this one is ${booking.bookingStatus}.`,
    );
  }

  const updated = await bookingCollection.findOneAndUpdate(
    { _id: booking._id } as Filter<Booking>,
    { $set: { bookingStatus: "cancelled", updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(409, "CONFLICT", "The booking changed while cancelling — please retry.");
  }
  return toWireBooking(updated);
}

/** Catering Manager advances the event progress (confirm → … → completed). */
export async function setBookingStatus(
  id: string,
  status: BookingStatus,
  viewer: BookingViewer,
): Promise<BookingListResponse["data"][number]> {
  const booking = await findBookingById(id);
  if (!booking) {
    throw new ApiError(404, "NOT_FOUND", "Booking not found.");
  }

  const isOwningManager = booking.managerId === viewer.userId;
  if (viewer.role !== "admin" && !isOwningManager) {
    throw new ApiError(403, "FORBIDDEN", "You do not manage this booking.");
  }

  if (booking.bookingStatus === "cancelled" || booking.bookingStatus === "rejected") {
    throw new ApiError(
      409,
      "CONFLICT",
      `A ${booking.bookingStatus} booking cannot be moved to ${status}.`,
    );
  }

  const updated = await bookingCollection.findOneAndUpdate(
    { _id: booking._id } as Filter<Booking>,
    { $set: { bookingStatus: status, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(409, "CONFLICT", "The booking changed while updating — please retry.");
  }
  return toWireBooking(updated);
}

/* ------------------------------------------------------------------ */
/* Payment — Stripe Checkout, Pay After Service Completion             */
/* ------------------------------------------------------------------ */

/** Stripe Checkout redirect handed to the browser by `POST /:id/pay`. */
export interface CheckoutRedirect {
  /** Hosted Stripe payment page — `null` when `alreadyPaid` is true. */
  url: string | null;
  sessionId: string;
  /** True when Stripe already captured the money (retry after a missed redirect). */
  alreadyPaid: boolean;
}

/** Wire result of a settled payment: updated booking + its `payments` record. */
export interface SettledPayment {
  booking: BookingListResponse["data"][number];
  payment: BookingPayment;
}

/**
 * Opens (or reuses) the Stripe Checkout session for a completed booking.
 *
 * Guards: owner only, `completed` only, never on an already-paid booking.
 * The amount is `booking.totalAmount` (written once, server-side, at
 * creation) — no request body reaches the price. A still-open session is
 * reused so retries and extra tabs can never mint a second chargeable
 * session for the same booking.
 */
export async function createCheckoutSession(
  id: string,
  viewer: BookingViewer,
): Promise<CheckoutRedirect> {
  const booking = await findBookingById(id);
  if (!booking) {
    throw new ApiError(404, "NOT_FOUND", "Booking not found.");
  }
  assertOwner(booking, viewer);

  if (booking.bookingStatus !== "completed") {
    throw new ApiError(
      409,
      "CONFLICT",
      "Payment is only available after the Catering Manager marks the event as Completed.",
    );
  }
  if (booking.paymentStatus === "paid") {
    throw new ApiError(409, "CONFLICT", "This booking has already been paid.");
  }

  const stripe = getStripe();

  if (booking.stripeSessionId) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(booking.stripeSessionId);
      if (existing.status === "open" && existing.url) {
        return { url: existing.url, sessionId: existing.id, alreadyPaid: false };
      }
      if (existing.status === "complete" && existing.payment_status === "paid") {
        // The customer paid but the success redirect never ran — settle now
        // so this button can't start a second payment.
        await settleBookingPayment(booking, existing);
        return { url: null, sessionId: existing.id, alreadyPaid: true };
      }
    } catch {
      // Session expired or was revoked — fall through and mint a fresh one.
    }
  }

  const bookingId = String(booking._id ?? id);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "bdt",
          product_data: {
            name: `CaterPro — ${booking.eventType}`,
            description: `Booking B-${bookingId.slice(-6).toUpperCase()} · ${booking.guestCount} guests`,
          },
          // Server-owned total (৳ → poisha), never client input.
          unit_amount: Math.round(booking.totalAmount * 100),
        },
        quantity: 1,
      },
    ],
    metadata: { bookingId },
    client_reference_id: bookingId,
    // Stripe bounces the browser to these pages after the hosted checkout:
    // success carries the session id so the page can verify server-side;
    // cancel/failure means no money was taken.
    success_url: `${getEnv().WEB_ORIGIN}/payment/success?session_id={CHECKOUT_SESSION_ID}&booking_id=${bookingId}`,
    cancel_url: `${getEnv().WEB_ORIGIN}/payment/failure?booking_id=${bookingId}`,
  });

  await bookingCollection.updateOne(
    { _id: booking._id } as Filter<Booking>,
    { $set: { stripeSessionId: session.id, updatedAt: new Date() } },
  );

  if (!session.url) {
    throw new ApiError(500, "INTERNAL_ERROR", "Stripe did not return a payment page URL.");
  }
  return { url: session.url, sessionId: session.id, alreadyPaid: false };
}

/**
 * Server-side verification of a Stripe Checkout redirect — the only path
 * (besides the webhook) that may flip a booking to `paid`.
 *
 * The session is re-fetched from Stripe and must (a) belong to this booking
 * and (b) report `payment_status: "paid"`. Settlement is atomic, so calling
 * this twice returns the same single payment record.
 */
export async function verifyPayment(
  id: string,
  sessionId: string,
  viewer: BookingViewer,
): Promise<SettledPayment> {
  const booking = await findBookingById(id);
  if (!booking) {
    throw new ApiError(404, "NOT_FOUND", "Booking not found.");
  }
  assertOwner(booking, viewer);

  const stripe = getStripe();
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId);
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "That Stripe payment session does not exist.");
  }

  if (session.metadata?.bookingId !== String(booking._id ?? id)) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "That Stripe payment session does not belong to this booking.",
    );
  }
  if (session.status !== "complete" || session.payment_status !== "paid") {
    throw new ApiError(409, "CONFLICT", "Stripe has not confirmed this payment yet.");
  }

  const settled = await settleBookingPayment(booking, session);
  return {
    booking: toWireBooking(settled.booking),
    payment: toWirePayment(settled.payment),
  };
}

/**
 * Settles a payment from a Stripe event/session — webhook + reconciliation
 * entry point. Ignores sessions that are not paid or carry no booking id;
 * the caller decides what HTTP status to return.
 */
export async function settleStripeSession(session: Stripe.Checkout.Session): Promise<void> {
  if (session.status !== "complete" || session.payment_status !== "paid") return;
  const bookingId = session.metadata?.bookingId;
  if (!bookingId) return;
  const booking = await findBookingById(bookingId);
  if (!booking) return;
  await settleBookingPayment(booking, session);
}

/**
 * Records a verified payment exactly once. An atomic claim on the booking
 * (`paymentStatus != "paid"`) decides the winner between concurrent callers
 * (redirect verify vs. webhook vs. a second tab), then the single `payments`
 * record is written; if that insert fails the claim is rolled back so the
 * customer can retry instead of being stuck "paid" with no transaction.
 */
async function settleBookingPayment(
  booking: Booking,
  session: Stripe.Checkout.Session,
): Promise<{ booking: Booking; payment: Payment & { _id: string } }> {
  const bookingId = String(booking._id ?? "");
  const now = new Date();
  const paymentDoc: Payment = {
    bookingId,
    customerId: booking.customerId,
    managerId: booking.managerId,
    // The gateway's own transaction id — unique per payment.
    transactionId:
      typeof session.payment_intent === "string" && session.payment_intent
        ? session.payment_intent
        : session.id,
    amount: booking.totalAmount, // server-owned figure, not client input
    currency: "BDT",
    paymentMethod: "stripe",
    paymentStatus: "paid",
    paidAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const claimed = await bookingCollection.findOneAndUpdate(
    { _id: booking._id, paymentStatus: { $ne: "paid" } } as Filter<Booking>,
    { $set: { paymentStatus: "paid", updatedAt: now } },
    { returnDocument: "after" },
  );

  if (!claimed) {
    // Someone already settled it — return their record (or recover the rare
    // "claimed but not yet inserted" crash window by writing it now).
    const existing = await paymentCollection.findOne(
      { bookingId },
      { sort: { createdAt: -1 } },
    );
    const fresh = (await findBookingById(bookingId)) ?? booking;
    if (existing) {
      return { booking: fresh, payment: existing };
    }
    const recovered = await paymentCollection.insertOne(paymentDoc);
    return {
      booking: fresh,
      payment: { ...paymentDoc, _id: String(recovered.insertedId) },
    };
  }

  try {
    const inserted = await paymentCollection.insertOne(paymentDoc);
    return {
      booking: claimed,
      payment: { ...paymentDoc, _id: String(inserted.insertedId) },
    };
  } catch (error) {
    await bookingCollection.updateOne(
      { _id: booking._id } as Filter<Booking>,
      { $set: { paymentStatus: booking.paymentStatus, updatedAt: new Date() } },
    );
    throw error;
  }
}

/**
 * Lazy settlement used by `getBookingDetail`: retrieves the booking's stored
 * Stripe session and settles it when it is actually paid. Returns `null`
 * while nothing is payable to settle (open/expired session, Stripe not
 * reachable, gateway not configured) — the next view retries.
 */
async function settleFromStoredSession(
  booking: Booking,
): Promise<{ booking: Booking; payment: Payment & { _id: string } } | null> {
  if (!booking.stripeSessionId) return null;
  try {
    const session = await getStripe().checkout.sessions.retrieve(booking.stripeSessionId);
    if (session.status !== "complete" || session.payment_status !== "paid") return null;
    return await settleBookingPayment(booking, session);
  } catch {
    return null;
  }
}
