import { describe, expect, it } from "vitest";

import { signAccessToken, verifyAccessToken } from "../src/lib/jwt.js";
import { SignJWT } from "jose";

const user = { id: "65f1c0ffee00000000000001", role: "manager" as const };

describe("access tokens (JWT)", () => {
  it("round-trips a valid token", async () => {
    const { token, expiresIn } = await signAccessToken(user);
    expect(expiresIn).toBeGreaterThan(0);

    const result = await verifyAccessToken(token);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.payload.sub).toBe(user.id);
      expect(result.payload.role).toBe("manager");
      expect(result.payload.typ).toBe("access");
    }
  });

  it("rejects a tampered token", async () => {
    const { token } = await signAccessToken(user);
    const tampered = `${token.slice(0, -4)}AAAA`;
    const result = await verifyAccessToken(tampered);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("invalid");
  });

  it("rejects garbage input", async () => {
    const result = await verifyAccessToken("not.a.jwt");
    expect(result.valid).toBe(false);
  });

  it("reports an expired token distinctly so the API can ask for a refresh", async () => {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET!);
    const expired = await new SignJWT({ role: "customer", typ: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuer("caterpro-api")
      .setAudience("caterpro-clients")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(secret);

    const result = await verifyAccessToken(expired);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("expired");
  });

  it("rejects a token signed with a different secret", async () => {
    const otherSecret = new TextEncoder().encode("a-completely-different-32-char-secret!!!");
    const foreign = await new SignJWT({ role: "admin", typ: "access" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuer("caterpro-api")
      .setAudience("caterpro-clients")
      .setExpirationTime(Math.floor(Date.now() / 1000) + 900)
      .sign(otherSecret);

    const result = await verifyAccessToken(foreign);
    expect(result.valid).toBe(false);
  });
});
