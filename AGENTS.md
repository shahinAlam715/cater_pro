# AGENTS.md

CaterPro monorepo (npm workspaces): `apps/api` (Express), `apps/web` (Next.js 16
App Router), `packages/shared` (Zod schemas, roles, API types — single source of
truth). `README.md` documents the milestone-1 design (auth flow, RBAC matrix,
error envelope) but **parts of it are now stale** — trust the code.

## ⚠ API is mid-refactor — several commands fail, and it is not your fault

Verified 2026-12-20. `apps/api/src/lib/*` (auth, db, http, jwt, logger, users) was
**deleted**, and `src/config/env.ts` is **fully commented out**, but 10 files still
import them (all of `src/middleware/*`, `modules/{auth,health,users}`, `seed/`,
and 2 test files).

| Command | State |
| --- | --- |
| `npm run lint` | ✅ passes |
| `npm run typecheck --workspace @caterpro/web` | ✅ passes |
| `npm run typecheck` / `npm run build` | ❌ ~21 errors in `apps/api` (all missing-module from the deleted `lib/`; count shrinks as the refactor progresses) |
| `npm test` | ❌ 2 of 4 files fail at import: `tests/jwt.test.ts` (`src/lib/jwt.js`), `tests/integration/api.test.ts` (`src/lib/db.js`). 9 tests pass. |
| `npm run seed` | ❌ fails (imports `lib/`) |
| API runtime (`npx tsx src/index.ts`) | ✅ boots + connects to Atlas (verified) |

The old implementations are preserved as **commented-out blocks** in `app.ts`,
`index.ts`, and `env.ts` — the live code is the un-commented block at the *bottom*
of each file. Ask before restoring `lib/` or re-wiring `env.ts`; this is the
user's in-progress refactor, not a bug to sweep up unasked.

## Commands (from repo root)

```bash
npm run build:shared   # build packages/shared → dist (REQUIRED first, see below)
npm run dev            # shared watch + api (tsx watch) + web (:3000)
npm run lint           # eslint: root config for api+shared, then web's own
npm test               # vitest, api workspace only
npm run build          # shared → api → web
```

Single test (from `apps/api`): `npx vitest run tests/roles.test.ts`, or
`npx vitest run -t "RBAC"`.

## Gotchas

- **`@caterpro/shared` resolves to `dist`, not `src`** (its `exports` point at
  `dist/`; no tsconfig path mapping). Editing `packages/shared` without
  `npm run build:shared` makes typecheck/tests/web silently use a stale build.
  `typecheck` and `dev` build it for you; **`npm test` and `dev:web` do not**.
- **`apps/api/src/config/db.ts` loads `.env` itself** (dotenv, resolved relative
  to that file) — nothing else does, since `env.ts`'s loader is commented out.
  It reads **`MONGODB_USER` / `MONGODB_PASS`** (Atlas, `authSource=admin`),
  **not** `MONGODB_URI` — even though `.env.example` and the README still
  document `MONGODB_URI`. Missing creds throw at import; creds are
  `encodeURIComponent`-ed on purpose (special chars in the password).
