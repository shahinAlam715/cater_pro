import type { Request, Response } from "express";

import {
  categoryIdParamSchema,
  categorySchema,
  updateCategorySchema,
} from "@caterpro/shared";

import type { AuthedRequest } from "../../middleware/authenticate.js";
import categoryService from "./categories.service.js";

/**
 * Category HTTP handlers.
 *
 * `GET /` is public (the signed-out package browser filter needs it); every
 * write runs behind `protectedHandler(…, "admin")`.
 */

/** GET /api/v1/categories — built-ins + admin-added, name-ordered. */
const listCategories = async (_req: Request, res: Response): Promise<void> => {
  const data = await categoryService.listCategories();
  res.json({ data });
};

/** POST /api/v1/categories — admin creates a category. */
const createCategory = async (req: AuthedRequest, res: Response): Promise<void> => {
  const input = categorySchema.parse(req.body ?? {});
  const category = await categoryService.createCategory(input);
  res.status(201).json({ data: category });
};

/** PATCH /api/v1/categories/:id — admin updates a category. */
const updateCategory = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = categoryIdParamSchema.parse(req.params);
  const input = updateCategorySchema.parse(req.body ?? {});
  const category = await categoryService.updateCategory(id, input);
  res.json({ data: category });
};

/** DELETE /api/v1/categories/:id — admin removes an unused category. */
const removeCategory = async (req: AuthedRequest, res: Response): Promise<void> => {
  const { id } = categoryIdParamSchema.parse(req.params);
  const deletedId = await categoryService.deleteCategory(id);
  res.json({ data: { id: deletedId } });
};

export default {
  listCategories,
  createCategory,
  updateCategory,
  removeCategory,
};
