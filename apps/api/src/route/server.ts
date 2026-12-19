import { Router } from "express";
import { Servicerouter } from "../modules/service/service.route.js";
import { userRouter } from "../modules/users/users.routes.js";

const router = Router()

router.use("/services", Servicerouter)
router.use("/users", userRouter)

export default router