import { dataBase } from "../../config/db.js";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "preparation"
  | "in-progress"
  | "completed"
  | "rejected"
  | "cancelled";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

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

  createdAt?: Date;
  updatedAt?: Date;
}

export const bookingCollection = dataBase.collection<Booking>("bookings")