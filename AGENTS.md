# AGENTS.md

CaterPro monorepo (npm workspaces): `apps/api` (Express), `apps/web` (Next.js 16
App Router), `packages/shared` (Zod schemas, roles, API types — single source of
truth). `README.md` documents the milestone-1 design (auth flow, RBAC matrix,
error envelope) but **parts of it are now stale** — trust the code.

## Status — all commands green (verified 2026-12-22)

Auth was mid-refactor (`src/lib/*` deleted, `config/env.ts` commented out).
It has been **restored** — recovered from git history (commit `d81214a`,
original milestone-1 code) and adapted — and the booking feature was built on
top of it. Exception: `src/index.ts` carries its old entrypoint as a
commented-out block at the top (added in commit `358b87f`) above the live
`main()` — dead code; don't revive it, and don't assume "the commented-out
blocks are gone" like older versions of this file claimed.

| Command | State |
| --- | --- |
| `npm run lint` | ✅ passes |
| `npm run typecheck` | ✅ 0 errors (builds shared first, then api + web) |
| `npm run build` | ✅ shared → api → web |
| `npm test` | ✅ 38 pass (MongoDB reachable) — 11 pass + 27 skipped when it isn't (the JWT and integration suites need a DB for Better Auth's JWKS) |
| `npm run seed` | ✅ creates `admin` / `manager1` / `manager2` / `customer` @caterpro.dev |
| API runtime (`npx tsx watch src/index.ts`, :4000) | ✅ boots + connects to Atlas |

Live auth surface (all verified with curl):
`/api/auth/*` (Better Auth — incl. `GET /api/auth/jwks` and `GET /api/auth/token`
from the JWT plugin), `POST /api/token`, `GET /api/users/me`,
`PATCH /api/admin/users/:id/role`, `GET /api/health`,
`GET /api/rbac/{admin,manager,customer}`.


## Commands (from repo root)

```bash
npm run build:shared   # build packages/shared → dist (REQUIRED first, see below)
npm run dev            # shared watch + api (tsx watch) + web (:3000)
npm run lint           # eslint: root config for api+shared, then web's own
npm test               # vitest, api workspace only
npm run build          # shared → api → web
```

Single test (from `apps/api`): `npx vitest run tests/roles.test.ts` (3 pass),
or `npx vitest run -t "shared roles"`. A `-t "RBAC"` filter matches **0
tests** — no test title contains it (27 tests skip by default, i.e. whenever
MongoDB is unreachable).

Live Stripe E2E (from repo root): `npx tsx e2e_stripe.ts` — drives the
**running dev API on `:4000`** through booking → manager status advances →
Checkout session (incl. open-session reuse) → settlement → idempotency, and
deletes every doc it created. Needs Atlas reachable via `apps/api/.env` and
Stripe test keys (backfilled from `apps/web/.env`).

## Gotchas

- **`@caterpro/shared` resolves to `dist`, not `src`** (its `exports` point at
  `dist/`; no tsconfig path mapping). Editing `packages/shared` without
  `npm run build:shared` makes typecheck/tests/web silently use a stale build.
  `typecheck` and `dev` build it for you; **`npm test` and `dev:web` do not**.
- **`config/env.ts` is live again** (restored from git history) and loads
  `.env` itself; `config/db.ts` also loads it (dotenv is idempotent, either can
  run first). The schema requires `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`,
  `WEB_ORIGIN` — all present in `apps/api/.env`. `JWT_SECRET` was **removed**
  when tokens moved to the Better Auth `jwt()` plugin (asymmetric JWKS signing);
  only `JWT_TTL_SECONDS` remains, and `.env` may still carry a stale
  `JWT_SECRET` line that is now ignored.
  **`MONGODB_URI` was deliberately dropped from the schema**: Atlas creds are
  `MONGODB_USER` / `MONGODB_PASS` read by `config/db.ts` (`authSource=admin`,
  creds `encodeURIComponent`-ed on purpose). `.env.example`/README still mention
  `MONGODB_URI` — ignore them for dev.
- **`lib/db.ts` picks its connection at `connectDb()`**: `MONGODB_URI` set
  (only the test suite sets it) → dedicated client to that URI (local test db);
  unset (dev/prod) → borrows `config/db.ts`'s Atlas client and its `cater_pro`
  database, so Better Auth and every model share one DB. It never closes the
  borrowed client itself (`closeDb()` delegates to `disconnectFromMongoDB()`).
- **API is ESM with `moduleResolution: "NodeNext"`** — relative imports need
  explicit `.js` extensions (`import { getDb } from "./db.js"`) even in `.ts`
  files. Match the existing style.
- **Tests need local MongoDB** at `mongodb://127.0.0.1:27017`. The integration
  suite now imports cleanly and skips without it (`describe.skipIf` in
  `tests/integration/api.test.ts` + a `mongoAvailable()` probe). Vitest injects
  all env itself (`vitest.config.ts`), so unit tests need no `.env`.
