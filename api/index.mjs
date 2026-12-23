/**
 * Vercel function entry — the single handler for every `/api/*` request.
 *
 * MUST be `.mjs` (and must re-export the BUILT `dist/vercel.js`, not
 * `src/vercel.ts`): the root package.json has no `"type": "module"`, so a
 * `.ts`/`.js` entry here is compiled to CommonJS and `require()`-ing the ESM
 * `apps/api` output crashes every invocation with ERR_REQUIRE_ESM.
 *
 * MUST be `index.mjs` + a vercel.json rewrite (not `[...path].mjs`): in a
 * non-Next.js project Vercel's `api/` catch-all only matches SINGLE-level
 * paths — `/api/health` works but `/api/v1/services` gets a Vercel-edge 404.
 * `apps/api/dist/vercel.js` is produced by vercel.json's buildCommand
 * (`npm run build --workspace @caterpro/api`).
 */
export { default } from "../apps/api/dist/vercel.js";
