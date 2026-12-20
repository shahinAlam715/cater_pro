import { updateRoleSchema, userIdParamSchema, type UserProfile } from "@caterpro/shared";
import { Router } from "express";

import { ApiError } from "../../lib/http.js";
import { logger } from "../../lib/logger.js";
import { findUserById, setUserRole, toUserProfile } from "../../lib/users.js";
import { protectedHandler } from "../../middleware/protected-handler.js";

/**
 * User profile and admin-only role management.
 *
 *   GET   /api/users/me                  — any authenticated user.
 *   PATCH /api/admin/users/:id/role      — admin only (business rule 2).
 *
 * Two routers (rather than one) so each mounts at its own prefix — the
 * milestone-1 single router could never match `/api/admin/...` when mounted
 * at `/api/users`.
 */

/** Mounted at `/api/users`. */
export const meRouter = Router();

meRouter.get(
  "/me",
  ...protectedHandler(async (req, res) => {
    const user = await findUserById(req.auth.userId);
    if (!user) {
      throw new ApiError(401, "UNAUTHENTICATED", "Your account no longer exists.");
    }
    const profile: UserProfile = toUserProfile(user);
    res.json(profile);
  }),
);

/** Mounted at `/api`. */
export const adminRouter = Router();

adminRouter.patch(
  "/admin/users/:id/role",
  ...protectedHandler(async (req, res) => {
    const { id } = userIdParamSchema.parse(req.params);
    const { role } = updateRoleSchema.parse(req.body ?? {});

    if (id === req.auth.userId) {
      throw new ApiError(403, "FORBIDDEN", "You cannot change your own role.");
    }

    const existing = await findUserById(id);
    if (!existing) {
      throw new ApiError(404, "NOT_FOUND", "No user exists with that id.");
    }

    if (existing.role === role) {
      const unchanged: UserProfile = toUserProfile(existing);
      res.json(unchanged);
      return;
    }

    const updated = await setUserRole(id, role);
    if (!updated) {
      throw new ApiError(404, "NOT_FOUND", "No user exists with that id.");
    }

    logger.info(
      `Role changed: ${updated.email} (${existing.role} -> ${updated.role}) by ${req.auth.userId}`,
    );

    const profile: UserProfile = toUserProfile(updated);
    res.json(profile);
  }, "admin"),
);
