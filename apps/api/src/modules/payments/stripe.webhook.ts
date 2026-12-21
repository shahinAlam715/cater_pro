import type { Request, Response } from "express";
import type Stripe from "stripe";

import { getEnv } from "../../config/env.js";
import { getStripe } from "../../lib/stripe.js";
import { settleStripeSession } from "../bookings/bookings.service.js";

/**
 * `POST /api/webhooks/stripe` — Stripe's server-to-server notification.
 *
 * Mounted BEFORE `express.json()` in `app.ts` because signature verification
 * needs the raw body (same reason as Better Auth). It is the belt-and-braces
 * counterpart to the success-redirect verify: if the customer pays and then
 * closes the tab before landing back on the booking page, this still settles
 * the booking. Only mounted when `STRIPE_WEBHOOK_SECRET` is set — without a
 * signing secret a webhook cannot be verified anyway.
 *
 * Handlers respond directly (never throw): a 5xx makes Stripe retry, and
 * settlement is idempotent, so retries are safe.
 */
export async function stripeWebhookHandler(req: Request, res: Response): Promise<void> {
  const secret = getEnv().STRIPE_WEBHOOK_SECRET;
  const signature = req.headers["stripe-signature"];

  if (!secret || typeof signature !== "string") {
    res
      .status(400)
      .json({ error: { code: "VALIDATION_ERROR", message: "Missing Stripe signature." } });
    return;
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, signature, secret);
  } catch {
    res
      .status(400)
      .json({ error: { code: "VALIDATION_ERROR", message: "Invalid Stripe signature." } });
    return;
  }

  if (event.type === "checkout.session.completed") {
    try {
      await settleStripeSession(event.data.object as Stripe.Checkout.Session);
    } catch {
      res
        .status(500)
        .json({ error: { code: "INTERNAL_ERROR", message: "Payment settlement failed." } });
      return;
    }
  }

  res.json({ received: true });
}
