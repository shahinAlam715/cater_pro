# AGENTS.md

CaterPro monorepo (npm workspaces): `apps/api` (Express), `apps/web` (Next.js 16
App Router), `packages/shared` (Zod schemas, roles, API types — single source of
truth). `README.md` documents the milestone-1 design (auth flow, RBAC matrix,
error envelope) but **parts of it are now stale** — trust the code.

## ⚠ API is mid-refactor — several commands fail, and it is not your fault

Verified 2026-12-19. `apps/api/src/lib/*` (auth, db, http, jwt, logger, users) was
**deleted**, and `src/config/env.ts` is **fully commented out**, but 10 files still
import them (all of `src/middleware/*`, `modules/{auth,health,users}`, `seed/`,
and 2 test files).

| Command | State |
| --- | --- |
| `npm run lint` | ✅ passes |
| `npm run typecheck --workspace @caterpro/web` | ✅ passes |
| `npm run typecheck` / `npm run build` | ❌ 34 errors in `apps/api` |
| `npm test` | ❌ 2 of 4 files fail at import (9 tests pass) |
| `npm run seed` | ❌ fails |
| API runtime (`npx tsx src/index.ts`) | ✅ boots + connects to Atlas |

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
- **Port mismatch:** `index.ts` hardcodes `app.listen(5000)`, but the web client
  defaults to `http://localhost:4000` (`apps/web/src/lib/api.ts`, override with
  `NEXT_PUBLIC_API_URL`). README also says 4000. Web→API calls fail until aligned.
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
- New feature modules follow `src/modules/<name>/`:
  `service.route.ts` → `services.controler.ts` → `services.service.ts` →
  `services.model.ts`. **`controler` is misspelled in the real filename** — match
  it (or rename all four together, don't half-fix it).
- `services.service.ts` returns **hardcoded fake data**; no DB access yet.
  The only live endpoint is `GET /api/v1/services`.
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