- **`@types/react` is also declared at the repo root** (root
  `package.json` devDeps, `^19`): `next` is hoisted to root `node_modules`,
  and if React types exist only under `apps/web/node_modules`, next's own
  `.d.ts` resolves `React` as `any` — hidden by `skipLibCheck`, so it surfaces
  only as `TS7006 Parameter 'event' implicitly has an any type` on
  `<Link onClick={…}>`. Keep the root devDependency in sync with `apps/web`.
- **Never run `npm install` under a live `next dev`** — re-hoisting moves
  packages (e.g. `next` from `apps/web/node_modules` → root) out from under
  Turbopack. Symptoms: `Could not find the Next.js package (next/package.json)`
  + `Failed to generate static paths for /packages/[id]` +
  `WorkerExitError: static paths worker exited with code: 1` in
  `apps/web/.next/dev/logs/next-development.log`, and **500 on dynamic routes
  only** (static routes keep working from cache). Fix: stop `next dev`,
  `rm -rf apps/web/.next/dev`, restart — then hard-reload the browser (stale
  chunks also produce `module factory is not available` client errors).
- **No CI** — lint/typecheck/test are local-only; run them yourself before
  claiming work is verified.

## API structure (current)

- `app.ts` exports **`createApp()`** (factory — call it *after* `connectDb()`;
  `index.ts` does) and mounts, in order: CORS → Better Auth `/api/auth/*`
  (**before** `express.json()`) → `express.json` → `GET /api/health` →
  `POST /api/token` → `GET /api/users/me` → admin account routes
  (`POST /api/admin/users`, `PATCH /api/admin/users/:id/role`,
  `PATCH /api/admin/users/:id/status` — all in `profile.routes.ts`, admin-only)
  → `/api/rbac/*` → `/api/v1/*` (from `route/server.ts`) → `GET /` → 404 →
  error handler. Tests import `{ createApp }` from `app.js`.
- **Auth**: Better Auth with `mongodbAdapter(getDb())` and
  `user.modelName: "users"` — **auth accounts and app profiles share ONE
  `users` collection** (`lib/users.ts` reads it too). `role` is an
  `additionalFields` entry with `input: false` + default `customer`, so sign-up
  bodies can never supply a role. `POST /api/token` exchanges a session cookie
  (or still-valid bearer) for a short-lived JWT; `GET /api/users/me` returns the
  `UserProfile`. `lib/db.ts` owns the connection (see Gotchas).
- **JWT access tokens run through Better Auth's `jwt()` plugin**
  (`better-auth.com/docs/plugins/jwt` — config in `lib/auth.ts`, helpers in
  `lib/jwt.ts`). **There is no `JWT_SECRET`**: the plugin keeps an asymmetric
  Ed25519 key pair in the `jwks` collection and publishes it at
  `GET /api/auth/jwks`, so `signAccessToken` → `auth.api.signJWT` and
  `verifyAccessToken` → `auth.api.verifyJWT` (key picked by the token's `kid`,
  plus iss/aud). `jwt({ jwt: { definePayload } })` stamps `sub`/`email`/`name`/
  `role`/`typ:"access"`, and `verifyAccessToken` rejects any token whose `typ`
  isn't `"access"` — hand-crafted and other-flow JWTs are refused even when the
  signature is real. `POST /api/token` (session → bearer, bearer → re-sign)
  answers `401 TOKEN_EXPIRED` for a correctly-signed-but-stale token;
  `middleware/authenticate.ts` accepts **either** a Bearer (JWKS-verified) or
  the session cookie and **always re-loads `role` from the DB** — a stale or
  demoted user's old token loses access on the very next request. The web
  client holds the token in memory (`lib/api.ts`) and re-mints it on 401;
  `jwtClient()` in `auth-client.ts` exposes the plugin's `/token` + `/jwks`.
  Coverage: `tests/jwt.test.ts` (round-trip, tamper/forged payload, foreign
  signing key, expired → `TOKEN_EXPIRED`, wrong `typ`, missing `role`) and the
  JWT/ownership block in `tests/integration/api.test.ts` (JWKS publish,
  `/api/auth/token` bearer, admin-only `/api/v1/users`, cross-customer and
  cross-manager booking 401/403/200, and a demoted account's own bearer
  flipping to 403 on the next request) — both suites skip when MongoDB is
  down.
- Live `/api/v1` endpoints: `GET /services` (paginated envelope, validated
  query), `GET /services/:id` (`{ data: { package, manager } }`),
  `POST /services` + `PATCH /services/:id` + `DELETE /services/:id`
  (manager/admin package CRUD — ownership checked in the service layer,
  `managerId`/`status`/timestamps are server-owned and absent from
  `createPackageSchema`; create returns `201`), `GET /users`
  (bare `{ data }`, **admin-only** since the JWT audit — it returns the whole
  account list for the admin dashboards' Managers/Customers tables; customers
  and managers read themselves via `/api/users/me`), `GET|POST /bookings`,
  `GET /bookings/:id`,
  `PATCH /bookings/:id/cancel`, `PATCH /bookings/:id/status`,
  `POST /bookings/:id/pay` (opens Stripe Checkout → `{ data: { url,
  sessionId, alreadyPaid } }`), `POST /bookings/:id/pay/verify` (owner +
  admin; re-fetches the session from Stripe before settling),
  `GET /payments` (**authenticated + role-scoped**
  since the payments rewrite: customer → own, manager → own, admin → all;
  it used to be public — never remove `protectedHandler` from it),
  `GET|POST /categories`, `PATCH|DELETE /categories/:id` (new
  `modules/categories/`: **GET is public** — the signed-out package browser
  filter needs it — while writes are admin-only; the 5 built-in categories
  are idempotently seeded into the `categories` collection on first read so
  Edit/Delete always has documents; delete returns `409` while any package
  still uses the name).
