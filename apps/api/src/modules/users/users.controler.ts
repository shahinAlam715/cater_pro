import type { Request, Response } from "express"
import loadAlluser from "./users.service.js"

const getAllusers = async(req:Request, res:Response)=>{
    const Alluser = await loadAlluser.loadUser()
    res.send({data: Alluser})
}

export default {
    getAllusers
}