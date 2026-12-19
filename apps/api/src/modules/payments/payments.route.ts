import { Router } from "express";
import allcontroledata from "./payments.controler.js"

export const paymentRouter = Router()
 
paymentRouter.get("/", allcontroledata.controlallPayments)