- **CaterPro Assistant (AI chat)**: `POST /api/v1/chats`
  (`modules/chat/`: `chat.route.ts` → `chat.service.ts`) — **public** on
  purpose (shoppers ask before signing in), body validated with
  `chatRequestSchema` (`{ messages: [{ role: user|assistant, content ≤2000 }] }`,
  ≥1 ≤20 messages; the **client owns the history** — nothing is stored
  server-side), answers `{ data: { message } }`. Gemini via `@google/genai`
  (`ai.models.generateContent` + `config.systemInstruction`), key/model read
  from `GEMINI_API_KEY` / `GEMINI_AI_MODEL` (apps/api/.env through
  `getGeminiKey()` — **backend only, never sent to the browser**), model falls
  back to `gemini-3.8-flash` when unset (the old `gemini-2.0-flash` is gone —
  Google returns 404 for it). The system instruction is **rebuilt from live
  Mongo package docs on every request** (id | name | category | ৳/person |
  min guests | available/HIDDEN | menu names only) plus hard ground rules:
  never invent a package/price/menu/availability, prices are per person
  (total = ৳pp × guests — show the math), exact date availability is the
  Catering Manager's call, booking/payment answers come from a fixed FAQ in
  the prompt, reply in the customer's language (Bangla/Banglish). Transient
  provider errors (429/503 "high demand" — **common with the configured
  `gemma-4-26b-a4b-it`**, and `thinkingBudget` is NOT supported by it) are
  retried up to 3× with backoff before the friendly `503 SERVICE_UNAVAILABLE`
  the UI shows with a Retry. Per-IP in-memory rate limit: **20 msgs/min,
  checked before any AI call** → `429` with code `CONFLICT` (the shared
  `ApiErrorCode` set has no 429-specific code). Missing key → lazy
  `503 SERVICE_UNAVAILABLE` (mirrors `lib/stripe.ts`); Gemini failures are
  logged sanitized (AIza-key regex redacted).
- **Package `category` is a free string** (`createPackageSchema` /
  `packageListQuerySchema` no longer use the `PACKAGE_CATEGORIES` enum):
  categories are DB-backed so the admin can add new ones. The service layer
  rejects unknown names via `assertCategoryExists` (built-in OR a row in
  `categories`) — don't "helpfully" re-add the enum. `CateringPackage.category`
  is `string` for the same reason; `PACKAGE_CATEGORIES` remains the built-in
  seed list (`PACKAGE_CATEGORY_DESCRIPTIONS` in shared holds their copy).
