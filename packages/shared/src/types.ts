import type { Role } from "./roles.js";
import type { BookingStatus, FoodCategory, PaymentStatus } from "./schemas.js";

/** Canonical error envelope returned by every failed API request. */
export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

export type ApiErrorCode =
  | "UNAUTHENTICATED"
  | "TOKEN_EXPIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

/** User profile shape returned by `GET /api/users/me`. */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  /** Avatar URL when the account has one (Better Auth `image`). */
  image?: string;
  /** Contact number (Better Auth additional field `phone`). */
  phone?: string;
  /** Public address (Better Auth additional field, shown on package pages). */
  address?: string;
  /** Manager business profile (Better Auth additional fields, `Manager Profile.pdf`). */
  businessName?: string;
  businessDescription?: string;
  businessImage?: string;
  /** ISO-8601 timestamp. */
  createdAt: string;
}

/** Response of `POST /api/token`. */
export interface TokenResponse {
  token: string;
  /** Lifetime in seconds. */
  expiresIn: number;
}

export interface HealthResponse {
  status: "ok" | "error";
  uptime: number;
  database: "connected" | "disconnected";
}

/** Payload carried by the API access token (JWT). */
export interface AccessTokenPayload {
  /** User id. */
  sub: string;
  role: Role;
  /** Token type — only "access" is issued. */
  typ: "access";
  iat: number;
  exp: number;
}

/**
 * Envelope of paginated list endpoints (e.g. `GET /api/v1/services`).
 * `total` counts every document matching the filters, ignoring pagination —
 * the UI shows it as "N available packages".
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Response of `GET /api/rbac/{scope}` — the capability matrix per role. */
export interface RbacResponse {
  scope: Role;
  message: string;
  allowedFor: Role[];
  capabilities: string[];
}

/* ------------------------------------------------------------------ */
/* Catering packages — shared by the API model and the web UI.        */
/* ------------------------------------------------------------------ */

export type PackageStatus = "pending" | "approved" | "rejected";

export interface MenuItem {
  name: string;
  image?: string;
  description: string;
  category: FoodCategory;
}

/** A catering package document (`services` collection). */
export interface CateringPackage {
  _id: string;
  name: string;
  description: string;
  /** Built-in or admin-added catering category (free string, see schemas). */
  category: string;
  image: string;
  pricePerPerson: number;
  minimumGuests: number;
  menuItems: MenuItem[];
  additionalInformation?: string;
  managerId: string;
  status: PackageStatus;
  isFeatured: boolean;
  isAvailable: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Public business profile of the catering manager behind a package. */
export interface PackageManager {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  businessName?: string;
  businessDescription?: string;
  businessImage?: string;
}

/** Response of `GET /api/v1/services/:id`. */
export interface PackageDetailResponse {
  data: {
    package: CateringPackage;
    /** `null` when the manager account no longer exists. */
    manager: PackageManager | null;
  };
}

/* ------------------------------------------------------------------ */
/* Bookings — wire shapes shared by the API and the dashboard UI.     */
/* ------------------------------------------------------------------ */

/** A booking document as returned by the API (dates serialized to ISO). */
export interface Booking {
  _id: string;
  customerId: string;
  managerId: string;
  packageId: string;
  eventType: string;
  /** ISO-8601 date of the event. */
  eventDate: string;
  eventLocation: string;
  guestCount: number;
  specialRequirements?: string;
  /** Joined from the package doc on list responses. */
  packageName?: string;
  /** Joined from the customer's user doc on list responses. */
  customerName?: string;
  /** Snapshot of the package price at booking time (server-owned). */
  pricePerPerson: number;
  /** `pricePerPerson × guestCount`, computed server-side (never from input). */
  totalAmount: number;
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  createdAt?: string;
  updatedAt?: string;
}

/** A payment record linked to a booking. */
export interface BookingPayment {
  _id: string;
  bookingId: string;
  transactionId: string;
  amount: number;
  currency: "BDT";
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  paidAt?: string;
  createdAt?: string;
}

/** Response of `GET /api/v1/bookings/:id`. */
export interface BookingDetailResponse {
  data: {
    booking: Booking;
    /** The booked package — `null` if it was deleted after booking. */
    package: CateringPackage | null;
    /** Public profile of the Catering Manager handling the event. */
    manager: PackageManager | null;
    /** Latest payment record, or `null` while unpaid. */
    payment: BookingPayment | null;
  };
}

/** Response of `GET /api/v1/bookings` (scoped to what the caller may see). */
export interface BookingListResponse {
  data: Booking[];
}

/** A document from `GET /api/v1/payments`. */
export interface PaymentRecord extends BookingPayment {
  customerId?: string;
  managerId?: string;
}

/** A catering category row from `GET /api/v1/categories`. */
export interface CategoryRecord {
  _id: string;
  name: string;
  description?: string;
  /** Image/icon URL when the category has one. */
  icon?: string;
  /** Built-in categories are seeded by the API and can't be renamed away. */
  builtIn?: boolean;
  /** ISO-8601 timestamps. */
  createdAt?: string;
  updatedAt?: string;
}

/** A document from `GET /api/v1/users` (the password field is never sent). */
export interface UserListItem {
  _id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "inactive" | "suspended";
  image?: string;
  businessName?: string;
  /** ISO-8601 timestamp. */
  createdAt?: string;
}
