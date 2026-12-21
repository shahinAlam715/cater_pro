import {
  bookingIdParamSchema,
  createBookingSchema,
  updateBookingStatusSchema,
  verifyPaymentSchema,
} from "@caterpro/shared";
import type { Response } from "express";

import type { AuthedRequest } from "../../middleware/authenticate.js";
import * as bookingService from "./bookings.service.js";

/**
 * Booking HTTP handlers.
 *
 * Every handler runs behind `protectedHandler`, so `req.auth` is always set;
 * ownership/role checks beyond that live in the service layer.
 */

const viewerOf = (req: AuthedRequest) => ({ userId: req.auth.userId, role: req.auth.role });

/** POST /api/v1/bookings — create a booking request (server-priced). */
const createBooking = async (req: AuthedRequest, res: Response): Promise<void> => {
  const input = createBookingSchema.parse(req.body ?? {});
  const booking = await bookingService.createBooking(input, viewerOf(req).userId);
  res.status(201).json({ data: booking });
};

/** GET /api/v1/bookings — list what the caller is allowed to see. */
const listBookings = async (req: AuthedRequest, res: Response): Promise<void> => {
  const data = await bookingService.listBookings(viewerOf(req));
  res.json({ data });
};

/** GET /api/v1/bookings/:id — full detail for the dashboard page. */
const getBooking = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = bookingIdParamSchema.parse(req.params);
  const detail = await bookingService.getBookingDetail(id, viewerOf(req));

  if (!detail) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Booking not found." } });
    return;
  }

  res.json({ data: detail });
};

/** PATCH /api/v1/bookings/:id/cancel — customer cancels a pending request. */
const cancelBooking = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = bookingIdParamSchema.parse(req.params);
  const booking = await bookingService.cancelBooking(id, viewerOf(req));
  res.json({ data: booking });
};

/** PATCH /api/v1/bookings/:id/status — manager advances event progress. */
const setStatus = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = bookingIdParamSchema.parse(req.params);
  const { status } = updateBookingStatusSchema.parse(req.body ?? {});
  const booking = await bookingService.setBookingStatus(id, status, viewerOf(req));
  res.json({ data: booking });
};

/** POST /api/v1/bookings/:id/pay — open Stripe Checkout for the full amount. */
const pay = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = bookingIdParamSchema.parse(req.params);
  const result = await bookingService.createCheckoutSession(id, viewerOf(req));
  res.json({ data: result });
};

/** POST /api/v1/bookings/:id/pay/verify — server-side Stripe verification. */
const verifyPay = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = bookingIdParamSchema.parse(req.params);
  const { sessionId } = verifyPaymentSchema.parse(req.body ?? {});
  const result = await bookingService.verifyPayment(id, sessionId, viewerOf(req));
  res.json({ data: result });
};

export default {
  createBooking,
  listBookings,
  getBooking,
  cancelBooking,
  setStatus,
  pay,
  verifyPay,
};
