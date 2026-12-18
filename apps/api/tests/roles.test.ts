import { describe, expect, it } from "vitest";

import { ROLES, DEFAULT_ROLE, hasAnyRole, isRole } from "@caterpro/shared";

describe("shared roles", () => {
  it("exposes exactly the three business roles", () => {
    expect([...ROLES]).toEqual(["admin", "manager", "customer"]);
    expect(DEFAULT_ROLE).toBe("customer");
  });

  it("isRole accepts known roles and rejects everything else", () => {
    for (const role of ROLES) expect(isRole(role)).toBe(true);
    expect(isRole("superadmin")).toBe(false);
    expect(isRole(null)).toBe(false);
    expect(isRole(42)).toBe(false);
  });

  it("hasAnyRole only matches explicitly allowed roles", () => {
    expect(hasAnyRole("admin", ["admin"])).toBe(true);
    expect(hasAnyRole("customer", ["admin"])).toBe(false);
    expect(hasAnyRole("manager", ["manager", "admin"])).toBe(true);
    // No implicit hierarchy: admin is not allowed where only customer is listed.
    expect(hasAnyRole("admin", ["customer"])).toBe(false);
  });
});
