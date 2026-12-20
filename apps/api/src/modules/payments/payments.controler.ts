import type { Response } from "express";

import type { AuthedRequest } from "../../middleware/authenticate.js";
import paymentService from "./payments.service.js";

/**
 * `GET /api/v1/payments` — runs behind `protectedHandler`, so `req.auth`
 * is always set; the list is scoped to what the caller may see.
 */
const controlallPayments = async (req: AuthedRequest, res: Response): Promise<void> => {
  const data = await paymentService.listFor(req.auth);
  res.json({ data });
};

export default {
  controlallPayments,
};
