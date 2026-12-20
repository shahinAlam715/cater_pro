import type { Request, Response } from "express";

import {
  createPackageSchema,
  packageIdParamSchema,
  packageListQuerySchema,
  updatePackageSchema,
  type PaginatedResponse,
} from "@caterpro/shared";

import type { AuthedRequest } from "../../middleware/authenticate.js";
import type { CateringPackage } from "./services.model.js";
import getservice from "./services.service.js";

const viewerOf = (req: AuthedRequest) => ({ userId: req.auth.userId, role: req.auth.role });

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

/** POST /api/v1/services — manager creates a package (server-owned fields). */
const createPackage = async (req: AuthedRequest, res: Response): Promise<void> => {
  const input = createPackageSchema.parse(req.body ?? {});
  const pkg = await getservice.createPackage(input, viewerOf(req));
  res.status(201).json({ data: pkg });
};

/** PATCH /api/v1/services/:id — owning manager updates their package. */
const updatePackage = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = packageIdParamSchema.parse(req.params);
  const input = updatePackageSchema.parse(req.body ?? {});
  const pkg = await getservice.updatePackage(id, input, viewerOf(req));
  res.json({ data: pkg });
};

/** DELETE /api/v1/services/:id — owning manager removes their package. */
const removePackage = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = packageIdParamSchema.parse(req.params);
  const deletedId = await getservice.deletePackage(id, viewerOf(req));
  res.json({ data: { id: deletedId } });
};

export default {
  getAllservices,
  getServiceById,
  createPackage,
  updatePackage,
  removePackage,
};
