import { ObjectId, type Filter } from "mongodb";

import type { PackageDetailResponse, PackageListQuery, PackageManager } from "@caterpro/shared";

import { userCollection, type User } from "../users/users.model.js";
import { dataBase } from "../../config/db.js";
import { serviceCollection, type CateringPackage } from "./services.model.js";

/** Result of a filtered, paginated listing. */
export interface PackageListResult {
  data: CateringPackage[];
  /** Total packages matching the filters (ignores pagination). */
  total: number;
}

/** Only these user fields are exposed on the public detail page. */
const toPackageManager = (user: User): PackageManager => ({
  id: user._id ?? "",
  name: user.name,
  phone: user.phone,
  address: user.address,
  businessName: user.businessName,
  businessDescription: user.businessDescription,
  businessImage: user.businessImage,
});

/** User input goes into a `$regex` — escape metacharacters so "5.00" isn't a wildcard. */
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Search + filter + sort + paginate the packages collection in one round trip
 * each (count + find). `query` is already validated by `packageListQuerySchema`.
 */
const loadService = async (query: PackageListQuery): Promise<PackageListResult> => {
  const filter: Filter<CateringPackage> = {};

  // Search by package name (case-insensitive substring).
  if (query.search) {
    filter.name = { $regex: escapeRegex(query.search), $options: "i" };
  }

  // Filter by catering category.
  if (query.category) {
    filter.category = query.category;
  }

  // Filter to featured packages only (`?featured=true|false`).
  if (query.featured !== undefined) {
    filter.isFeatured = query.featured;
  }

  // Filter by price range on pricePerPerson (inclusive, either bound optional).
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.pricePerPerson = {
      ...(query.minPrice !== undefined ? { $gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { $lte: query.maxPrice } : {}),
    };
  }

  const sortDirection = query.sort === "price_desc" ? -1 : 1;

  const [total, data] = await Promise.all([
    serviceCollection.countDocuments(filter),
    serviceCollection
      .find(filter, {
        sort: { pricePerPerson: sortDirection },
        skip: (query.page - 1) * query.limit,
        limit: query.limit,
      })
      .toArray(),
  ]);

  return { data, total };
};

/**
 * `_id` is stored as a plain string in older package docs and as an ObjectId
 * in newer ones — try both so every package resolves (a string-only lookup
 * makes new packages404).
 */
export const findPackageById = async (id: string): Promise<CateringPackage | null> => {
  const byString = await serviceCollection.findOne({ _id: id });
  if (byString) return byString;

  if (!ObjectId.isValid(id)) return null;

  // Untyped handle: the model declares `_id: string`, which wouldn't accept
  // an ObjectId in a typed filter.
  const doc = await dataBase.collection("services").findOne({ _id: new ObjectId(id) });
  return (doc as CateringPackage | null) ?? null;
};

/** Manager ids may also be string or ObjectId — normalize both sides. */
export const findManager = async (managerId: string): Promise<User | null> => {
  const asString = String(managerId);

  const byString = await userCollection.findOne({ _id: asString });
  if (byString) return byString;

  if (!ObjectId.isValid(asString)) return null;

  const doc = await dataBase.collection("users").findOne({ _id: new ObjectId(asString) });
  return (doc as unknown as User | null) ?? null;
};

/**
 * Single package + its public manager/business profile for the detail page.
 * Returns `null` when the package does not exist.
 */
const loadServiceById = async (id: string): Promise<PackageDetailResponse["data"] | null> => {
  const pkg = await findPackageById(id);
  if (!pkg) return null;

  const manager = pkg.managerId ? await findManager(pkg.managerId) : null;

  return { package: pkg, manager: manager ? toPackageManager(manager) : null };
};

export default {
  loadService,
  loadServiceById,
};
