import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type Express, type Request, type Response } from "express";

import { getEnv } from "./config/env.js";
import { getAuth } from "./lib/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { tokenRouter } from "./modules/auth/token.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { rbacRouter } from "./modules/rbac/rbac.routes.js";
import { adminRouter, meRouter } from "./modules/users/profile.routes.js";
import { stripeWebhookHandler } from "./modules/payments/stripe.webhook.js";
import router from "./route/server.js";

/**
 * Express application factory.
 *
 * Middleware order matters:
 *  1. CORS — must answer preflights for both REST and auth routes.
 *  2. Better Auth handler — needs the raw request body, so it is mounted
 *     BEFORE express.json().
 *  3. Stripe webhook — also needs the raw body (signature verification),
 *     so it sits before express.json() too; mounted only when
 *     STRIPE_WEBHOOK_SECRET is configured.
 *  4. Body parsers, routers, 404, central error handler.
 *
 * `createApp()` must be called after `connectDb()` because Better Auth is
 * constructed lazily with the live database handle.
 *
 * Route map:
 *   /api/auth/*          Better Auth (sign-up, sign-in, session, sign-out, ...)
 *   /api/webhooks/stripe Stripe webhook (raw body; optional)
 *   /api/health          liveness/readiness probe
 *   /api/token           session cookie / bearer → short-lived JWT
 *   /api/users/me        authenticated profile
 *   /api/admin/*         admin-only role management
 *   /api/rbac/*          role-gated capability checks
 *   /api/v1/*            versioned REST (services, users, bookings, payments)
 */
export function createApp(): Express {
  const env = getEnv();
  const auth = getAuth();

  const app = express();
  app.disable("x-powered-by");

  app.use(
    cors({
      origin: [env.WEB_ORIGIN],
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      maxAge: 600,
    }),
  );

  // Better Auth: /api/auth/* (sign-up, sign-in, session, sign-out, ...)
  app.all("/api/auth/*splat", toNodeHandler(auth));

  // Stripe webhook — raw body for signature verification (before express.json).
  if (env.STRIPE_WEBHOOK_SECRET) {
    app.post(
      "/api/webhooks/stripe",
      express.raw({ type: "application/json" }),
      stripeWebhookHandler,
    );
  }

  app.use(express.json({ limit: "1mb" }));

  // REST API
  app.use("/api/health", healthRouter);
  app.use("/api/token", tokenRouter);
  app.use("/api/users", meRouter);
  app.use("/api", adminRouter);
  app.use("/api/rbac", rbacRouter);
  app.use("/api/v1", router);

  app.get("/", (_req: Request, res: Response) => {
    res.send("Hello World!");
  });

  app.use("/api", notFoundHandler);
  app.use(errorHandler);

  return app;

  
}

export default createApp;
