/**
 * Vercel function entry — used when the project's Root Directory is the
 * repository root (GitHub import with no Root Directory set). The catch-all
 * maps every `/api/*` request onto the Express app; Vercel calls the default
 * export with a raw Node `(req, res)` pair.
 */
export { default } from "../apps/api/src/vercel.js";
