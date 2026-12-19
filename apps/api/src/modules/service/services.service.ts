import{ serviceCollection, type CateringPackage } from "./services.model.js";

const loadService = async(): Promise<CateringPackage[]> =>{
    const cursor = serviceCollection.find()
    return cursor.toArray()
}

export default {
    loadService
}

