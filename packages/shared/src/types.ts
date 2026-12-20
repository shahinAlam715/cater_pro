import type { Role } from "./roles.js";
import type { PackageCategory } from "./schemas.js";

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

export type FoodCategory = "Appetizer" | "Main Course" | "Dessert" | "Beverage";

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
  category: PackageCategory;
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
