/**
 * Live E2E for the Stripe Pay-After-Service flow (run with the dev API on :4000).
 *
 * Covers: server-priced booking → manager confirm/in-progress/complete →
 * role + status guards → real Stripe Checkout session (BDT, reuse of open
 * session) → server-side verification rejects an unpaid session →
 * settlement (paid path, exercised by calling the same settlement helper
 * the webhook uses with a session shaped like a paid one, since Stripe's
 * hosted page can't be driven headlessly) → idempotency → payment history
 * scoping. Cleans up every document it created.
 */
import { ObjectId } from "mongodb";

import { getEnv } from "./apps/api/src/config/env.js";
import {
  connectToMongoDB,
  dataBase,
  disconnectFromMongoDB,
} from "./apps/api/src/config/db.js";
import { getStripe } from "./apps/api/src/lib/stripe.js";
import { settleStripeSession } from "./apps/api/src/modules/bookings/bookings.service.js";

const API = "http://localhost:4000";
const stamp = Date.now();
const CUSTOMER_EMAIL = `stripe-e2e-${stamp}@caterpro.dev`;
const CUSTOMER2_EMAIL = `stripe-e2e-b-${stamp}@caterpro.dev`;
const PASSWORD = "E2eTest123456";

let failures = 0;
function check(label: string, ok: boolean, extra?: unknown): void {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok || extra === undefined ? "" : `  → ${JSON.stringify(extra)}`}`);
  if (!ok) failures++;
}

class Client {
  private cookies = new Map<string, string>();

  async call(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; json: any; raw: string }> {
    const res = await fetch(API + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        // Better Auth rejects cookie POSTs without an Origin header (403
        // MISSING_OR_NULL_ORIGIN) — fetch sends none, unlike a browser.
        Origin: API,
        ...(this.cookies.size
          ? { Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") }
          : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie()) {
      const [pair] = c.split(";");
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      if (value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const raw = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(raw);
    } catch {
      /* non-JSON body */
    }
    return { status: res.status, json, raw };
  }
}

async function signIn(client: Client, email: string, password: string): Promise<boolean> {
  const res = await client.call("POST", "/api/auth/sign-in/email", { email, password });
  return res.status === 200;
}

async function main(): Promise<void> {
  await connectToMongoDB();

  const web = new Client();
  const manager = new Client();
  const stranger = new Client();

  /* 1 — sign up the test customer, sign in the owning manager + a stranger */
  await web.call("POST", "/api/auth/sign-up/email", {
    name: "Stripe E2E",
    email: CUSTOMER_EMAIL,
    password: PASSWORD,
  });
  check("customer signs in", await signIn(web, CUSTOMER_EMAIL, PASSWORD));

  const managerUser = await dataBase
    .collection("users")
    .findOne({ email: "manager1@caterpro.dev" });
  check("manager1 exists", !!managerUser);
  check("manager1 signs in", await signIn(manager, "manager1@caterpro.dev", "Manager@123456"));

  await stranger.call("POST", "/api/auth/sign-up/email", {
    name: "Stripe E2E Stranger",
    email: CUSTOMER2_EMAIL,
    password: PASSWORD,
  });
  check("stranger signs in", await signIn(stranger, CUSTOMER2_EMAIL, PASSWORD));

  /* 2 — pick manager1's first available package (server-priced) */
  const services = await web.call("GET", "/api/v1/services?limit=100");
  const pkg = (services.json?.data ?? []).find(
    (p: any) => p.managerId === String(managerUser!._id) && p.isAvailable !== false,
  );
  check("package found for manager1", !!pkg, services.status);
  if (!pkg) throw new Error("no package");
  const pricePerPerson: number = pkg.pricePerPerson;
  const guestCount = Math.max(pkg.minimumGuests ?? 1, 10);

  /* 3 — customer books (amount must be price × guests, computed server-side) */
  const created = await web.call("POST", "/api/v1/bookings", {
    packageId: String(pkg._id),
    eventType: "Stripe E2E Event",
    eventDate: "2026-12-25",
    eventLocation: "E2E Test Venue, Dhaka",
    guestCount,
  });
  check("booking created (201)", created.status === 201, created.status);
  const bookingId = created.json?.data?._id;
  const totalAmount: number = created.json?.data?.totalAmount;
  check(
    "totalAmount = price × guests (server-computed)",
    totalAmount === pricePerPerson * guestCount,
    { totalAmount, pricePerPerson, guestCount },
  );

  /* 4 — second booking, left pending, for the not-completed guard */
  const created2 = await web.call("POST", "/api/v1/bookings", {
    packageId: String(pkg._id),
    eventType: "Stripe E2E Pending",
    eventDate: "2026-12-26",
    eventLocation: "E2E Test Venue, Dhaka",
    guestCount,
  });
  const pendingId = created2.json?.data?._id;
  check("pending booking created", created2.status === 201);

  /* 5 — guards before completion */
  const payEarly = await web.call("POST", `/api/v1/bookings/${bookingId}/pay`);
  check("pay rejected while not completed (409)", payEarly.status === 409, payEarly.status);
  const payPending = await web.call("POST", `/api/v1/bookings/${pendingId}/pay`);
  check("pay rejected on pending booking (409)", payPending.status === 409, payPending.status);

  /* 6 — manager advances: confirmed → in-progress → completed */
  for (const status of ["confirmed", "in-progress", "completed"]) {
    const res = await manager.call("PATCH", `/api/v1/bookings/${bookingId}/status`, { status });
    check(`manager sets ${status}`, res.status === 200, res.status);
  }

  /* 7 — role guards: manager can't open checkout, stranger can't pay others' */
  const payAsManager = await manager.call("POST", `/api/v1/bookings/${bookingId}/pay`);
  check("manager cannot open checkout (403)", payAsManager.status === 403, payAsManager.status);
  const payAsStranger = await stranger.call("POST", `/api/v1/bookings/${bookingId}/pay`);
  check("non-owner cannot open checkout (403)", payAsStranger.status === 403, payAsStranger.status);

  /* 8 — open the real Stripe Checkout session (twice: must reuse it) */
  const pay1 = await web.call("POST", `/api/v1/bookings/${bookingId}/pay`);
  check("checkout session opened (200)", pay1.status === 200, pay1.raw.slice(0, 200));
  const url: string | null = pay1.json?.data?.url ?? null;
  const sessionId: string | null = pay1.json?.data?.sessionId ?? null;
  check("hosted payment URL returned", !!url?.startsWith("https://checkout.stripe.com/"), url);
  check("session id returned", !!sessionId?.startsWith("cs_"), sessionId);

  const pay2 = await web.call("POST", `/api/v1/bookings/${bookingId}/pay`);
  check(
    "second click reuses the open session (no duplicate charge)",
    pay2.json?.data?.sessionId === sessionId && pay2.json?.data?.alreadyPaid === false,
    pay2.json?.data,
  );

  /* 9 — wire shape: the Stripe session id must not leak to clients */
  const detail0 = await web.call("GET", `/api/v1/bookings/${bookingId}`);
  check(
    "detail has no stripeSessionId field",
    !("stripeSessionId" in (detail0.json?.data?.booking ?? {})),
  );
  check("payment still null before paying", detail0.json?.data?.payment === null);

  /* 10 — server-side verification rejects an unpaid/foreign session */
  const verifyUnpaid = await web.call("POST", `/api/v1/bookings/${bookingId}/pay/verify`, {
    sessionId,
  });
  check(
    "verify rejects an unpaid session (409)",
    verifyUnpaid.status === 409 && verifyUnpaid.json?.error?.code === "CONFLICT",
    verifyUnpaid.raw.slice(0, 160),
  );
  const verifyBogus = await web.call("POST", `/api/v1/bookings/${bookingId}/pay/verify`, {
    sessionId: "cs_test_not-a-real-session",
  });
  check("verify rejects an unknown session (400)", verifyBogus.status === 400, verifyBogus.status);
  const verifyEmpty = await web.call("POST", `/api/v1/bookings/${bookingId}/pay/verify`, {});
  check("verify validates its body (400)", verifyEmpty.status === 400, verifyEmpty.status);
  const verifyStranger = await stranger.call("POST", `/api/v1/bookings/${bookingId}/pay/verify`, {
    sessionId,
  });
  check("stranger cannot verify (403)", verifyStranger.status === 403, verifyStranger.status);

  /* 11 — the session on Stripe's side matches our server-owned numbers */
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId!);
  check("amount_total = totalAmount × 100 (BDT)", session.amount_total === totalAmount * 100, {
    amount_total: session.amount_total,
    totalAmount,
  });
  check("currency is bdt", session.currency === "bdt", session.currency);
  check("metadata.bookingId matches", session.metadata?.bookingId === String(bookingId));
  check(
    "success_url points at /payment/success with session + booking",
    session.success_url ===
      `${getEnv().WEB_ORIGIN}/payment/success?session_id={CHECKOUT_SESSION_ID}&booking_id=${bookingId}`,
    session.success_url,
  );
  check(
    "cancel_url points at /payment/failure",
    session.cancel_url === `${getEnv().WEB_ORIGIN}/payment/failure?booking_id=${bookingId}`,
    session.cancel_url,
  );

  /* 12 — webhook endpoint is not mounted (no STRIPE_WEBHOOK_SECRET configured) */
  const webhook = await web.call("POST", "/api/webhooks/stripe", { type: "x" });
  check("webhook route absent without a signing secret (404)", webhook.status === 404, webhook.status);

  /* 13 — settle as paid (same helper the webhook/success-redirect use) */
  const paidSession = {
    id: session.id,
    status: "complete",
    payment_status: "paid",
    payment_intent: `pi_e2e_${stamp}`,
    metadata: { bookingId: String(bookingId) },
  } as any;
  await settleStripeSession(paidSession);

  const afterPay = await web.call("GET", `/api/v1/bookings/${bookingId}`);
  check("booking flips to paid", afterPay.json?.data?.booking?.paymentStatus === "paid");
  check(
    "payment record stored with gateway transaction id",
    afterPay.json?.data?.payment?.transactionId === `pi_e2e_${stamp}` &&
      afterPay.json?.data?.payment?.paymentMethod === "stripe" &&
      afterPay.json?.data?.payment?.amount === totalAmount,
    afterPay.json?.data?.payment,
  );

  /* 14 — idempotency: settling again must not double-record */
  await settleStripeSession(paidSession);
  const payCount = await dataBase
    .collection("payments")
    .countDocuments({ bookingId: String(bookingId) });
  check("exactly one payment record after repeat settle", payCount === 1, payCount);

  const payAgain = await web.call("POST", `/api/v1/bookings/${bookingId}/pay`);
  check("pay after paid rejected (409)", payAgain.status === 409, payAgain.status);

  /* 15 — payment history scoping: customer, manager, and lists */
  const custPays = await web.call("GET", "/api/v1/payments");
  check(
    "customer payment history contains the record",
    (custPays.json?.data ?? []).some((p: any) => p.transactionId === `pi_e2e_${stamp}`),
  );
  const mgrPays = await manager.call("GET", "/api/v1/payments");
  check(
    "manager payment history contains the record",
    (mgrPays.json?.data ?? []).some((p: any) => p.transactionId === `pi_e2e_${stamp}`),
  );
  const strangerPays = await stranger.call("GET", "/api/v1/payments");
  check(
    "stranger sees no such record",
    !(strangerPays.json?.data ?? []).some((p: any) => p.transactionId === `pi_e2e_${stamp}`),
  );
  check(
    "detail still hides stripeSessionId after paying",
    !("stripeSessionId" in (afterPay.json?.data?.booking ?? {})),
  );

  /* cleanup — every document this run created */
  const users = await dataBase
    .collection("users")
    .find({ email: { $in: [CUSTOMER_EMAIL, CUSTOMER2_EMAIL] } })
    .toArray();
  const ids = users.map((u) => u._id);
  await dataBase.collection("payments").deleteMany({ bookingId: String(bookingId) });
  await dataBase.collection("bookings").deleteOne({ _id: new ObjectId(String(bookingId)) });
  if (pendingId) {
    await dataBase.collection("bookings").deleteOne({ _id: new ObjectId(String(pendingId)) });
  }
  if (ids.length) {
    for (const coll of ["users", "user", "sessions", "session", "accounts", "account"]) {
      await dataBase
        .collection(coll)
        .deleteMany({ $or: [{ _id: { $in: ids as any } }, { userId: { $in: ids as any } }] });
    }
  }
  console.log(`cleanup: removed ${users.length} user(s), bookings + payment for ${bookingId}`);

  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
}

main()
  .catch((error) => {
    console.error("E2E crashed:", error);
    failures += 1;
  })
  .finally(async () => {
    await disconnectFromMongoDB().catch(() => undefined);
    process.exit(failures === 0 ? 0 : 1);
  });
