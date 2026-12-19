import { userCollection, type User } from "./users.model.js";

const loadUser = async(): Promise<User[]>=>{
    const cursor = userCollection.find()
    return cursor.toArray()
}

export default {
    loadUser
}


