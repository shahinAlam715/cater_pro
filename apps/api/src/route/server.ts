import { Router } from "express";
import { Servicerouter } from "../modules/service/service.route.js";

const router = Router()

router.use("/services", Servicerouter)

export default router