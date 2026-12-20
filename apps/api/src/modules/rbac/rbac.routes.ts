import { ROLE_LABELS, type RbacResponse, type Role } from "@caterpro/shared";
import type { Response } from "express";
import { Router } from "express";

import type { AuthedRequest } from "../../middleware/authenticate.js";
import { protectedHandler } from "../../middleware/protected-handler.js";

/**
 * Role-gated endpoints used to verify RBAC end-to-end (401 / 403 / 200).
 *
 * These return the capability matrix for each role. The matrix is extended in
 * later milestones as packages, bookings, and payments come online — the
 * access rules themselves are already enforced here.
 *
 * Access policy: `admin` is allowed on every role route; `manager` routes are
 * manager+admin; `customer` routes are customer+admin (staff may assist
 * customers, but customer data access stays scoped by ownership in the
 * booking module).
 */
export const rbacRouter = Router();

function respond(scope: Role, allowedFor: Role[], capabilities: string[]) {
  return (req: AuthedRequest, res: Response): void => {
    const body: RbacResponse = {
      scope,
      message: `RBAC check passed for role ${ROLE_LABELS[req.auth.role]}.`,
      allowedFor,
      capabilities,
    };
    res.json(body);
  };
}

rbacRouter.get(
  "/admin",
  ...protectedHandler(
    respond("admin", ["admin"], [
      "Manage user accounts and roles",
      "Oversee all packages, bookings, and payments",
      "Access platform analytics",
    ]),
    "admin",
  ),
);

rbacRouter.get(
  "/manager",
  ...protectedHandler(
    respond("manager", ["manager", "admin"], [
      "Create, edit, and publish owned catering packages",
      "Accept or reject booking requests for owned packages",
      "Mark bookings as completed",
    ]),
    "manager",
    "admin",
  ),
);

rbacRouter.get(
  "/customer",
  ...protectedHandler(
    respond("customer", ["customer", "admin"], [
      "Browse packages and create booking requests",
      "View own bookings and payment history",
      "Pay for bookings after the event is completed",
    ]),
    "customer",
    "admin",
  ),
);
