# AGENTS.md

CaterPro monorepo (npm workspaces): `apps/api` (Express 5 REST API), `apps/web`
(Next.js 16 App Router), `packages/shared` (Zod schemas, roles, API types — single
source of truth). Milestone 1 (auth/RBAC/landing) is done; packages, bookings,
payments, AI are future milestones. See `README.md` for full docs, RBAC matrix,
and auth flow.

## Commands (run from repo root)

```bash
npm run build:shared   # build packages/shared → dist (REQUIRED first, see below)
npm run dev            # shared watch + api (tsx watch, :4000) + web (:3000)
npm run typecheck      # builds shared, then tsc for api and web
npm run lint           # eslint (root config) for api+shared, then web's own config
npm test               # vitest, api workspace only
npm run seed           # idempotent dev accounts (needs MongoDB + apps/api/.env)
npm run build          # shared → api → web
```

Verification order: `npm run typecheck` → `npm run lint` → `npm test`.

Single test (from `apps/api`): `npx vitest run tests/roles.test.ts` or a name
filter, e.g. `npx vitest run -t "RBAC"`.

## Gotchas

- **`@caterpro/shared` resolves to `dist`, not `src`** (its `exports` point at
  `dist/`; no tsconfig path mapping exists). Editing `packages/shared` without
  `npm run build:shared` makes typecheck/tests/web silently use the stale build.
  `typecheck` and `dev` build it for you; **`npm test` and `dev:web` do not**.
- **Integration tests need MongoDB** at `mongodb://127.0.0.1:27017`
  (`apps/api/tests/integration/api.test.ts`). They **skip with a warning** when
  it's unreachable — a green `npm test` without MongoDB proves only the 14 unit
  tests. Vitest injects all required env itself (`apps/api/vitest.config.ts`);
  unit tests don't need `apps/api/.env`. Real runs do: copy
  `apps/api/.env.example` → `apps/api/.env` and generate secrets.
- **API is ESM with `moduleResolution: "NodeNext"`** — relative imports must use
  explicit `.js` extensions (`import { getDb } from "./db.js"`), even in `.ts`
  files. Match the existing style.
- **No CI** — typecheck/lint/test are local-only; run them yourself before
  claiming work is verified.

## Conventions that differ from defaults

- **Roles are always re-loaded from the DB per request** (`authenticate`
  middleware); never trust a role claim inside a JWT. `admin` is allowed on staff
  routes only by explicit declaration at each route — there is **no implicit
  role hierarchy**. Managers act only on resources they own (milestone 2+).
- **Add validation schemas to `packages/shared/src/schemas.ts`** — web forms and
  the API import the same Zod schema; don't duplicate rules on either side.
- API errors always use the envelope
  `{ "error": { "code", "message", "details" } }` with codes from
  `packages/shared` (see README "Error envelope").
- ESLint is split: the root `eslint.config.mjs` covers api+shared and explicitly
  ignores `apps/web/**`; web has its own `apps/web/eslint.config.mjs`. Root
  `npm run lint` runs both.
- Unused vars must be prefixed `_`; use `import type` (inline type imports are
  enforced by lint).

## Next.js 16 (apps/web)

- This Next.js version has breaking changes vs. your training data. Read
  `node_modules/next/dist/docs/` (from `apps/web/`, not repo root) before
  writing Next code.
- `apps/web/src/proxy.ts` is Next 16's replacement for `middleware.ts`
  (optimistic route guard only; the API is the authority).
- `apps/web/AGENTS.md` is **auto-generated and re-added by `next dev`**. Keep its
  `BEGIN/END` blocks intact — deleting them just recreates an uncommitted change.
