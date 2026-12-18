import type { Role } from "./roles.js";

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

/** Response of `GET /api/rbac/{scope}` — the capability matrix per role. */
export interface RbacResponse {
  scope: Role;
  message: string;
  allowedFor: Role[];
  capabilities: string[];
}
