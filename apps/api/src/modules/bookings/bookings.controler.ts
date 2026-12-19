import type { Request, Response } from "express"
import bookingService from "./bookings.service.js"

const loadallbooking = async(req:Request, res:Response)=>{
    const allBooking = await bookingService.AllbookingService()
    res.send({data: allBooking})
}

export default {
    loadallbooking
}