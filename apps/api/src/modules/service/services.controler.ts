import type { Request, Response } from "express";

import { packageIdParamSchema, packageListQuerySchema, type PaginatedResponse } from "@caterpro/shared";

import type { CateringPackage } from "./services.model.js";
import getservice from "./services.service.js";

const getAllservices = async (req: Request, res: Response): Promise<void> => {
  const parsed = packageListQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid query parameters.",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  const { page, limit } = parsed.data;

  try {
    const { data, total } = await getservice.loadService(parsed.data);

    const body: PaginatedResponse<CateringPackage> = {
      data,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };

    res.json(body);
  } catch {
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed to load packages." },
    });
  }
};

/** `GET /api/v1/services/:id` — one package plus its public manager profile. */
const getServiceById = async (req: Request, res: Response): Promise<void> => {
  const parsed = packageIdParamSchema.safeParse(req.params);

  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid package id.",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }

  try {
    const detail = await getservice.loadServiceById(parsed.data.id);

    if (!detail) {
      res.status(404).json({
        error: { code: "NOT_FOUND", message: "Package not found." },
      });
      return;
    }

    res.json({ data: detail });
  } catch {
    res.status(500).json({
      error: { code: "INTERNAL_ERROR", message: "Failed to load the package." },
    });
  }
};

export default {
  getAllservices,
  getServiceById,
};
