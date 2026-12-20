import { dataBase } from "../../config/db.js";

import type { CateringPackage, PackageCategory } from "@caterpro/shared";

/** Package shape lives in `@caterpro/shared` so web and API can't drift apart. */
export type { CateringPackage, FoodCategory, MenuItem, PackageStatus } from "@caterpro/shared";

/** Category values come from `@caterpro/shared` (same source as web filters). */
export type CateringCategory = PackageCategory;

export const serviceCollection = dataBase.collection<CateringPackage>("services")
