/**
 * Vercel function entry — used when the project's Root Directory is
 * `apps/api`. The catch-all maps every `/api/*` request onto the Express
 * app; Vercel calls the default export with a raw Node `(req, res)` pair.
 */
export { default } from "../src/vercel.js";
