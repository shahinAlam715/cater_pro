import Stripe from "stripe";

import { getEnv } from "../config/env.js";
import { ApiError } from "./http.js";

/**
 * Stripe client (hosted Checkout redirect flow).
 *
 * The client is built lazily on first use so the API boots without a gateway
 * configured — `/pay` then fails with a clear 503 instead of crashing startup.
 * The secret key comes from `STRIPE_SECRET_KEY` (apps/api/.env, or backfilled
 * from apps/web/.env by `config/env.ts` — see the note there).
 */
let client: Stripe | null = null;

export function getStripe(): Stripe {
  const key = getEnv().STRIPE_SECRET_KEY;
  if (!key) {
    throw new ApiError(
      503,
      "SERVICE_UNAVAILABLE",
      "Online payment is not configured — set STRIPE_SECRET_KEY (found in apps/web/.env).",
    );
  }
  if (!client) client = new Stripe(key);
  return client;
}
