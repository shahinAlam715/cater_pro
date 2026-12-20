import { Router } from "express";

import { protectedHandler } from "../../middleware/protected-handler.js";
import categoriesControler from "./categories.controler.js";

export const categoryRouter = Router();

// Public read — the signed-out package browser filter and the manager
// package form both need the category list (built-ins seed on first read).
categoryRouter.get("/", categoriesControler.listCategories);

// Admin CRUD — ownership/usage rules live in the service layer.
categoryRouter.post("/", ...protectedHandler(categoriesControler.createCategory, "admin"));
categoryRouter.patch("/:id", ...protectedHandler(categoriesControler.updateCategory, "admin"));
categoryRouter.delete("/:id", ...protectedHandler(categoriesControler.removeCategory, "admin"));
