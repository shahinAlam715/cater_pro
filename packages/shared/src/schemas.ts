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

/** Catering categories a package can belong to (API model + web filters share this). */
export const PACKAGE_CATEGORIES = [
  "Wedding Catering",
  "Corporate Catering",
  "Birthday Catering",
  "Outdoor Catering",
  "Family Gathering",
] as const;

export type PackageCategory = (typeof PACKAGE_CATEGORIES)[number];

/** Sort options for the package listing — price ascending / descending. */
export const PACKAGE_SORTS = ["price_asc", "price_desc"] as const;

export type PackageSort = (typeof PACKAGE_SORTS)[number];

/**
 * Query schema for `GET /api/v1/services` (search / filter / sort / paginate).
 *
 * Every field is optional and has a sensible default, so "clear filters" on the
 * frontend is simply: re-request with no query params.
 */
export const packageListQuerySchema = z
  .object({
    /** Case-insensitive substring match on the package name. */
    search: z.string().trim().max(100, "Search must be at most 100 characters.").optional(),
    category: z.enum(PACKAGE_CATEGORIES, "Choose a valid catering category.").optional(),
    /** Filters `pricePerPerson` (inclusive). */
    minPrice: z.coerce.number().min(0, "Minimum price must not be negative.").optional(),
    maxPrice: z.coerce.number().min(0, "Maximum price must not be negative.").optional(),
    /** `?featured=true` restricts results to featured packages (`isFeatured`). */
    featured: z
      .enum(["true", "false"], "featured must be true or false.")
      .optional()
      .transform((value) => (value === undefined ? undefined : value === "true")),
    /** Defaults to price low→high so pagination order is stable. */
    sort: z.enum(PACKAGE_SORTS).default("price_asc"),
    page: z.coerce.number().int().min(1, "Page must be at least 1.").default(1),
    limit: z.coerce.number().int().min(1, "Limit must be at least 1.").max(100, "Limit must be at most 100.").default(12),
  })
  .refine(
    (query) =>
      query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice,
    { message: "Minimum price must not exceed maximum price.", path: ["minPrice"] },
  );

export type PackageListQuery = z.infer<typeof packageListQuerySchema>;

/** Route param for `GET /api/v1/services/:id`. */
export const packageIdParamSchema = z.object({
  id: z.string().min(1, "Package id is required.").max(64),
});

export type PackageIdParam = z.infer<typeof packageIdParamSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
