import type { IncomingMessage, ServerResponse } from "node:http";

import { createApp } from "./app.js";
import { getEnv } from "./config/env.js";
import { connectDb } from "./lib/db.js";
import { logger } from "./lib/logger.js";

/**
 * Vercel serverless entry point — the function's default export.
 *
 * Vercel invokes a function with a raw Node `(req, res)` pair: there is no
 * `listen()`, no process-level startup, and one lambda instance serves many
 * requests. This mirrors what `src/index.ts` does for the long-running
 * server, but memoized at module scope so a warm instance reuses the DB
 * connection and the Express app (Better Auth, routers) exactly once:
 *
 *   1. validate the environment (fails fast with a readable message),
 *   2. connect MongoDB,
 *   3. build the Express app,
 *   4. hand every request to it.
 *
 * The stream Vercel gives us is still unread, so `express.json()`, Better
 * Auth's `toNodeHandler` and the raw-body Stripe webhook all behave exactly
 * as they do locally.
 *
 * A failure *before* the app is ready answers with the real reason in the
 * response body instead of letting the function die — an unhandled crash is
 * what Vercel reports as the opaque `500 FUNCTION_INVOCATION_FAILED`.
 *
 * Both function entries (`api/[...path].ts` in this package and at the repo
 * root) just re-export `default` from here, so the handler exists once.
 */

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

let ready: Promise<Handler> | null = null;

function prepare(): Promise<Handler> {
  if (!ready) {
    ready = (async () => {
      getEnv(); // throws with a human-readable list of missing/invalid vars
      await connectDb();
      return createApp();
    })();

    // Drop a failed attempt so the next invocation retries (e.g. after a
    // transient Atlas hiccup) instead of caching the rejection forever.
    void ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}

export default async function handleVercelRequest(
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  try {
    const handler = await prepare();
    handler(request, response);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error("API could not start for this request.", error);

    if (!response.headersSent) {
      response.statusCode = 500;
      response.setHeader("content-type", "application/json; charset=utf-8");
    }
    response.end(
      JSON.stringify({
        error: { code: "INTERNAL_ERROR", message: `API startup failed: ${message}` },
      }),
    );
  }
}
