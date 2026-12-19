import allpaymentService from "./payments.service.js"
import type { Request, Response } from "express"


const controlallPayments = async(req:Request, res:Response)=>{
    const allPayments = await allpaymentService.paymentService()
    res.send({data: allPayments})
}

export default {
    controlallPayments
}