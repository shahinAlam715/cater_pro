import type { HealthResponse } from "@caterpro/shared";
import { Router } from "express";

import { pingDb } from "../../lib/db.js";
import { asyncHandler } from "../../lib/http.js";

/**
 * GET /api/health — liveness/readiness probe.
 * Returns 200 when the API and MongoDB are reachable, 503 otherwise.
 */
export const healthRouter = Router();

healthRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const database = (await pingDb()) ? "connected" : "disconnected";
    const body: HealthResponse = {
      status: database === "connected" ? "ok" : "error",
      uptime: Math.round(process.uptime()),
      database,
    };
    res.status(database === "connected" ? 200 : 503).json(body);
  }),
);
