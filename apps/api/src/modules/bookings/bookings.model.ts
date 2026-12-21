import type { BookingStatus, PaymentStatus } from "@caterpro/shared";

import { dataBase } from "../../config/db.js";

export type { BookingStatus, PaymentStatus };

/**
 * Booking document (`bookings` collection).
 *
 * Status vocabularies live in `@caterpro/shared` so the dashboard UI and the
 * API can never drift apart.
 *
 * `pricePerPerson` / `totalAmount` are written only by the service layer —
 * there is no input path for them (see `createBookingSchema`).
 */
export interface Booking {
  _id?: string;

  customerId: string;
  managerId: string;
  packageId: string;

  eventType: string;
  eventDate: Date;
  eventLocation: string;
  guestCount: number;

  specialRequirements?: string;

  pricePerPerson: number;
  totalAmount: number;

  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;

  /** Open Stripe Checkout session for this booking (never sent to clients). */
  stripeSessionId?: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export const bookingCollection = dataBase.collection<Booking>("bookings");
