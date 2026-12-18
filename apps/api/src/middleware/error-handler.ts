import type { ApiErrorBody, ApiErrorCode } from "@caterpro/shared";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

import { getEnv } from "../config/env.js";
import { ApiError } from "../lib/http.js";
import { logger } from "../lib/logger.js";

/** JSON 404 for unmatched API routes. */
export const notFoundHandler: RequestHandler = (req, res) => {
  const body: ApiErrorBody = {
    error: {
      code: "NOT_FOUND",
      message: `No API route matches ${req.method} ${req.path}.`,
    },
  };
  res.status(404).json(body);
};

function codeForStatus(status: number): ApiErrorCode {
  switch (status) {
    case 400:
      return "VALIDATION_ERROR";
    case 401:
      return "UNAUTHENTICATED";
    case 403:
      return "FORBIDDEN";
    case 404:
      return "NOT_FOUND";
    case 409:
      return "CONFLICT";
    default:
      return "SERVICE_UNAVAILABLE";
  }
}

/**
 * Central error handler — every failure leaves the API as
 * `{ error: { code, message, details? } }` with a meaningful message.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) return;

  if (err instanceof ApiError) {
    const body: ApiErrorBody = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    };
    res.status(err.status).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const body: ApiErrorBody = {
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed. Please check the highlighted fields.",
        details: err.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    };
    res.status(400).json(body);
    return;
  }

  // express.json() parse failure
  if (err instanceof SyntaxError && "type" in err && err.type === "entity.parse.failed") {
    const body: ApiErrorBody = {
      error: { code: "VALIDATION_ERROR", message: "Request body contains invalid JSON." },
    };
    res.status(400).json(body);
    return;
  }

  // Errors forwarded from Better Auth / body parsers that carry a status.
  const status =
    typeof (err as { status?: unknown }).status === "number"
      ? (err as { status: number }).status
      : typeof (err as { statusCode?: unknown }).statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : 500;

  if (status < 500) {
    const body: ApiErrorBody = {
      error: {
        code: codeForStatus(status),
        message: err instanceof Error ? err.message : "Request failed.",
      },
    };
    res.status(status).json(body);
    return;
  }

  logger.error(`Unhandled error on ${req.method} ${req.path}`, err);
  const isProd = getEnv().NODE_ENV === "production";
  const body: ApiErrorBody = {
    error: {
      code: "INTERNAL_ERROR",
      message: isProd
        ? "Something went wrong on our end. Please try again."
        : err instanceof Error
          ? err.message
          : "Unexpected error.",
    },
  };
  res.status(500).json(body);
};
