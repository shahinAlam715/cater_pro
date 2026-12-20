import type { ApiErrorCode } from "@caterpro/shared";
import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Application error with a stable machine-readable code and HTTP status. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type AsyncRoute = (req: Request, res: Response, next: NextFunction) => unknown;

/** Wraps an async route so rejections reach the Express error handler. */
export function asyncHandler(fn: AsyncRoute): RequestHandler {
  return (req, res, next) => {
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}