- **Bookings are fully authenticated** — every route runs behind
  `protectedHandler`. Ownership: customers see/cancel/pay their own bookings,
  the owning manager (from `booking.managerId`) advances status, admins can do
  everything. Money rules live in `bookings.service.ts`: `pricePerPerson` comes
  from the package doc, `totalAmount = pricePerPerson × guestCount` is computed
  server-side (`createBookingSchema` has **no amount fields**, so client input
  can't affect it), guests must be ≥ `minimumGuests`, cancel only while
  `pending`, checkout only when `bookingStatus === "completed"` and unpaid.
  **Stripe Checkout (hosted redirect) owns the money path** (Pay After
  Service Completion): `POST /:id/pay` creates — or reuses, one open session
  per booking so retries/tabs can't double-charge — a `bdt` session priced
  at `totalAmount × 100` with `metadata.bookingId`; the session id lives on
  `bookings.stripeSessionId` and is **never serialized to clients** (stripped
  in `toWireBooking`). Payment settles only after server-side verification:
  `POST /:id/pay/verify` re-fetches the session from Stripe (must be
  `complete` + `paid` + metadata match), while the optional webhook
  (`POST /api/webhooks/stripe` — raw body mounted BEFORE `express.json()` in
  `app.ts`, only present when `STRIPE_WEBHOOK_SECRET` is set) and a lazy
  reconciliation inside `getBookingDetail` cover missed redirects. All three
  funnel into `settleBookingPayment`, whose atomic claim
  (`paymentStatus: {$ne: "paid"}` → insert `payments` record → rollback if
  the insert fails) guarantees **exactly one** payment per booking
  (`paymentMethod: "stripe"`, `transactionId` = Stripe `payment_intent` id,
  else the session id). `lib/stripe.ts` builds the client lazily and
  `config/env.ts` **backfills `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET`
  from `apps/web/.env`** (skipped under the test env), so the key pair lives
  in one place; with no key `/pay` fails `503 SERVICE_UNAVAILABLE`.
- **Vercel production deploy — WORKING (verified 2026-12-23)**: project
  `cater-server` is linked **at the repo root** (`.vercel/project.json`;
  the old `apps/api/.vercel` link pointed at a deleted project and is gone),
  live at **`https://cater-server-two.vercel.app`** (the `cater-server`
  alias was taken). Deploy from the repo root — `vercel --prod --yes` —
  because the CLI uploads only the cwd, so an `apps/api`-cwd deploy omits
  `packages/shared`. Three config files make it work (all uncommitted):
  root `vercel.json` (`buildCommand: npm run build --workspace @caterpro/api`,
  `outputDirectory: public` with a placeholder `public/index.html`, and
  **rewrites `/api` + `/api/(.*)` → `/api/index`**), `api/index.mjs`
  (`export { default } from "../apps/api/dist/vercel.js"`), and
  `.vercelignore` (blocks `.env*` — the CLI does NOT follow `.gitignore`,
  so without it every secret in `apps/api/.env` uploads). Two hard-won
  rules for the entry file: it **must be `.mjs`** (root package.json has
  no `"type": "module"`, so a `.ts` entry compiles to CJS and `require()`s
  the ESM `apps/api` output → every invocation dies with `ERR_REQUIRE_ESM`)
  and it **must be `index.mjs` + the rewrite** (in a non-Next.js project
  Vercel's `api/[...path]` catch-all matches only ONE path segment —
  `/api/health` works, `/api/v1/services` gets an edge 404). Runtime config
  comes from Vercel env vars (`BETTER_AUTH_SECRET`, `MONGODB_USER`/`MONGODB_PASS`,
  `GEMINI_API_KEY`/`GEMINI_AI_MODEL`, `STRIPE_SECRET_KEY`, `NODE_ENV`,
  `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` (Google sign-in — **not set yet**),
  `BETTER_AUTH_URL` (the API's own URL) / `WEB_ORIGIN` (the **web app's**
  URL — it also feeds Better Auth `trustedOrigins`, CORS, and the Stripe
  success/cancel redirects), not from `apps/api/.env`;
  `STRIPE_WEBHOOK_SECRET` is not set,
  so the Stripe webhook route does not mount on Vercel. **Google sign-in on
  Vercel needs one extra rule**: Better Auth builds the Google `redirect_uri`
  from `BETTER_AUTH_URL`, so if it stays the API's own URL the round-trip ends
  on the API host, the session cookie is set there, and the web app (a
  *different* `*.vercel.app` site) never receives it. Set `BETTER_AUTH_URL` to
  the **web app's** URL on `cater-server` and register
  `<web>/api/auth/callback/google` in Google Cloud Console. Live-verified:
  `/api/health` (DB connected), `/api/v1/services`, `/api/auth/jwks`,
  401 envelopes, and a real `sign-in/email`. `apps/api/api/[...path].ts`
  and `apps/api/vercel.json` are restored to their committed form but are
  **inert** (they only apply under a Root Directory = `apps/api` setup,
  which is not the active one). Other uncommitted changes: `@caterpro/shared`
  removed from `apps/api/package.json` deps (still imported by ~24 source
  files — it resolves only via root hoisting; reinstalling workspaces may
  not re-link it), `.gitignore` + `apps/api/.gitignore` now ignore `.vercel`.
- **Vercel web deploy — WORKING (verified 2026-12-24)**: project
  `caterpro-web` (Root Directory `apps/web`, framework `nextjs`,
  `sourceFilesOutsideRootDirectory: true`), live at
  **`https://caterpro-web-taupe.vercel.app`**. Same rule as the API: deploy
  from the repo root so `packages/shared` uploads. **One directory links to
  one project**, so a bare `vercel --prod` only hits whichever project was
  linked last — use `npm run deploy:web` / `npm run deploy:api` (root
  `package.json`), which flip `.vercel/project.json` first. Four things
  that broke and must stay fixed:
  1. **Root `vercel.json` leaks into Root-Directory projects** (CLI merges
     upload-root config with the Root Directory's `apps/web/vercel.json`,
     Root Directory wins on conflicts only). So `apps/web/vercel.json` must
     keep ALL FOUR keys: `installCommand: "cd ../.. && npm install"`
     (install runs in the Root Directory, where `@caterpro/shared` is not
     resolvable from the registry), `buildCommand: "npm run build"` (fires
     the `prebuild` that rebuilds shared), `outputDirectory: ".next"`
     (root's `public` otherwise breaks the Next builder), and
     `rewrites: []` (root's `/api → /api/index` would otherwise hijack
     every web route before Next sees it).
  2. **Same-origin API proxy**: the browser only ever calls `<web>/api/*`;
     `next.config.ts` rewrites those to the Express API when
     `API_PROXY_TARGET` is set (production only — local dev keeps the
     direct cross-origin flow). Required because the two `*.vercel.app`
     hosts are different sites (vercel.app is on the PSL) and the Better
     Auth session cookie is `SameSite=Lax` — a cross-site fetch would never
     carry it, silently killing every session. The rewrite array is
     `afterFiles`, so `app/api/upload/route.ts` still wins (verified).
  3. **`@tailwindcss/oxide-linux-x64-gnu@4.3.3` is pinned in
     `apps/web/package.json` `optionalDependencies`**: npm's optional-deps
     lockfile bug (npm/cli#4828) had recorded only the win32 oxide binding,
     and every Linux build died with "Cannot find native binding" until the
     linux entry was added directly. If tailwindcss is ever bumped, bump
     this pin to match.
  4. Env vars (production): `NEXT_PUBLIC_API_URL` = the web URL (inlined at
     build), `API_PROXY_TARGET` = `https://cater-server-two.vercel.app`,
     `IMAGEBB_API_KEY`. Live-verified: `/`, `/packages`, `/assistant`,
     `/payment/{success,failure}` 200; proxy `/api/health` returns the
     Express envelope; sign-in through the proxy yields a first-party
     Set-Cookie that `/api/token` exchanges for a JWT; direct-API CORS
     echoes the web origin; `/dashboard` 307s to `/login?next=…`.
- Response shapes **differ per module**: `services` returns
  `{ data, total, page, limit, totalPages }`; `users`, `bookings`, `payments`,
  `categories` return bare `{ data }` (bookings create returns `201`, services
  create returns `201`, categories create returns `201`, services/categories
  delete returns `{ data: { id } }`, admin user create returns the bare
  `UserProfile` with `201`).
- **`services._id` / `users._id` / `managerId` / `bookings._id` are MIXED
  types** — legacy docs store plain strings, newer docs store ObjectIds. Every
  lookup must try the string first, then `new ObjectId(id)` (see
  `findPackageById` / `findManager` in `services.service.ts`,
  `findBookingById` in `bookings.service.ts`, `findUserById` in
  `lib/users.ts`); a string-only lookup makes new docs 404.
- **All 15 demo packages' `managerId`s point at the seeded manager auth
  accounts** (`manager1@caterpro.dev` / `manager2@caterpro.dev` — the accounts
  `npm run seed` creates), with Rahim's/Karim's business profiles copied onto
  them so package cards still show "Royal Feast Catering" / "Taste Paradise
  Catering". The legacy profile docs `676b...0002`/`676b...0003` were kept
  (nothing deleted) but nothing references them anymore. This re-point is what
  makes "the owning manager advances the booking" work end-to-end.
- Menu items mostly ship **without `image`** — pages fall back to per-category
  Unsplash photos (`menuItemImage()` in
  `apps/web/src/components/packages/menu-images.ts`, URLs verified live; used
  by both the package detail and booking details pages). Menu images are
  conventionally on `images.unsplash.com`, but `next.config.ts` allows **any
  https host** (`remotePatterns` hostname is `"**"`), so don't assume the
  config enforces Unsplash-only.
- New feature modules follow `src/modules/<name>/`:
  `service.route.ts` → `services.controler.ts` → `services.service.ts` →
  `services.model.ts`. **`controler` is misspelled in the real filename** — match
  it (or rename all four together, don't half-fix it). Note the directory is
  `modules/service` (singular) while its files are `services.*`.
- Error envelope for API errors:
  `{ "error": { "code", "message", "details" } }`, codes in `packages/shared`.

## Conventions that differ from defaults

- **Roles are always re-loaded from the DB per request** (`authenticate`
  middleware); never trust a role claim inside a JWT. `admin` is allowed on staff
  routes only by explicit declaration per route — **no implicit role hierarchy**.
- **Add validation schemas to `packages/shared/src/schemas.ts`** — web forms and
  the API import the same Zod schema; don't duplicate rules on either side.
  **Zod is v4** — the house style uses top-level formats (`z.email()`, see
  `schemas.ts`), not the v3 `z.string().email()` chain.
- ESLint is split: root `eslint.config.mjs` covers api+shared and explicitly
  ignores `apps/web/**`; web has its own `apps/web/eslint.config.mjs`. Root
  `npm run lint` runs both. Unused vars must be prefixed `_`; `import type`
  (inline type imports) is enforced.

## Web (Next.js 16)

- **Animation system** — `motion/react` (framer-motion) is the standard;
  every motion component honours `useReducedMotion`, CSS hovers use
  `motion-safe:`/`motion-reduce:` variants. Building blocks in
  `components/anim/`: `FadeIn` (scroll-reveal, used by all landing
  sections) and `Stagger`/`StaggerItem` (staggered grid reveal — category
  cards, how-it-works steps, featured packages, the `/packages` grid;
  grids remount on filter changes so they re-reveal). Surface-by-surface:
  Hero has a staggered entrance; `PackageCard` lifts + zooms its image on
  hover; chat bubbles/Thinking rows rise in on append (`chat-panel.tsx`);
  the floating widget springs open from the bottom-right origin, the
  greeting pops in after 0.4s and the FAB icon morphs ChefHat↔X
  (`chat-widget.tsx`, `AnimatePresence`); `BookingProgress` connectors
  grow left→right and step circles spring in staggered, plus a pulse ring
  on the active step — colors use `transition-colors` so the 5s status poll
  animates instead of jumping; payment result icons pop with a spring.
  Never add an animation that ignores reduced-motion.
- Public pages: `/` (landing), `/packages` (grid + search/category/price/sort/
  pagination, `limit=8`; **reads a landing `?category=` param** — the home
  page's "Popular Catering Categories" cards
  (`components/home/categories.tsx`) are `Link`s to
  `/packages?category=<PACKAGE_CATEGORY>` so clicking one opens the browser
  pre-filtered; `packages-browser.tsx` picks the param up from
  `window.location.search` in a deferred effect before its first fetch
  (`paramsRead` gate — no unfiltered flash, no `useSearchParams`/Suspense)),
  `/packages/[id]` (detail + menu + manager card),
  `/packages/[id]/book` (booking form from `Booking Details.pdf`), **`/assistant`
  (CaterPro Assistant AI chat — `components/chat/chat-panel.tsx`)** plus the
  Stripe Checkout result pages `/payment/success` (runs the server-side
  verify) and `/payment/failure` (cancel landing). Booking
  details page: `/dashboard/customer/bookings/[id]` (details + progress
  tracker + cancel/pay); dashboard home: `/dashboard`. All data is fetched **client-side** via `api.get()` from
  `lib/api.ts` — there are no server-side data fetches yet. Pages that export
  their own `metadata` get a specific `<title>` (`/packages`,
  `/packages/[id]/book`, `/dashboard/customer/bookings/[id]`,
  `/payment/success`, `/payment/failure`, `/assistant`); `/packages/[id]`
  falls back to the root metadata. Cards are
  shared: `components/packages/package-card.tsx` (`PackageCard` +
  `PackageCardSkeleton`).
- **Floating AI assistant widget**: `components/chat/chat-widget.tsx`
  (`ChatWidget`) is mounted once in `app/layout.tsx` and renders a static
  bottom-right bubble (`fixed bottom-5 right-5 z-50` — navbar is `z-40`) on
  **every page**: closed it shows the standing greeting **"How can I help
  you?"** button + a round ChefHat FAB; clicking either opens a compact
  chat window (`min(92vw,380px)` × `min(72vh,560px)`, green header, Esc to
  close) that reuses `ChatConversation` from `components/chat/chat-panel.tsx`
  — the same component the `/assistant` page uses (`variant="page" |
  "widget"`; the conversation keeps its history in React state and posts it
  to `POST /api/v1/chats` each turn). The widget **hides itself on
  `/assistant`** (`usePathname()`), and there is deliberately **no navbar
  link** — the bubble is the entry point everywhere.
- Dashboard (`/dashboard`) is **role-based**, designed after the PDFs in
  `apps/web/public` (`Customer / Manager / Admin Dashboard.pdf`):
  `app/dashboard/page.tsx` switches on `user.role` between
  `components/dashboard/{customer,manager,admin}-dashboard.tsx`. Shared pieces
  (KPI `StatCard`, `Section`, `DataTable`, `BarChart`,
  `DashboardHeader`, money/date/`shortId` helpers) live in
  `components/dashboard/dashboard-parts.tsx`.
  - **Layout** (`app/dashboard/layout.tsx`): left sidebar where the logo used
    to be — round `UserAvatar` (`components/auth/user-avatar.tsx`, default
    person-glyph fallback when `user.image` is missing) → username → **Back to
    home page**, then the role's nav (customer: Overview/Explore Packages/My
    Bookings/Profile; manager adds Packages/Booking Requests/Confirmed
    Events/Payments; admin adds Managers/Customers/Categories/All
    Bookings/Transactions). **The sidebar acts like tabs**: clicking a nav
    item swaps only the right-hand panel (view state lives in
    `components/dashboard/dashboard-nav.tsx` — `DashboardNavContext` +
    `useDashboardNav()` — provided by the layout; each dashboard component
    early-returns the matching view, with `overview` as the default). The
    active view id stays in the URL as `#view` via `history.replaceState`
    (Next 16 syncs native history calls with its router), so
    `/dashboard#profile` deep-links straight to that view and refreshes
    restore it; a stale/unknown hash for the role falls back to `overview`.
    On mobile the sidebar
    becomes a top block with a horizontal scroll nav; the content header keeps
    the role badge + Sign out.
  - **Data** (all client-side): customer → bookings + `services?limit=100`
    (KPIs, `#explore` Explore Packages grid reusing `PackageCard` — first 6
    plus a "View all" link, `#mybookings` table per `Customer My Bookings.pdf`
    with **ID/Package/Date/Guests/Total/Payment/Status/Action — View +
    Cancel (pending) + Pay Now (completed & unpaid)** — Pay Now POSTs
    `/pay` and navigates the full page to the returned Stripe URL — and the
    bookings list **polls every 5 s** (silent, skipped while the tab is
    hidden) so a manager's status change shows up without a refresh; the
    Overview also renders a **Payment History** table from
    `GET /api/v1/payments` (Transaction/Booking/Amount/Method/Status/Paid
    at); manager → bookings +
    `services?limit=100` filtered client-side by `managerId` +
    `payments` filtered by `managerId` (Accept/Reject calls
    `PATCH /bookings/:id/status`); admin → bookings + `users` + services +
    payments (KPIs, revenue chart, most-popular packages, managers/customers/
    packages/categories/tables).
  - **Manager views follow the `Manager *.pdf` set** (all in
    `components/dashboard/manager-dashboard.tsx` unless noted):
    overview embeds a **Booking requests table with Accept/Reject** below the
    revenue chart (Customer/Event/Date/Guests/Total/Action); the `#requests`
    view adds Location + Package columns and the "price is fixed" note;
    `#events` (Confirmed Events) has status **filter pills**
    (confirmed/in-progress/completed, default `confirmed`) and an
    Update column that advances one step via `PATCH /bookings/:id/status`
    (`In Progress` → `Complete` → `Done`);
    `#payments` is "Payments & Revenue" — 4 KPI tiles + a merged table of
    paid payments **and** completed-but-unpaid bookings ("Awaiting Payment"
    rows come from the bookings list, not the payments API), each row with a
    View link to `/dashboard/customer/bookings/:id`; `#packages` is
    `components/dashboard/package-manager.tsx` (full CRUD: table +
    Add/Edit form with menu-items editor → `POST|PATCH|DELETE /api/v1/services`,
    edits send only the form fields so `image`/`isFeatured`/`isAvailable`
    are never clobbered, delete uses `window.confirm`).
  - **Admin views follow the `Admin *.pdf` set** (all in
    `components/dashboard/admin-dashboard.tsx`):
    overview = KPIs + revenue chart + most-popular + a **Managers table**
    (Name/Packages/Bookings/Status); `#managers` = search + status filter +
    Actions **View (dialog) / Deactivate|Activate** (`PATCH
    /api/admin/users/:id/status`, admins can't lock themselves out) + **Add
    manager** form (`POST /api/admin/users` — server-side `auth.api.signUpEmail`
    then `setUserRole`, since sign-up always yields `customer`; duplicate
    emails surface as `409 CONFLICT`); `#customers` = search + role filter +
    inline **Change role select** (`PATCH …/role`, own row disabled) + View;
    `#packages` = search/category/visibility filters + **View / Hide|Show /
    Remove** (`PATCH /api/v1/services/:id { isAvailable }` / `DELETE`);
    `#categories` = Icon/Name/Description table + Add/Edit/Delete form
    (icon uploads via the `/api/upload` proxy) → `POST|PATCH|DELETE
    /api/v1/categories`; `#bookings` = 5 filters (customer search, manager
    select, event date, payment status [Paid/Awaiting Payment/Unpaid derived
    client-side], booking status) + View links; `#transactions` = 4 KPI tiles
    (revenue/successful/pending/failed-refunded) + table with Customer/Manager
    joined from the users list. Every "View" is a local `ViewDialog` modal or
    a link to `/packages/:id` / `/dashboard/customer/bookings/:id`.
    **Category lists are live everywhere**: `packages-browser.tsx` and
    `package-manager.tsx` fetch `/api/v1/categories` (static
    `PACKAGE_CATEGORIES` fallback on error), so admin-added categories show up
    in public filters and package forms without code changes.
  - Booking list rows carry **`packageName` / `customerName`** — bulk-joined
    in `listBookings()` (`bookings.service.ts`, mixed-id `$in`) so tables
    need no N+1 fetches. `GET /api/v1/users` strips `password`
    (`users.service.ts` projection) and `UserProfile.image` (Better Auth
    `image`) feeds the avatar.
  - **Profile** (`components/dashboard/profile-editor.tsx`, all three roles,
    `#profile` section, from `Customer Profile.pdf`): account facts + photo
    upload + full name / email (read-only) / contact number. **Every write
    goes through Better Auth** (`authClient.updateUser({ name, phone })` /
    `{ image }`) — no custom profile endpoint. `phone` is a Better Auth
    `additionalFields` entry (`lib/auth.ts`, `input: true`; `role` stays
    `input: false`, `email` is rejected by `update-user` outright) and is
    serialized into `UserProfile.phone` (`lib/users.ts`). The client learns
    the field via `inferAdditionalFields` in `lib/auth-client.ts` (schema
    mirrored — no cross-workspace type import).
    Managers additionally get `components/dashboard/business-editor.tsx`
    beside the personal form (2-col grid, `Manager Profile.pdf`): business
    name / description / address / business image, all four written via
    `authClient.updateUser` as `additionalFields` (`input: true` in
    `lib/auth.ts`, mirrored in `lib/auth-client.ts`, serialized into
    `UserProfile` by `lib/users.ts`).
  - **Avatar upload**: `POST /api/upload`
    (`app/api/upload/route.ts`) — session-cookie-guarded proxy that forwards
    the file to `https://api.imgbb.com/1/upload` using `IMAGEBB_API_KEY`
    from `apps/web/.env` (**server-side only**, never exposed to the
    browser); 5 MB / JPEG-PNG-WebP-GIF limits, upstream error text is
    forwarded in the 502 message. Note: ImgBB may return
    `103 You have been forbidden to use this website` for a flagged
    key/IP — that's an ImgBB-side block, not an app bug.
- Booking flow: **Book This Package** (`components/packages/package-detail.tsx`)
  → `/packages/[id]/book` (`components/bookings/booking-form.tsx` — validates
  with `createBookingSchema` from shared, shows a display-only total preview,
  requires auth with a sign-in/register prompt carrying `?next=`) → on success
  `router.push` to `/dashboard/customer/bookings/[id]`
  (`components/bookings/booking-details.tsx` — per
  `Customer Booking Details.pdf`: header **`Booking {shortId}`** with status
  + payment badges, "Current:" shows `BOOKING_STATUS_LABELS` (tracker steps
  are Pending/Confirmed/In Progress/Completed), "Special notes";
  fetches `GET /api/v1/bookings/:id` (re-polls every 5 s while loaded, so
  manager status changes and the Pay button appear live), renders
  `BookingProgress` +
  `BookingStatusBadge` from `components/bookings/booking-status.tsx`, cancels
  via `PATCH …/cancel` with an inline confirm. **Pay** (`POST …/pay`)
  returns `{ data: { url, sessionId, alreadyPaid } }` and the browser does a
  full-page navigation to Stripe's hosted checkout. Stripe then redirects to
  the dedicated result pages wired into `success_url`/`cancel_url`:
  **`/payment/success?session_id=…&booking_id=…`**
  (`app/payment/success/page.tsx` + `components/payments/payment-success.tsx`)
  runs `POST …/pay/verify` (idempotent) and renders the outcome with a
  **View My Bookings** button (`/dashboard#mybookings`) plus a booking-
  details link; **`/payment/failure?booking_id=…`**
  (`app/payment/failure/page.tsx`, static — no charge was made) carries the
  same View My Bookings button. The booking details page still parses the
  legacy `?payment=success&session_id=…` / `?payment=cancelled` query
  (**from `window.location.search`**, not `useSearchParams` — avoids the
  Suspense boundary) for sessions opened before those pages existed. The
  dashboard layout already redirects signed-out visitors to
  `/login?next=…`.
- **Design PDFs**: the specs for the customer **and manager** dashboards
  (`Customer *.pdf` ×4, `Manager *.pdf` ×6) were **deleted in commit
  `61952a6`** ("setup admin dashboard" — the deletion is committed, so
  `git checkout -- …` will NOT restore them). Recover the originals with
  `git checkout 61952a6^ -- "apps/web/public/Customer*.pdf" "apps/web/public/Manager*.pdf"`.
  Still on disk in `apps/web/public/`: `Admin *.pdf` (7, incl. Dashboard),
  `Home.pdf`, `Booking Details.pdf`, `All Packages.pdf`, `Package Details.pdf`.
- Breaking changes vs. your training data — read
  `node_modules/next/dist/docs/` (resolved from `apps/web/`, not repo root)
  before writing Next code.
- `src/proxy.ts` is Next 16's replacement for `middleware.ts`. Its matcher is
  **only `/dashboard/:path*`** now: `/login` and `/register` deliberately do
  *not* redirect signed-in users away, so the navbar's Login/Register pills always
  land on those pages.
- Navbar `AuthActions`: loading → fixed-width placeholder, authenticated →
  **Dashboard** pill, guest → Login/Register.
- Google sign-in **and** sign-up are **wired** on `/login` and `/register`
  (`components/auth/google-sign-in-button.tsx` → `authClient.signIn.social({ provider:
  "google", callbackURL, errorCallbackURL })`; the client's built-in redirect
  plugin then navigates to Google). The API's `/api/auth/callback/google`
  creates the account on first use (`role: "customer"` from the field default)
  or, for an email that already has a password account, **links it and signs
  in** — `account.accountLinking.requireLocalEmailVerified: false` in
  `lib/auth.ts` is deliberate, since the app never verifies emails locally and
  the default would reject every such sign-in with "account not linked".
  Server side, `socialProviders.google` is registered **only when both**
  `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` exist (backfilled from
  `apps/web/.env` by `config/env.ts`, skipped under test) — otherwise the
  endpoint answers `404 PROVIDER_NOT_FOUND` and the button toasts it.
  **Every URL sent is absolute, built from `window.location.origin`**: the auth
  server is on its own origin, so a relative `/dashboard` would resolve against
  the API after the round-trip. Errors go through `describeOAuthError`
  (`lib/oauth-errors.ts`) — for the button toast and for the `?error=` query
  the login/register pages seed their alert from. Google Cloud Console must
  list `BETTER_AUTH_URL + /api/auth/callback/google` as an authorized redirect
  URI (local: `http://localhost:4000/api/auth/callback/google`).
- `apps/web/AGENTS.md` is **auto-generated and re-added by `next dev`**. Keep its
  `BEGIN/END` blocks intact — deleting them just recreates an uncommitted change.
