import { Router } from "express";
import bookingsControler from "./bookings.controler.js";

export const bookingRouter = Router()

bookingRouter.get("/", bookingsControler.loadallbooking)