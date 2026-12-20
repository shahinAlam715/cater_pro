import { userCollection, type User } from "./users.model.js";

const loadUser = async(): Promise<User[]>=>{
    // `password` is a credential hash — never send it to any client.
    const cursor = userCollection.find({}, { projection: { password: 0 } })
    return cursor.toArray()
}

export default {
    loadUser
}


