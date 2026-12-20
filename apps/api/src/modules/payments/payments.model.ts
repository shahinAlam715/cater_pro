import { dataBase } from "../../config/db.js";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

export type PaymentMethod =
  | "stripe"
  | "sslcommerz"
  /** Placeholder used while no gateway is configured (mock transaction id). */
  | "simulated";

export interface Payment {
  _id?: string;
  bookingId: string;
  customerId: string;
  managerId: string;

  transactionId: string;
  amount: number;
  currency: "BDT";

  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;

  paidAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export const paymentCollection = dataBase.collection<Payment>("payments")