import { Router } from "express";
import { Servicerouter } from "../modules/service/service.route.js";
import { userRouter } from "../modules/users/users.routes.js";
import { bookingRouter } from "../modules/bookings/bookings.route.js";

const router = Router()

router.use("/services", Servicerouter)
router.use("/users", userRouter)
router.use("/bookings", bookingRouter)


export default router