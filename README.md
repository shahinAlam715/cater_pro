# CaterPro — Catering Service Management Platform

A production-oriented monorepo for a catering service platform with role-based
access control (Admin, Catering Manager, Customer), built with clean
architecture and security-first defaults.

**Current status — Milestone 1 code-complete + landing UI:** monorepo scaffold,
Express REST API, Better Auth authentication (MongoDB adapter), JWT access tokens,
RBAC middleware, seed script, and a Next.js web app. The landing page is rebuilt
component-by-component under `apps/web/src/components/` to replicate the design in
`apps/web/public/Home.pdf` (Outfit font, measured spacing/colors — verified against
the PDF with automated ink-bbox comparison, all elements within ±3 px). Type-check,
lint, unit tests (14), production build, and web runtime smoke tests all pass. The
13 DB-dependent integration tests, the seed script, and the full end-to-end auth
flow remain **pending a local MongoDB** — run `npm test` and `npm run seed` once
MongoDB is listening on `mongodb://127.0.0.1:27017` to complete verification (see
[Testing & verification](#testing--verification)).

Packages, bookings, payments, and AI features arrive in later milestones
(see [Roadmap](#roadmap)).

## Tech stack

| Layer      | Technology                                                          |
| ---------- | ------------------------------------------------------------------- |
| Frontend   | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, Motion |
| Backend    | Node.js, Express 5, TypeScript, MongoDB (native driver)             |
| Auth       | Better Auth (MongoDB adapter), JWT (jose, HS256), RBAC middleware    |
| Validation | Zod — shared schemas used by both frontend and backend              |
| Tooling    | npm workspaces, tsc, ESLint 9/10 (flat config), Vitest, tsx         |

## Repository structure

```
cater_pro/
├── apps/
│   ├── api/                  # Express REST API
│   │   ├── src/
│   │   │   ├── config/       # Zod-validated environment
│   │   │   ├── lib/          # db, auth (Better Auth), jwt, users repo, http helpers
│   │   │   ├── middleware/   # authenticate, requireRole, protectedHandler, errors
│   │   │   ├── modules/      # health, auth/token, users, rbac route modules
│   │   │   ├── seed/         # idempotent development seed
│   │   │   ├── app.ts        # express app factory (testable)
│   │   │   └── index.ts      # bootstrap + graceful shutdown
│   │   └── tests/            # unit + Mongo-gated integration tests
│   └── web/                  # Next.js app
│       └── src/
│           ├── proxy.ts      # optimistic route guard (Next 16 "middleware")
│           ├── lib/          # typed API client, Better Auth client, validation
│           ├── components/   # landing UI (anim/, brand/, layout/, home/),
│           │                 # auth provider, form field, ui (shadcn)
│           └── app/          # landing, (auth)/login, (auth)/register, dashboard
├── packages/
│   └── shared/               # roles, Zod schemas, API types (single source of truth)
├── package.json              # workspace root scripts
├── tsconfig.base.json
└── eslint.config.mjs         # flat config for api + shared (web has its own)
```

## Prerequisites

- **Node.js ≥ 20** (developed on 22)
- **MongoDB** running on `mongodb://127.0.0.1:27017` (Community edition, or any
  Atlas connection string — put it in `apps/api/.env`)

## Getting started

```bash
# 1. Install workspace dependencies
npm install

# 2. Configure the API (fill in real values — never commit this file)
cp apps/api/.env.example apps/api/.env
#    Generate secrets:
#    node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Configure the web app (optional — defaults to http://localhost:4000)
cp apps/web/.env.example apps/web/.env.local

# 4. Build the shared package (required before typecheck/dev/build)
npm run build:shared

# 5. Seed the development accounts
npm run seed

# 6. Run everything (shared watch + api + web)
npm run dev
```

- Web: <http://localhost:3000>
- API health: <http://localhost:4000/api/health>

Seeded accounts (development passwords, see `apps/api/.env`):

| Email                  | Role     |
| ---------------------- | -------- |
| `admin@caterpro.dev`   | admin    |
| `manager1@caterpro.dev`| manager  |
| `manager2@caterpro.dev`| manager  |
| `customer@caterpro.dev`| customer |

## Scripts

| Command             | What it does                                              |
| ------------------- | --------------------------------------------------------- |
| `npm run dev`       | Shared watch + API (tsx watch) + web (next dev)           |
| `npm run dev:api`   | Build shared, run only the API                            |
| `npm run dev:web`   | Run only the web app                                      |
| `npm run build`     | Build shared → API (tsc) → web (next build)               |
| `npm run typecheck` | Build shared, typecheck API and web                       |
| `npm run lint`      | ESLint over api + shared, then web                        |
| `npm test`          | Vitest (integration suite skips cleanly without MongoDB)  |
| `npm run seed`      | Idempotently create/repair the four baseline accounts     |

## Architecture

### Authentication flow

```
Browser ── signIn/signUp ──▶ POST /api/auth/*   (Better Auth, session cookie)
   │
   ├── POST /api/token  ──▶ exchanges cookie (or existing JWT) for a 15-min JWT
   │
   └── GET/PATCH …      ──▶ Authorization: Bearer <JWT>
                                │
                                ▼
                     authenticate middleware
                       1. verify JWT signature/expiry (jose)
                       2. load user from DB → role always from database
                       3. fall back to session cookie when no/invalid JWT
                                │
                                ▼
                     requireRole(...allowed)  → 403 with meaningful message
```

- The session cookie authenticates the browser; the JWT is the bearer credential
  for REST calls and is refreshed silently by the web client on 401.
- Roles are **never** read from the token: every request re-loads the user, so a
  demoted admin loses access immediately.

### RBAC matrix

| Endpoint                      | admin | manager | customer |
| ----------------------------- | :---: | :-----: | :------: |
| `GET /api/users/me`           |  ✔    |   ✔     |    ✔     |
| `POST /api/token`             |  ✔    |   ✔     |    ✔     |
| `GET /api/rbac/admin`         |  ✔    |   ✖     |    ✖     |
| `GET /api/rbac/manager`       |  ✔    |   ✔     |    ✖     |
| `GET /api/rbac/customer`      |  ✔    |   ✖     |    ✔     |
| `PATCH /api/admin/users/:id/role` | ✔ |   ✖     |    ✖     |

`admin` is allowed on staff routes by explicit declaration at each route — there
is no implicit hierarchy. Managers may only act on resources **they own** (that
ownership filter lands with the packages/bookings modules in milestone 2).

### Error envelope

Every failed request returns:

```json
{ "error": { "code": "FORBIDDEN", "message": "…human-readable…", "details": [] } }
```

Codes: `UNAUTHENTICATED`, `TOKEN_EXPIRED`, `FORBIDDEN`, `NOT_FOUND`,
`VALIDATION_ERROR`, `CONFLICT`, `INTERNAL_ERROR`, `SERVICE_UNAVAILABLE`.
Internal error details are never leaked in production.

### Validation

`packages/shared/src/schemas.ts` holds the Zod schemas. The web forms validate
with the exact same rules the API enforces (`registerSchema`, `loginSchema`,
`updateRoleSchema`), so client and server can never drift apart.

## Business rules → enforcement

| #  | Rule                                              | Where enforced                                                                 |
| -- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| 1  | New users get Customer role                        | `lib/auth.ts` — `additionalFields.role.defaultValue: "customer"`               |
| 2  | Users cannot self-assign Admin/Manager             | `lib/auth.ts` — `role.input: false`; admin-only `PATCH …/role` + self-change guard |
| 3  | Managers manage only their own packages/bookings   | milestone 2 (ownership filters)                                                |
| 4  | Customers see only their own bookings/payments     | milestone 2 (ownership filters)                                                |
| 5  | Managers accept/reject booking requests            | milestone 2                                                                    |
| 6  | Managers cannot modify booking prices              | milestone 2 (amounts computed server-side)                                     |
| 7  | Payment only after event Completed                 | milestone 3                                                                    |
| 8  | Backend calculates all amounts                     | milestone 3                                                                    |
| 9  | Payment status only after backend verification     | milestone 3                                                                    |
| 10 | Prevent duplicate payments                         | milestone 3                                                                    |
| 11 | AI recommendations use real package data           | milestone 4                                                                    |
| 12 | All protected APIs verify authn/authz/ownership    | `middleware/authenticate.ts`, `middleware/require-role.ts`, `protectedHandler` |

## Testing & verification

```bash
npm run typecheck   # strict TS across all workspaces
npm run lint        # ESLint (flat config)
npm test            # 14 unit tests always; 13 integration tests need MongoDB
```

Integration tests (`apps/api/tests/integration/api.test.ts`) cover: role forcing
on sign-up, token issuance, tampered JWT rejection, 401/403/200 RBAC paths,
admin role management, self-role-change guard, and validation errors. They
**skip with a visible warning** when MongoDB is unreachable.

### Manual verification checklist

1. `npm run dev` → open <http://localhost:3000>; the landing page renders.
2. Register a new account → you land on `/dashboard` with a **Customer** badge.
3. In the API logs or with curl, try to register with `"role": "admin"` in the
   body — the created user is still `customer` (rules 1 & 2):

   ```bash
   curl -s -X POST http://localhost:4000/api/auth/sign-up/email \
     -H "Content-Type: application/json" \
     -d '{"name":"Hacker","email":"hacker@example.com","password":"Password123","role":"admin"}'
   ```

4. Sign out → visiting `/dashboard` redirects to `/login` (proxy guard).
5. `npm run seed`, sign in as `admin@caterpro.dev` → dashboard shows **Admin**.
6. Promote a user (admin session required):

   ```bash
   # sign in, then:
   curl -s -X PATCH http://localhost:4000/api/admin/users/<USER_ID>/role \
     -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN>" \
     -d '{"role":"manager"}'
   ```

   A customer calling this endpoint gets `403 FORBIDDEN`; an admin changing
   their own role gets `403` with “You cannot change your own role.”

7. `GET /api/rbac/manager` as a customer → `403`; as a manager/admin → `200`
   with the capability list (the dashboard renders this list live).

## Security notes

- No secret is hardcoded; `apps/api/.env` is gitignored, `.env.example` carries
  placeholders only, and Mongo URIs are masked in error messages.
- Passwords are hashed by Better Auth (scrypt); the API never stores or logs them.
- JWTs are short-lived (15 min), HS256, issuer/audience-checked; `sub` + `role`
  only — no PII in tokens.
- CORS allows exactly one origin with credentials; Better Auth `trustedOrigins`
  mirrors it (CSRF protection).
- Rate limiting: Better Auth's built-in limiter is active in production.
- `x-powered-by` disabled; body size limited to 1 MB; structured error responses
  with no stack traces in production.

## Roadmap

- **Milestone 1 (done)** — scaffold, auth, JWT, RBAC, seed, web shell, and the
  design-replicated landing page (hero, featured packages, how it works,
  categories, why-choose, footer) built from `Home.pdf`.
- **Milestone 2** — catering packages CRUD (manager-owned), booking requests,
  accept/reject workflow, event status lifecycle.
- **Milestone 3** — SSLcommerz payments: server-side amount calculation, pay only
  after Completed, verification webhook, duplicate-payment protection, receipts.
- **Milestone 4** — Gemini AI package recommendations from live catalog data,
  Cloudinary image uploads, admin analytics.

## Known limitations (milestone 1)

- **Landing page font:** the design PDF embeds a commercial geometric sans; it was
  identified as metrically closest to **Outfit** (0.8 % height match) and is loaded
  via `next/font/google`. Glyph widths differ by ~1–1.5 % on some headings (e.g.
  the 52 px H1 line is ~6 px wider than the design), so the replication is
  near-exact, not pixel-identical.
- **Landing images** are relevant Unsplash photos (hero, packages, why-choose)
  served through `next/image`; the original design's photography is not included
  in the PDF assets.
- **Newsletter "Subscribe"** shows an honest “coming soon” toast — no backend
  endpoint exists yet. Landing nav links are in-page anchors (`/#packages`,
  `/#why-choose`, `/#contact`); “View Details” / “Become a Partner” lead to
  `/register`.
- Dashboard panels are intentional placeholders (“Coming soon”) until their
  modules ship — no mock data is presented as real functionality.
- No password reset / email verification flow yet (emails are marked verified by
  the seed for convenience).
- Admin cannot demote themselves (safety guard), but there is no “last admin”
  protection yet.
- The proxy route guard is cookie-presence only (by design); the API remains the
  authority for every protected request.
