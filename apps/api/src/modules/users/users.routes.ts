import { Router } from "express";
import Allusers from "./users.controler.js"

export const userRouter = Router()

userRouter.get("/", Allusers.getAllusers)