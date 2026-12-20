import { Router } from "express";

import { protectedHandler } from "../../middleware/protected-handler.js";
import allcontroledata from "./payments.controler.js"

export const paymentRouter = Router()

// Authenticated — payments carry amounts and PII, so the list is scoped
// per role (customer → own, manager → own, admin → all).
paymentRouter.get("/", ...protectedHandler(allcontroledata.controlallPayments));
