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

    const missing = await adminAgent
      .patch("/api/admin/users/not-an-object-id/role")
      .send({ role: "customer" });
    expect(missing.status).toBe(400);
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
});
