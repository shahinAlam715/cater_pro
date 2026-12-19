import type { Request, Response } from "express"
import getservice from "./services.service.js";


const getAllservices = async(req: Request, res: Response)=>{
    const allService = await getservice.loadService()
    res.send({data: allService})
}

export default {
    getAllservices
}