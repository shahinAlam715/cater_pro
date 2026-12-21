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

/**
 * Descriptions of the built-in categories — used by the API to seed the
 * `categories` collection and by the web app as a display fallback.
 */
export const PACKAGE_CATEGORY_DESCRIPTIONS: Record<PackageCategory, string> = {
  "Wedding Catering": "Packages for wedding catering events",
  "Corporate Catering": "Packages for corporate catering events",
  "Birthday Catering": "Packages for birthday catering events",
  "Outdoor Catering": "Packages for outdoor catering events",
  "Family Gathering": "Packages for family event catering events",
};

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
    /**
     * Free string: categories are DB-backed (`categories` collection) so the
     * admin can add new ones — the API still rejects unknown names on
     * package writes (`assertCategoryExists`).
     */
    category: z.string().trim().min(2).max(80).optional(),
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
/* Package management — manager CRUD (`Manager Manage Packages.pdf`).  */
/* ------------------------------------------------------------------ */

/** Food categories a menu item can belong to (form select + API model). */
export const FOOD_CATEGORIES = ["Appetizer", "Main Course", "Dessert", "Beverage"] as const;

export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

/** One row of a package's menu list. */
export const menuItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Item name is required.")
    .max(120, "Item name must be at most 120 characters."),
  description: z
    .string()
    .trim()
    .max(500, "Item description must be at most 500 characters.")
    .default(""),
  category: z.enum(FOOD_CATEGORIES, "Choose a valid food category."),
  image: z.string().trim().max(500, "Image URL must be at most 500 characters.").optional(),
});

export type MenuItemInput = z.infer<typeof menuItemSchema>;

/**
 * Body of `POST /api/v1/services` (manager creates a package).
 *
 * `managerId`, `status`, and timestamps are server-owned — deliberately
 * absent here, exactly like `createBookingSchema` has no amount fields.
 */
export const createPackageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Package name must be at least 2 characters.")
    .max(120, "Package name must be at most 120 characters."),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(2000, "Description must be at most 2000 characters."),
  /**
   * Free string validated server-side against the `categories` collection
   * (built-in + admin-added) — see `assertCategoryExists`.
   */
  category: z.string().trim().min(2, "Category must be at least 2 characters.").max(80),
  image: z.string().trim().max(500, "Image URL must be at most 500 characters.").default(""),
  pricePerPerson: z.coerce
    .number()
    .positive("Price per person must be greater than 0.")
    .max(1_000_000, "Price per person looks unrealistic."),
  minimumGuests: z.coerce
    .number()
    .int("Minimum guests must be a whole number.")
    .min(1, "Minimum guests must be at least 1.")
    .max(100_000, "Minimum guests looks unrealistic."),
  menuItems: z
    .array(menuItemSchema)
    .max(50, "A package can have at most 50 menu items.")
    .default([]),
  additionalInformation: z
    .string()
    .trim()
    .max(2000, "Additional information must be at most 2000 characters.")
    .optional(),
  isFeatured: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});

export type CreatePackageInput = z.infer<typeof createPackageSchema>;

/** Body of `PATCH /api/v1/services/:id` — every field optional (partial). */
export const updatePackageSchema = createPackageSchema.partial();

export type UpdatePackageInput = z.infer<typeof updatePackageSchema>;

/* ------------------------------------------------------------------ */
/* Categories — admin CRUD (`Admin Categories.pdf`).                   */
/* ------------------------------------------------------------------ */

/** Body of `POST /api/v1/categories` (admin only). */
export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Category name must be at least 2 characters.")
    .max(80, "Category name must be at most 80 characters."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be at most 300 characters.")
    .default(""),
  /** Image/icon URL (uploaded via `/api/upload` on the web side). */
  icon: z.string().trim().max(500, "Icon URL must be at most 500 characters.").default(""),
});

export type CategoryInput = z.infer<typeof categorySchema>;

/** Body of `PATCH /api/v1/categories/:id` — partial. */
export const updateCategorySchema = categorySchema.partial();

export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const categoryIdParamSchema = z.object({
  id: z.string().min(1, "Category id is required.").max(64),
});

/* ------------------------------------------------------------------ */
/* Admin user management (`Admin Managers.pdf` / `Admin Customers.pdf`). */
/* ------------------------------------------------------------------ */

/** Body of `POST /api/admin/users` — admin creates an account with a role. */
export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.email("Enter a valid email address.").max(254),
  // Matches the API's Better Auth `minPasswordLength`.
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password must be at most 128 characters."),
  role: z.enum(ROLES, "Choose a valid role.").default("manager"),
});

export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;

/** Body of `PATCH /api/admin/users/:id/status` — Activate / Deactivate. */
export const updateUserStatusSchema = z.object({
  status: z.enum(["active", "inactive", "suspended"], "Choose a valid status."),
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;

/* ------------------------------------------------------------------ */
/* Bookings — creation, status transitions, and cancellation.          */
/* ------------------------------------------------------------------ */

/** Lifecycle of a booking request (display order = progress order). */
export const BOOKING_STATUSES = [
  "pending",
  "confirmed",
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

/**
 * Body of `POST /api/v1/bookings/:id/pay/verify` — the Stripe Checkout
 * `session_id` carried back on the success redirect. The server re-fetches
 * the session from Stripe; nothing in this body is trusted for the amount.
 */
export const verifyPaymentSchema = z.object({
  sessionId: z.string().trim().min(1, "Stripe session id is required.").max(256),
});

export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;

/* ------------------------------------------------------------------ */
/* AI Catering Assistant — POST /api/v1/chats                          */
/* ------------------------------------------------------------------ */

/** One message of the assistant conversation (client keeps the history). */
export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(2000, "Messages must be at most 2000 characters."),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

/**
 * Body of `POST /api/v1/chats` — the conversation so far. The server keeps
 * no history between requests; it forwards only the most recent messages
 * (plus live package data as the system instruction) to the AI provider.
 */
export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1, "At least one message is required.")
    .max(20, "Conversation is too long — please start a new chat."),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;
