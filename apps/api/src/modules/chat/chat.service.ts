import type { ChatMessage } from "@caterpro/shared";
import { GoogleGenAI } from "@google/genai";

import { getGeminiKey } from "../../config/env.js";
import { ApiError } from "../../lib/http.js";
import { serviceCollection } from "../service/services.model.js";

/**
 * CaterPro Assistant — the AI chatbot behind `POST /api/v1/chats`.
 *
 * Design rules (see AGENTS.md):
 *  - the Gemini key/model come from `GEMINI_API_KEY` / `GEMINI_AI_MODEL`
 *    (apps/api/.env) and never leave this process;
 *  - every reply is grounded in LIVE package documents loaded from Mongo on
 *    each request, injected into the system instruction — the model is told
 *    never to invent a package, price, menu or availability;
 *  - booking/payment answers come from a fixed FAQ in the same instruction;
 *  - the endpoint is public (shoppers ask before signing in), so it is
 *    rate-limited per IP before any AI call is made;
 *  - history is capped and never persisted.
 */

/** Most recent messages forwarded to the model per request. */
const HISTORY_LIMIT = 12;
/** Public per-IP message budget per minute (checked before any AI call). */
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
/** Used only when `GEMINI_AI_MODEL` is unset. */
const DEFAULT_MODEL = "gemini-3.8-flash";
/** Total tries per message (1 + retries) for transient provider errors. */
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 800;

/** Provider capacity errors (429/503 "high demand" etc.) are worth retrying. */
function isTransient(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /(429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|overloaded|high demand|try again later|temporarily)/i.test(
    message,
  );
}

/** Persona + hard ground rules — package facts are appended per request. */
const SYSTEM_RULES = `You are "CaterPro Assistant", the built-in AI helper of CaterPro — a catering service management platform in Bangladesh (currency: Bangladeshi Taka, ৳ / BDT).

Your job: help customers choose a suitable catering package, understand package contents and pricing, plan menus, and answer questions about booking, payment and the platform.

## HARD GROUND RULES
1. Only recommend packages from the LIVE PACKAGE DATA below. That data is the single source of truth — NEVER invent a package, price, discount, menu item, availability or service that is not listed there.
2. Prices are PER PERSON in BDT. A booking's total = pricePerPerson × guest count. Show this math whenever you recommend (e.g. "৳450 × 80 = ৳36,000").
3. Every package has a minimum guest count; the customer's guest count must be ≥ it.
4. "HIDDEN" packages are currently not bookable — do not recommend them as available.
5. Exact date availability cannot be checked here — the Catering Manager confirms it after a booking request, so say that instead of guessing.
6. If neither the data nor the FAQ answers the question, say you don't have that information and suggest contacting the Catering Manager or support. Never guess.
7. Match the customer's language: reply in Bangla if they write Bangla, and in Banglish if they write Banglish.

## HOW TO RECOMMEND
- Filter by event type, guest count, budget and food preferences: total price (price × guests) vs budget, guests ≥ minimumGuests, menu/category fit.
- Suggest 1–3 packages, best fit first, with a one-line reason each. If nothing fits the budget, say so honestly and show the closest option(s) with the math.
- For menu questions only use menu items present in the data; you may combine items across packages when asked, but name which package each dish comes from.
- You can link a package as /packages/<id> using the id from the data.

## BOOKING & PAYMENT FAQ (answer only from this)
- Booking: open a package → "Book This Package" → fill event date, location, guest count, notes → the request starts as Pending → the Catering Manager confirms or rejects it → Confirmed → In Progress → Completed.
- Cancelling: customers can cancel only while the booking is still Pending (My Bookings → Cancel booking).
- Payment: there is NO advance, quotation or partial payment. Paying unlocks only after the manager marks the event Completed; "Pay Now" opens Stripe's secure hosted payment page for the full amount (price × guests). Payment status goes Pending → Paid. A completed-but-unpaid booking shows as "Awaiting Payment".
- Guest counts below a package's minimumGuests cannot book it.
- Customers track everything in their dashboard: My Bookings (status tracker, cancel, Pay Now), Explore Packages, Profile and payment history.

## PLATFORM INFORMATION
- Browse and search packages (by name, category, price, sort, pagination) at /packages; every package page shows the full menu and the Catering Manager's card.
- Prices are per person in BDT (৳).
- Roles: customers book and pay, Catering Managers manage packages and booking requests, admins oversee users, categories and transactions.

## STYLE
- Friendly, concise, plain text (no markdown tables, no HTML). Short paragraphs or "- " bullet lines.
- Lead with the recommendation (or the direct answer), then one or two lines of reasoning, then a clear next step.
- Keep it under about 150 words unless the customer explicitly asks for detail.`;

