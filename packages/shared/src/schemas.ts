import { z } from "zod";

import { ROLES } from "./roles.js";

/**
 * Validation schemas shared by frontend forms and backend routes.
 * Both sides MUST validate the same rules so error messages stay consistent.
 */

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.email("Enter a valid email address.").max(254),
  // Matches the API's Better Auth `minPasswordLength`.
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

/** Admin-only: change another user's role. */
export const updateRoleSchema = z.object({
  role: z.enum(ROLES, "Choose a valid role."),
});

export const userIdParamSchema = z.object({
  id: z.string().min(1, "User id is required.").max(64),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