- **Ports + CORS are now aligned:** `index.ts` listens on `PORT ?? 4000`
  (matches the web client's `NEXT_PUBLIC_API_URL` default and the README), and
  the live `app.ts` mounts `cors()` allowing `WEB_ORIGIN` (default
  `http://localhost:3000`) with credentials — without that, browser fetches
  from the Next dev server fail. The old `env.WEB_ORIGIN` config is still in the
  commented block; don't re-wire `env.ts` to get it.
- **API is ESM with `moduleResolution: "NodeNext"`** — relative imports need
  explicit `.js` extensions (`import { getDb } from "./db.js"`) even in `.ts`
  files. Match the existing style.
- **Tests need local MongoDB** at `mongodb://127.0.0.1:27017`. The integration
  suite is written to skip without it (`describe.skipIf` in
  `tests/integration/api.test.ts`), but it currently fails at import before
  reaching that logic. Vitest injects all env itself (`vitest.config.ts`), so
  unit tests need no `.env`.
- **No CI** — lint/typecheck/test are local-only; run them yourself before
  claiming work is verified.

## API structure (current)

- `app.ts` mounts **only** `GET /` (`Hello World!`) and `/api/v1` from
  `src/route/server.ts`. The auth/rbac/users/health routers exist but are
  **not mounted** — those endpoints are currently unreachable.
- Live endpoints: `GET /api/v1/{services,users,bookings,payments}` — all four
  do real Mongo reads (`dataBase.collection(...)` in the `*.model.ts` files);
  nothing writes yet. (`services.service.ts`'s old hardcoded fake data is gone.)
- Response shapes currently **differ per module**: `services` returns the
  paginated envelope `{ data, total, page, limit, totalPages }` (validated query:
  `search`, `category`, `featured=true|false`, `minPrice`, `maxPrice`,
  `sort=price_asc|price_desc`, `page`, `limit` — schema in `packages/shared`,
  errors as `VALIDATION_ERROR`); `users`/`bookings`/`payments` still return bare
  `{ data }`. The `CateringPackage` type is in `packages/shared` (model
  re-exports it) — the web pages consume it directly.
- `GET /api/v1/services/:id` returns
  `{ data: { package, manager } }` — the service joins `managerId` → `users`
  for the public business profile (`manager: null` if the account is gone).
  Unknown id →404 `NOT_FOUND`, id >64 chars →400.
- **`services._id` / `users._id` / `managerId` are MIXED types** — legacy docs
  store plain strings, batch-inserted newer docs store ObjectIds. Lookups must
  try the string first, then `new ObjectId(id)` (see `findPackageById` /
  `findManager` in `services.service.ts`); a string-only lookup makes new
  packages404 "Package not found". All15 demo packages' `managerId`s point at
  the2 real manager users (`676b...0002` Rahim / `676b...0003` Karim).
- Menu items mostly ship **without `image`** — the detail page falls back to
  per-category Unsplash photos (`CATEGORY_IMAGES` in
  `apps/web/src/components/packages/package-detail.tsx`, URLs verified live).
  If you add menu images, keep them on `images.unsplash.com` (the only allowed
  host in `next.config.ts`).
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
- ESLint is split: root `eslint.config.mjs` covers api+shared and explicitly
  ignores `apps/web/**`; web has its own `apps/web/eslint.config.mjs`. Root
  `npm run lint` runs both. Unused vars must be prefixed `_`; `import type`
  (inline type imports) is enforced.

## Web (Next.js 16)

- Public pages: `/` (landing), `/packages` (grid + search/category/price/sort/
  pagination, `limit=8`), `/packages/[id]` (detail + menu + manager card). All
  data is fetched **client-side** via `api.get()` from `lib/api.ts` — there are
  no server-side data fetches yet, so page titles for `/packages/[id]` fall back
  to the root metadata. Cards are shared:
  `components/packages/package-card.tsx` (`PackageCard` + `PackageCardSkeleton`).
- Breaking changes vs. your training data — read
  `node_modules/next/dist/docs/` (resolved from `apps/web/`, not repo root)
  before writing Next code.
- `src/proxy.ts` is Next 16's replacement for `middleware.ts`. Its matcher is
  **only `/dashboard/:path*`** now: `/login` and `/register` deliberately do
  *not* redirect signed-in users away, so the navbar's Login/Register pills always
  land on those pages.
- Navbar `AuthActions`: loading → fixed-width placeholder, authenticated →
  **Dashboard** pill, guest → Login/Register.
- Google sign-in is **UI-only**: `src/components/auth/google-sign-in-button.tsx`
  shows a "coming soon" toast. The real call
  (`authClient.signIn.social({ provider: "google" })`) and the server-side
  prerequisites are documented in that file's comment — wire it only when asked.
- `apps/web/AGENTS.md` is **auto-generated and re-added by `next dev`**. Keep its
  `BEGIN/END` blocks intact — deleting them just recreates an uncommitted change.
