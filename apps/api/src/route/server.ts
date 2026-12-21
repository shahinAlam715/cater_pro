import { Router } from "express";

import { Servicerouter } from "../modules/service/service.route.js";
import { categoryRouter } from "../modules/categories/categories.route.js";
import { userRouter } from "../modules/users/users.routes.js";
import { bookingRouter } from "../modules/bookings/bookings.route.js";
import { paymentRouter } from "../modules/payments/payments.route.js";
import { chatRouter } from "../modules/chat/chat.route.js";

const router = Router()

router.use("/services", Servicerouter)
router.use("/categories", categoryRouter)
router.use("/users", userRouter)
router.use("/bookings", bookingRouter)
router.use("/payments", paymentRouter)
router.use("/chats", chatRouter)


export default router