import type { Payment } from "./payments.model.js";
import { paymentCollection } from "./payments.model.js";

/** Wire shape: Mongo `_id`/Date → strings (matches `PaymentRecord`). */
export interface PaymentWire {
  _id: string;
  bookingId: string;
  customerId: string;
  managerId: string;
  transactionId: string;
  amount: number;
  currency: "BDT";
  paymentMethod: string;
  paymentStatus: Payment["paymentStatus"];
  paidAt?: string;
  createdAt?: string;
}

const iso = (value: Date | string | undefined): string | undefined =>
  value === undefined ? undefined : new Date(value).toISOString();

function toWire(doc: Payment): PaymentWire {
  const { _id, paidAt, createdAt, ...rest } = doc;
  return {
    ...rest,
    _id: String(_id ?? ""),
    ...(iso(paidAt) ? { paidAt: iso(paidAt) } : {}),
    ...(iso(createdAt) ? { createdAt: iso(createdAt) } : {}),
  };
}

/**
 * Payments visible to the caller — same scoping rule as bookings:
 * customers see their own, managers theirs, admins see everything.
 * (Ids are plain strings in the payment docs written by `payBooking`, so a
 * direct equality filter matches how `bookings` scopes `managerId`.)
 */
const listFor = async (viewer: { userId: string; role: string }): Promise<PaymentWire[]> => {
  const filter =
    viewer.role === "admin"
      ? {}
      : viewer.role === "manager"
        ? { managerId: viewer.userId }
        : { customerId: viewer.userId };

  const docs = await paymentCollection.find(filter).sort({ createdAt: -1 }).toArray();
  return docs.map(toWire);
};

export default {
  listFor,
};
