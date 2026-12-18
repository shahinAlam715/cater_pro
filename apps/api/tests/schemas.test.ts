import { describe, expect, it } from "vitest";

import { loginSchema, registerSchema, updateRoleSchema } from "@caterpro/shared";

describe("registerSchema", () => {
  const valid = { name: "Aisha Rahman", email: "aisha@example.com", password: "Secret123" };

  it("accepts a valid registration", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("trims surrounding whitespace", () => {
    const parsed = registerSchema.parse({ ...valid, name: "  Aisha Rahman  " });
    expect(parsed.name).toBe("Aisha Rahman");
  });

  it("rejects short names, invalid emails, and short passwords", () => {
    expect(registerSchema.safeParse({ ...valid, name: "A" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
  });

  it("does not accept a role field (roles are server-owned)", () => {
    // Unknown keys are stripped by Zod — the API can never be tricked into
    // reading a client-supplied role from this schema.
    const parsed = registerSchema.parse({ ...valid, role: "admin" } as never);
    expect("role" in parsed).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires an email and a non-empty password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true);
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });
});

describe("updateRoleSchema", () => {
  it("accepts only the three known roles", () => {
    expect(updateRoleSchema.safeParse({ role: "admin" }).success).toBe(true);
    expect(updateRoleSchema.safeParse({ role: "manager" }).success).toBe(true);
    expect(updateRoleSchema.safeParse({ role: "customer" }).success).toBe(true);
    expect(updateRoleSchema.safeParse({ role: "superadmin" }).success).toBe(false);
    expect(updateRoleSchema.safeParse({}).success).toBe(false);
  });
});
