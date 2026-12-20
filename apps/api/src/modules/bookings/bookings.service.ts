import type {
  BookingDetailResponse,
  BookingListResponse,
  BookingPayment,
  BookingStatus,
  CreateBookingInput,
  Role,
} from "@caterpro/shared";
import { ObjectId, type Document, type Filter } from "mongodb";

import { dataBase } from "../../config/db.js";
import { ApiError } from "../../lib/http.js";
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
 *  - payment is allowed only after the manager marked the event `completed`,
 *    and writes a payment record + flips `paymentStatus` in one call.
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
  const { _id, eventDate, createdAt, updatedAt, ...rest } = doc;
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
  const booking = await findBookingById(id);
  if (!booking) return null;

  assertCanView(booking, viewer);

  const pkg = booking.packageId ? await findPackageById(booking.packageId) : null;
  const manager = pkg?.managerId ? await findManager(pkg.managerId) : null;

  const payment = await paymentCollection.findOne(
    { bookingId: String(booking._id ?? id) },
    { sort: { createdAt: -1 } },
  );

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

/**
 * Simulated full payment — only after the manager marked the event Completed.
 *
 * The amount is taken from `booking.totalAmount` (written once, server-side,
 * at creation), never from the request body. Writes a `payments` record with
 * a mock transaction id and flips the booking to `paid`.
 */
export async function payBooking(
  id: string,
  viewer: BookingViewer,
): Promise<{ booking: BookingListResponse["data"][number]; payment: BookingPayment }> {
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

  const now = new Date();
  const paymentDoc: Payment = {
    bookingId: String(booking._id ?? id),
    customerId: booking.customerId,
    managerId: booking.managerId,
    transactionId: `TXN-${randomTransactionId()}`,
    amount: booking.totalAmount, // server-owned figure, not client input
    currency: "BDT",
    paymentMethod: "simulated",
    paymentStatus: "paid",
    paidAt: now,
    createdAt: now,
    updatedAt: now,
  };

  const paymentResult = await paymentCollection.insertOne(paymentDoc);

  const updated = await bookingCollection.findOneAndUpdate(
    { _id: booking._id } as Filter<Booking>,
    { $set: { paymentStatus: "paid", updatedAt: now } },
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "Payment recorded but the booking update failed.");
  }

  return {
    booking: toWireBooking(updated),
    payment: toWirePayment({ ...paymentDoc, _id: String(paymentResult.insertedId) }),
  };
}

/** Mock transaction id: `TXN-XXXXXXXXXXXX` (12 hex chars, no dashes). */
function randomTransactionId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}
