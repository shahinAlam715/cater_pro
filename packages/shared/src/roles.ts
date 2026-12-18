/**
 * Role definitions shared by the API and the web app.
 *
 * Business rules (milestone 1):
 *  - New registrations always receive the `customer` role (enforced server-side
 *    by Better Auth `additionalFields.role.input: false` + default value).
 *  - Users can never assign themselves `admin` or `manager` — only an admin
 *    can change roles through the admin-only endpoint.
 */

export const ROLES = ["admin", "manager", "customer"] as const;

export type Role = (typeof ROLES)[number];

/** Every new account starts as a customer. */
export const DEFAULT_ROLE: Role = "customer";

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  manager: "Catering Manager",
  customer: "Customer",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/**
 * Returns true when the actor's role is present in `allowed`.
 * Routes must declare their allowed roles explicitly (no implicit hierarchy).
 */
export function hasAnyRole(actor: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(actor);
}
