import { randomUUID } from "node:crypto";

import { MongoClient } from "mongodb";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { closeDb, connectDb } from "../../src/lib/db.js";
import { setUserRole } from "../../src/lib/users.js";

/**
 * End-to-end API tests: registration role forcing, JWT issuance, and RBAC.
 *
 * Requires a reachable MongoDB (MONGODB_URI from vitest.config.ts). When no
 * server is available the whole suite is skipped with a visible message so
 * unit tests still provide signal.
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
    `\n[integration] MongoDB is not reachable at ${process.env.MONGODB_URI} — ` +
      `API integration tests are SKIPPED. Start MongoDB and re-run "npm test".\n`,
  );
}

type App = ReturnType<typeof createApp>;

describe.skipIf(!dbReady)("API integration", () => {
  let app: App;

  const suffix = randomUUID().slice(0, 8);
  const customerEmail = `it-customer-${suffix}@caterpro.dev`;
  const adminEmail = `it-admin-${suffix}@caterpro.dev`;
  const password = "Integration123";

  let customerId = "";
  let adminId = "";
  let customerAgent: ReturnType<typeof request.agent>;
  let adminAgent: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    await connectDb();
    app = createApp();
    customerAgent = request.agent(app);
    adminAgent = request.agent(app);
  });

  afterAll(async () => {
    await closeDb();
  });

  it("GET /api/health reports a connected database", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", database: "connected" });
  });

  it("rejects unauthenticated access with a meaningful error", async () => {
    const res = await request(app).get("/api/users/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
    expect(res.body.error.message).toMatch(/signed in/i);
  });

  it("forces the Customer role on sign-up even when a role is supplied (rules 1 & 2)", async () => {
    const res = await request(app)
      .post("/api/auth/sign-up/email")
      .send({ name: "IT Customer", email: customerEmail, password, role: "admin" });

    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.role).toBe("customer");
    customerId = res.body.user.id;
    expect(customerId).toBeTruthy();
  });

  it("refuses to mint a token without credentials", async () => {
    const res = await request(app).post("/api/token");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("exchanges a session cookie for a JWT and uses it on protected routes", async () => {
    const signIn = await customerAgent
      .post("/api/auth/sign-in/email")
      .send({ email: customerEmail, password });
    expect(signIn.status).toBe(200);

    const tokenRes = await customerAgent.post("/api/token");
    expect(tokenRes.status).toBe(200);
    expect(typeof tokenRes.body.token).toBe("string");
    expect(tokenRes.body.expiresIn).toBeGreaterThan(0);

    const me = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${tokenRes.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ email: customerEmail, role: "customer" });
    expect(me.body.id).toBe(customerId);
  });

  it("rejects a tampered bearer token", async () => {
    const tokenRes = await customerAgent.post("/api/token");
    const tampered = `${tokenRes.body.token.slice(0, -4)}AAAA`;
    const res = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${tampered}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("scopes the customer to customer endpoints only", async () => {
    const allowed = await customerAgent.get("/api/rbac/customer");
    expect(allowed.status).toBe(200);
    expect(allowed.body.scope).toBe("customer");

    const adminOnly = await customerAgent.get("/api/rbac/admin");
    expect(adminOnly.status).toBe(403);
    expect(adminOnly.body.error.code).toBe("FORBIDDEN");
    expect(adminOnly.body.error.message).toMatch(/Customer/i);

    const managerOnly = await customerAgent.get("/api/rbac/manager");
    expect(managerOnly.status).toBe(403);
  });

  it("admin can promote a user to manager, and the new role takes effect", async () => {
    // Bootstrap an admin directly (role assignment happens through the admin
    // API in production; tests need one to exist first).
    const signUp = await request(app)
      .post("/api/auth/sign-up/email")
      .send({ name: "IT Admin", email: adminEmail, password });
    expect(signUp.status).toBe(200);
    adminId = signUp.body.user.id;
    await setUserRole(adminId, "admin");

    const signIn = await adminAgent
      .post("/api/auth/sign-in/email")
      .send({ email: adminEmail, password });
    expect(signIn.status).toBe(200);

    const promote = await adminAgent
      .patch(`/api/admin/users/${customerId}/role`)
      .send({ role: "manager" });
    expect(promote.status).toBe(200);
    expect(promote.body).toMatchObject({ id: customerId, role: "manager" });

    // The promoted account now passes the manager gate on a fresh session.
    const managerAgent = request.agent(app);
    const reSignIn = await managerAgent
      .post("/api/auth/sign-in/email")
      .send({ email: customerEmail, password });
    expect(reSignIn.status).toBe(200);

    const managerGate = await managerAgent.get("/api/rbac/manager");
    expect(managerGate.status).toBe(200);
    expect(managerGate.body.scope).toBe("manager");
  });

  it("admin cannot change their own role (rule 2 guard)", async () => {
    const res = await adminAgent
      .patch(`/api/admin/users/${adminId}/role`)
      .send({ role: "customer" });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/own role/i);
  });

  it("validates the role payload and user id", async () => {
    const badRole = await adminAgent
      .patch(`/api/admin/users/${customerId}/role`)
      .send({ role: "superadmin" });
    expect(badRole.status).toBe(400);
    expect(badRole.body.error.code).toBe("VALIDATION_ERROR");

    // The id param only enforces presence/length (ids travel as plain strings
    // — legacy docs store string `_id`s), so an unrecognised id is answered
    // with 404 rather than a validation error; an oversized one is a 400.
    const unknownId = await adminAgent
      .patch("/api/admin/users/not-an-object-id/role")
      .send({ role: "customer" });
    expect(unknownId.status).toBe(404);
    expect(unknownId.body.error.code).toBe("NOT_FOUND");

    const tooLong = await adminAgent
      .patch(`/api/admin/users/${"x".repeat(65)}/role`)
      .send({ role: "customer" });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 when promoting an unknown user", async () => {
    const res = await adminAgent
      .patch("/api/admin/users/000000000000000000000000/role")
      .send({ role: "customer" });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("a manager cannot reach the admin-only role endpoint (rule 2)", async () => {
    // `customerId` is now a manager; try to promote someone else.
    const managerAgent = request.agent(app);
    await managerAgent
      .post("/api/auth/sign-in/email")
      .send({ email: customerEmail, password });

    const res = await managerAgent
      .patch(`/api/admin/users/${adminId}/role`)
      .send({ role: "customer" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("returns a structured 404 for unknown API routes", async () => {
    const res = await request(app).get("/api/definitely-not-a-route");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  /* ------------------------------------------------------------------ */
  /* Better Auth JWT plugin + resource isolation                        */
  /* ------------------------------------------------------------------ */

  it("publishes a JWKS so tokens verify without a shared secret", async () => {
    const res = await request(app).get("/api/auth/jwks");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.keys)).toBe(true);
    expect(res.body.keys.length).toBeGreaterThan(0);
    expect(res.body.keys[0]).toMatchObject({ kty: "OKP" });
    expect(typeof res.body.keys[0].kid).toBe("string");
  });

  it("mints a Better Auth JWT from the session cookie (GET /api/auth/token)", async () => {
    const res = await customerAgent.get("/api/auth/token");
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");

    // The plugin's own token is a valid credential on the protected API.
    const me = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(customerEmail);
  });

  it("refuses to renew a corrupted bearer token", async () => {
    const tokenRes = await customerAgent.post("/api/token");
    expect(tokenRes.status).toBe(200);

    const corrupted = await request(app)
      .post("/api/token")
      .set("Authorization", `Bearer ${tokenRes.body.token}x`);
    expect(corrupted.status).toBe(401);
    expect(corrupted.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("keeps the whole account list behind the admin role", async () => {
    const anonymous = await request(app).get("/api/v1/users");
    expect(anonymous.status).toBe(401);

    // `customerAgent` holds a manager session at this point in the suite.
    const asManager = await customerAgent.get("/api/v1/users");
    expect(asManager.status).toBe(403);
    expect(asManager.body.error.code).toBe("FORBIDDEN");

    const asAdmin = await adminAgent.get("/api/v1/users");
    expect(asAdmin.status).toBe(200);
    expect(Array.isArray(asAdmin.body.data)).toBe(true);
  });

  it("isolates a booking from other customers and non-owning managers", async () => {
    const ownerEmail = `it-owner-${suffix}@caterpro.dev`;
    const strangerEmail = `it-stranger-${suffix}@caterpro.dev`;
    const ownerAgent = request.agent(app);
    const strangerAgent = request.agent(app);

    for (const email of [ownerEmail, strangerEmail]) {
      const signUp = await request(app)
        .post("/api/auth/sign-up/email")
        .send({ name: "IT Booker", email, password });
      expect(signUp.status).toBe(200);
    }
    await ownerAgent.post("/api/auth/sign-in/email").send({ email: ownerEmail, password });
    await strangerAgent.post("/api/auth/sign-in/email").send({ email: strangerEmail, password });

    // The admin owns the package, so the booking's managerId is the admin's.
    const pkgRes = await adminAgent.post("/api/v1/services").send({
      name: `Integration Package ${suffix}`,
      description: "Package created by the API integration test suite.",
      category: "Wedding Catering",
      image: "",
      pricePerPerson: 1_000,
      minimumGuests: 10,
      menuItems: [],
    });
    expect(pkgRes.status).toBe(201);
    const packageId = pkgRes.body.data._id as string;

    const eventDate = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

    // Price fields are server-owned — a tampered amount in the payload is
    // ignored (createBookingSchema has no amount fields at all).
    const bookingRes = await ownerAgent.post("/api/v1/bookings").send({
      packageId,
      eventType: "Wedding",
      eventDate,
      eventLocation: "Gulshan, Dhaka",
      guestCount: 20,
      pricePerPerson: 1,
      totalAmount: 1,
    });
    expect(bookingRes.status).toBe(201);
    const booking = bookingRes.body.data;
    expect(booking.pricePerPerson).toBe(1_000);
    expect(booking.totalAmount).toBe(20_000);
    expect(booking.bookingStatus).toBe("pending");
    const bookingId = booking._id as string;

    // The owner can read it…
    const ownerView = await ownerAgent.get(`/api/v1/bookings/${bookingId}`);
    expect(ownerView.status).toBe(200);

    // …a different customer cannot (403, not a probeable 404)…
    const strangerView = await strangerAgent.get(`/api/v1/bookings/${bookingId}`);
    expect(strangerView.status).toBe(403);
    expect(strangerView.body.error.code).toBe("FORBIDDEN");

    // …nor cancel somebody else's booking…
    const strangerCancel = await strangerAgent.patch(`/api/v1/bookings/${bookingId}/cancel`);
    expect(strangerCancel.status).toBe(403);

    // …and a manager who does not own the booking cannot advance its status.
    const foreignManager = await customerAgent
      .patch(`/api/v1/bookings/${bookingId}/status`)
      .send({ status: "confirmed" });
    expect(foreignManager.status).toBe(403);
    expect(foreignManager.body.error.message).toMatch(/do not manage/i);

    // Anonymous callers never reach the handler at all.
    const anonymous = await request(app).get(`/api/v1/bookings/${bookingId}`);
    expect(anonymous.status).toBe(401);

    // The admin keeps the oversight view.
    const adminView = await adminAgent.get(`/api/v1/bookings/${bookingId}`);
    expect(adminView.status).toBe(200);
    expect(adminView.body.data.booking._id).toBe(bookingId);
  });

  it("reloads the role per request, so a demoted user's own token loses access", async () => {
    // `customerEmail` was promoted to manager earlier in this suite — mint a
    // bearer for it while it still holds that role.
    const tokenRes = await customerAgent.post("/api/token");
    expect(tokenRes.status).toBe(200);
    const bearer = `Bearer ${tokenRes.body.token}`;

    const before = await request(app).get("/api/rbac/manager").set("Authorization", bearer);
    expect(before.status).toBe(200);

    // The admin demotes the account; no token is revoked server-side, so the
    // bearer itself is still a perfectly valid signature.
    const demote = await adminAgent
      .patch(`/api/admin/users/${customerId}/role`)
      .send({ role: "customer" });
    expect(demote.status).toBe(200);

    const after = await request(app).get("/api/rbac/manager").set("Authorization", bearer);
    expect(after.status).toBe(403);
    expect(after.body.error.code).toBe("FORBIDDEN");

    // Still authenticated — only the role changed.
    const stillSignedIn = await request(app).get("/api/rbac/customer").set("Authorization", bearer);
    expect(stillSignedIn.status).toBe(200);

    // Put the role back so the rest of the suite keeps seeing a manager.
    const restore = await adminAgent
      .patch(`/api/admin/users/${customerId}/role`)
      .send({ role: "manager" });
    expect(restore.status).toBe(200);
  });
});
