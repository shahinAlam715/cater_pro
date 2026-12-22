import { Router } from "express";

import { protectedHandler } from "../../middleware/protected-handler.js";
import Allusers from "./users.controler.js"

export const userRouter = Router()

// Admin only — this returns the full account list (name, email, role,
// status) behind the admin dashboard's Managers/Customers tables. Managers
// and customers get their own data through `/api/users/me` and the booking
// joins (`customerName` / `packageName`), never through this endpoint.
userRouter.get("/", ...protectedHandler(Allusers.getAllusers, "admin"))
