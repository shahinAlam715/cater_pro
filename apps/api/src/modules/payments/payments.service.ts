import { paymentCollection, type Payment } from "./payments.model.js";

const paymentService = async(): Promise<Payment[]>=>{
    const cursor = paymentCollection.find()
    return cursor.toArray()
}

export default {
    paymentService
}