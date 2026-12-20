import {
  adminCreateUserSchema,
  updateRoleSchema,
  updateUserStatusSchema,
  userIdParamSchema,
  type UserProfile,
} from "@caterpro/shared";
import { Router } from "express";

import { getAuth } from "../../lib/auth.js";
import { ApiError } from "../../lib/http.js";
import { logger } from "../../lib/logger.js";
import {
  findUserById,
  setUserRole,
  setUserStatus,
  toUserProfile,
} from "../../lib/users.js";
import { protectedHandler } from "../../middleware/protected-handler.js";

/**
 * User profile and admin-only account management.
 *
 *   GET    /api/users/me                  — any authenticated user.
 *   POST   /api/admin/users               — admin creates an account (any role).
 *   PATCH  /api/admin/users/:id/role      — admin only (business rule 2).
 *   PATCH  /api/admin/users/:id/status    — admin Activate / Deactivate.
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

/**
 * POST /api/admin/users — admin creates an account with a chosen role
 * (`Admin Managers.pdf`: "+ Add manager").
 *
 * Sign-up always yields `customer` (business rule 1 — `role.input: false`),
 * so the requested role is promoted explicitly afterwards, exactly like the
 * seed script does. The Better Auth call rejects duplicate emails with a
 * 4xx, which is translated to the house `CONFLICT` envelope.
 */
adminRouter.post(
  "/admin/users",
  ...protectedHandler(async (req, res) => {
    const input = adminCreateUserSchema.parse(req.body ?? {});

    let createdId: string;
    try {
      const result = await getAuth().api.signUpEmail({
        body: {
          name: input.name,
          email: input.email,
          password: input.password,
        },
      });
      createdId = result.user.id;
    } catch (cause) {
      const err = cause as { status?: unknown; statusCode?: unknown };
      const numeric =
        typeof err.status === "number"
          ? err.status
          : typeof err.statusCode === "number"
            ? err.statusCode
            : undefined;
      const symbolic = typeof err.status === "string" ? err.status : undefined;
      // Better Auth reports duplicate emails as 403/409/422 (or the symbolic
      // "UNPROCESSABLE_ENTITY"/"FORBIDDEN"/"CONFLICT") depending on version —
      // all of them mean "email taken" after our own validation.
      if (
        numeric === 403 ||
        numeric === 409 ||
        numeric === 422 ||
        symbolic === "UNPROCESSABLE_ENTITY" ||
        symbolic === "FORBIDDEN" ||
        symbolic === "CONFLICT"
      ) {
        throw new ApiError(409, "CONFLICT", `An account with ${input.email} already exists.`);
      }
      throw cause;
    }

    if (input.role !== "customer") {
      await setUserRole(createdId, input.role);
    }

    const created = await findUserById(createdId);
    if (!created) {
      throw new ApiError(500, "INTERNAL_ERROR", "The account was created but could not be read back.");
    }

    logger.info(`Account created by ${req.auth.userId}: ${created.email} (${created.role})`);

    const profile: UserProfile = toUserProfile(created);
    res.status(201).json(profile);
  }, "admin"),
);

/**
 * PATCH /api/admin/users/:id/status — Activate / Deactivate an account
 * (`Admin Managers.pdf` Actions column). Admins cannot lock themselves out.
 */
adminRouter.patch(
  "/admin/users/:id/status",
  ...protectedHandler(async (req, res) => {
    const { id } = userIdParamSchema.parse(req.params);
    const { status } = updateUserStatusSchema.parse(req.body ?? {});

    if (id === req.auth.userId) {
      throw new ApiError(403, "FORBIDDEN", "You cannot change your own account status.");
    }

    const existing = await findUserById(id);
    if (!existing) {
      throw new ApiError(404, "NOT_FOUND", "No user exists with that id.");
    }

    const updated = await setUserStatus(id, status);
    if (!updated) {
      throw new ApiError(404, "NOT_FOUND", "No user exists with that id.");
    }

    logger.info(`Status changed: ${updated.email} -> ${status} by ${req.auth.userId}`);

    const profile: UserProfile = toUserProfile(updated);
    res.json(profile);
  }, "admin"),
);
