import { Router } from "express";

import { protectedHandler } from "../../middleware/protected-handler.js";
import bookingsControler from "./bookings.controler.js";

/**
 * `/api/v1/bookings` — every route is authenticated.
 *
 *   GET    /                 list (scoped: own / managed / all)
 *   POST   /                 create request            (customer, admin)
 *   GET    /:id              full detail               (owner, owning manager, admin)
 *   PATCH  /:id/cancel       cancel while pending      (owner, admin)
 *   PATCH  /:id/status       advance event progress    (owning manager, admin)
 *   POST   /:id/pay          open Stripe Checkout      (owner — completed & unpaid only)
 *   POST   /:id/pay/verify   verify the redirect       (owner — server re-checks Stripe)
 */
export const bookingRouter = Router();

bookingRouter.get("/", ...protectedHandler(bookingsControler.listBookings));

bookingRouter.post("/", ...protectedHandler(bookingsControler.createBooking, "customer", "admin"));

bookingRouter.get("/:id", ...protectedHandler(bookingsControler.getBooking));

bookingRouter.patch(
  "/:id/cancel",
  ...protectedHandler(bookingsControler.cancelBooking, "customer", "admin"),
);

bookingRouter.patch(
  "/:id/status",
  ...protectedHandler(bookingsControler.setStatus, "manager", "admin"),
);

bookingRouter.post("/:id/pay", ...protectedHandler(bookingsControler.pay, "customer", "admin"));

bookingRouter.post(
  "/:id/pay/verify",
  ...protectedHandler(bookingsControler.verifyPay, "customer", "admin"),
);
