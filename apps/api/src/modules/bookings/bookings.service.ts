import  { type Booking, bookingCollection } from "./bookings.model.js";

const AllbookingService = async():Promise<Booking[]>=>{
    const cursor = bookingCollection.find()
    return cursor.toArray()
}

export default {
    AllbookingService
}