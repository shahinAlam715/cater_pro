import { Router } from "express";

import { protectedHandler } from "../../middleware/protected-handler.js";
import servicesControler from "./services.controler.js";

export const Servicerouter = Router()

Servicerouter.get('/', servicesControler.getAllservices);
Servicerouter.get('/:id', servicesControler.getServiceById);

// Manager CRUD — authenticated; ownership checks live in the service layer
// (admin may manage any package, managers only their own).
Servicerouter.post('/', ...protectedHandler(servicesControler.createPackage, "manager", "admin"));
Servicerouter.patch('/:id', ...protectedHandler(servicesControler.updatePackage, "manager", "admin"));
Servicerouter.delete('/:id', ...protectedHandler(servicesControler.removePackage, "manager", "admin"));

// mount the router on an app
