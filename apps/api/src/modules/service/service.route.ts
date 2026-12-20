import { Router } from "express";
import servicesControler from "./services.controler.js";

export const Servicerouter = Router()

Servicerouter.get('/', servicesControler.getAllservices);
Servicerouter.get('/:id', servicesControler.getServiceById);

// mount the router on an app