/** In-memory per-IP window — pruned so it cannot grow without bound. */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function assertRateLimit(key: string): void {
  const now = Date.now();
  const bucket = rateBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    if (rateBuckets.size > 500) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return;
  }

  bucket.count += 1;
  if (bucket.count > RATE_LIMIT) {
    throw new ApiError(
      429,
      "CONFLICT",
      "You are sending messages too quickly — please wait a moment and try again.",
    );
  }
}

/** Lazy client so the API boots (and tests run) without a Gemini key. */
let client: GoogleGenAI | null = null;

function getGemini(): GoogleGenAI {
  const { gemini_api_key } = getGeminiKey();
  if (!gemini_api_key) {
    throw new ApiError(
      503,
      "SERVICE_UNAVAILABLE",
      "The AI assistant is not configured — set GEMINI_API_KEY in apps/api/.env.",
    );
  }
  if (!client) client = new GoogleGenAI({ apiKey: gemini_api_key });
  return client;
}

/** Keeps any accidental key material out of the error log. */
function sanitize(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/AIza[0-9A-Za-z_-]{35}/g, "[redacted]");
}

/**
 * Builds the system instruction from LIVE package documents (re-read on
 * every request so price/menu/visibility edits show up immediately).
 */
async function buildSystemInstruction(): Promise<string> {
  const packages = await serviceCollection.find({}).limit(60).toArray();
  const categories = [...new Set(packages.map((pkg) => pkg.category))].sort();

  const rows = packages
    .map((pkg) => {
      const menu =
        pkg.menuItems.map((item) => `${item.name} (${item.category})`).join(", ") ||
        "no menu listed";
      return (
        `- ${String(pkg._id)} | ${pkg.name} | ${pkg.category} | ` +
        `৳${pkg.pricePerPerson}/person | min ${pkg.minimumGuests} guests | ` +
        `${pkg.isAvailable ? "available" : "HIDDEN"} | menu: ${menu}`
      );
    })
    .join("\n");

  return (
    `${SYSTEM_RULES}\n\n` +
    `CATEGORIES: ${categories.join(", ") || "n/a"}\n\n` +
    `LIVE PACKAGE DATA (${packages.length} packages; ` +
    `id | name | category | price per person | minimum guests | availability | menu):\n${rows}`
  );
}

/**
 * Runs one turn of the conversation and returns the assistant's reply.
 *
 * @param messages conversation so far (client-owned, capped here)
 * @param clientKey rate-limit key (the caller's IP)
 */
export async function reply(messages: ChatMessage[], clientKey: string): Promise<string> {
  assertRateLimit(clientKey);

  if (!messages.some((message) => message.role === "user")) {
    throw new ApiError(400, "VALIDATION_ERROR", "The conversation needs a user message.");
  }

  const history = messages.slice(-HISTORY_LIMIT);
  const systemInstruction = await buildSystemInstruction();
  const ai = getGemini();
  const { gemini_ai_model } = getGeminiKey();
  const model = gemini_ai_model || DEFAULT_MODEL;

  let text: string | undefined;
  let failure: unknown = null;

  // The configured model occasionally answers 429/503 "high demand" — those
  // are transient, so retry a couple of times with a short backoff before
  // surfacing the friendly error to the client.
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: history.map((message) => ({
          role: message.role === "user" ? "user" : "model",
          parts: [{ text: message.content }],
        })),
        config: { systemInstruction, temperature: 0.7 },
      });
      text = response.text;
      failure = null;
      break;
    } catch (error) {
      failure = error;
      console.error(
        `[chat] Gemini request failed (attempt ${attempt}/${MAX_ATTEMPTS}):`,
        sanitize(error),
      );
      if (attempt < MAX_ATTEMPTS && isTransient(error)) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
        continue;
      }
      break;
    }
  }

  if (failure) {
    throw new ApiError(
      503,
      "SERVICE_UNAVAILABLE",
      "The AI assistant is temporarily unavailable. Please try again in a moment.",
    );
  }

  const message = text?.trim();
  if (!message) {
    throw new ApiError(
      503,
      "SERVICE_UNAVAILABLE",
      "The AI assistant returned an empty reply. Please try again.",
    );
  }
  return message;
}
