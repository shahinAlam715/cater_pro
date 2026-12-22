import { SignJWT, generateKeyPair } from "jose";
import { MongoClient } from "mongodb";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { getAuth } from "../src/lib/auth.js";
import { closeDb, connectDb } from "../src/lib/db.js";
import { signAccessToken, toTokenResponse, verifyAccessToken } from "../src/lib/jwt.js";

/**
 * Access-token tests for the Better Auth JWT plugin.
 *
 * Signing and verification both go through the plugin, which keeps its
 * Ed25519 key pair in the `jwks` collection — so every test that mints a
 * token needs a reachable MongoDB. Without one the DB-backed cases are
 * skipped (same policy as the integration suite) and only the input-validation
 * cases run.
 */

async function mongoAvailable(): Promise<boolean> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return false;
  try {
    const probe = new MongoClient(uri, { serverSelectionTimeoutMS: 1_500 });
    await probe.connect();
    await probe.close();
    return true;
  } catch {
    return false;
  }
}

const dbReady = await mongoAvailable();

if (!dbReady) {
  console.warn(
    `\n[jwt] MongoDB is not reachable — token signing/verification tests are SKIPPED.\n`,
  );
}

const user = {
  id: "65f1c0ffee00000000000001",
  name: "Test Manager",
  email: "jwt-manager@caterpro.dev",
  role: "manager" as const,
};

describe("access tokens (Better Auth JWT plugin)", () => {
  it("rejects garbage input without touching the database", async () => {
    const result = await verifyAccessToken("not.a.jwt");
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("invalid");
  });

  it("rejects an empty string", async () => {
    const result = await verifyAccessToken("");
    expect(result.valid).toBe(false);
  });
});

describe.skipIf(!dbReady)("signed access tokens", () => {
  // Better Auth builds its adapter (and therefore its JWKS store) from the
  // live connection, so the DB must be up before `getAuth()` is first called.
  beforeAll(async () => {
    await connectDb();
  });

  afterAll(async () => {
    await closeDb();
  });

  it("round-trips a valid token issued for the user", async () => {
    const { token, expiresIn } = await signAccessToken(user);
    expect(expiresIn).toBeGreaterThan(0);
    expect(expiresIn).toBeLessThanOrEqual(Number(process.env.JWT_TTL_SECONDS));

    const result = await verifyAccessToken(token);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.payload.sub).toBe(user.id);
      expect(result.payload.role).toBe("manager");
      expect(result.payload.typ).toBe("access");
      expect(result.payload.exp).toBeGreaterThan(result.payload.iat);
    }
  });

  it("reports the token lifetime (exp - iat)", async () => {
    const { token, expiresIn } = await signAccessToken(user);
    expect(toTokenResponse(token).expiresIn).toBe(expiresIn);
    expect(expiresIn).toBeGreaterThanOrEqual(Number(process.env.JWT_TTL_SECONDS) - 5);
  });

  it("rejects a tampered token", async () => {
    const { token } = await signAccessToken(user);
    const tampered = `${token.slice(0, -4)}AAAA`;
    const result = await verifyAccessToken(tampered);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("invalid");
  });

  it("rejects a token whose payload was swapped for another user", async () => {
    const { token } = await signAccessToken(user);
    const [header, , signature] = token.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({
        sub: "65f1c0ffee00000000000002",
        id: "65f1c0ffee00000000000002",
        role: "admin",
        typ: "access",
        exp: Math.floor(Date.now() / 1000) + 900,
      }),
    ).toString("base64url");

    const result = await verifyAccessToken(`${header}.${forgedPayload}.${signature}`);
    expect(result.valid).toBe(false);
  });

  it("reports an expired token distinctly so the API can ask for a refresh", async () => {
    const { token } = await getAuth().api.signJWT({
      body: {
        payload: {
          sub: user.id,
          id: user.id,
          role: "customer",
          typ: "access",
          exp: Math.floor(Date.now() / 1000) - 60,
        },
      },
    });

    const result = await verifyAccessToken(token);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("expired");
  });

  it("rejects a token signed with a foreign key", async () => {
    const { token } = await signAccessToken(user);
    const realKid = JSON.parse(
      Buffer.from(token.split(".")[0], "base64url").toString("utf8"),
    ).kid as string;

    const { privateKey } = await generateKeyPair("EdDSA", { crv: "Ed25519" });
    const foreign = await new SignJWT({
      sub: user.id,
      id: user.id,
      role: "admin",
      typ: "access",
      exp: Math.floor(Date.now() / 1000) + 900,
    })
      .setProtectedHeader({ alg: "EdDSA", kid: realKid })
      .setIssuer(process.env.BETTER_AUTH_URL!)
      .setAudience(process.env.BETTER_AUTH_URL!)
      .sign(privateKey);

    const result = await verifyAccessToken(foreign);
    expect(result.valid).toBe(false);
  });

  it("rejects a correctly signed token that is not an access token", async () => {
    const { token } = await getAuth().api.signJWT({
      body: { payload: { sub: user.id, id: user.id, role: user.role, typ: "refresh" } },
    });

    const result = await verifyAccessToken(token);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("invalid");
  });

  it("rejects a token without a role claim", async () => {
    const { token } = await getAuth().api.signJWT({
      body: { payload: { sub: user.id, id: user.id, typ: "access" } },
    });

    const result = await verifyAccessToken(token);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe("invalid");
  });
});
