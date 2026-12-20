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

/* ------------------------------------------------------------------ */
/* Bookings — creation, status transitions, and cancellation.          */
/* ------------------------------------------------------------------ */

/** Lifecycle of a booking request (display order = progress order). */
export const BOOKING_STATUSES = [
  "pending",
  "confirmed",
  "preparation",
  "in-progress",
  "completed",
  "rejected",
  "cancelled",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Statuses a Catering Manager may set (customers only ever cancel). */
export const MANAGER_BOOKING_STATUSES = [
  "confirmed",
  "rejected",
  "preparation",
  "in-progress",
  "completed",
] as const;

/** Payment state of a booking. */
export const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/**
 * Body of `POST /api/v1/bookings`.
 *
 * Deliberately contains NO price or amount fields — `pricePerPerson` and
 * `totalAmount` are computed server-side from the package document, so a
 * client can never manipulate what it pays.
 */
export const createBookingSchema = z.object({
  packageId: z.string().min(1, "Package id is required.").max(64),
  eventType: z
    .string()
    .trim()
    .min(2, "Event type is required.")
    .max(120, "Event type must be at most 120 characters."),
  /** Calendar date as `yyyy-mm-dd` (what `<input type="date">` produces). */
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Event date must be a valid date (yyyy-mm-dd)."),
  eventLocation: z
    .string()
    .trim()
    .min(3, "Event location is required.")
    .max(300, "Location must be at most 300 characters."),
  guestCount: z.coerce
    .number({ error: "Number of guests is required." })
    .int("Number of guests must be a whole number.")
    .min(1, "At least 1 guest is required.")
    .max(100_000, "Guest count looks unrealistic."),
  specialRequirements: z
    .string()
    .trim()
    .max(2_000, "Special instructions must be at most 2000 characters.")
    .optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

/** Route param for `GET/PATCH /api/v1/bookings/:id…`. */
export const bookingIdParamSchema = z.object({
  id: z.string().min(1, "Booking id is required.").max(64),
});

export type BookingIdParam = z.infer<typeof bookingIdParamSchema>;

/** Body of `PATCH /api/v1/bookings/:id/status` (manager-driven progress). */
export const updateBookingStatusSchema = z.object({
  status: z.enum(MANAGER_BOOKING_STATUSES, "Choose a valid booking status."),
});

export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
