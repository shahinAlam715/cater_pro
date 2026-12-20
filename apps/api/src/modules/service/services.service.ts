import { ObjectId, type Filter, type UpdateFilter } from "mongodb";

import type {
  CreatePackageInput,
  PackageDetailResponse,
  PackageListQuery,
  PackageManager,
  Role,
  UpdatePackageInput,
} from "@caterpro/shared";
import { PACKAGE_CATEGORIES } from "@caterpro/shared";

import { ApiError } from "../../lib/http.js";
import { userCollection, type User } from "../users/users.model.js";
import { dataBase } from "../../config/db.js";
import { categoryCollection } from "../categories/categories.model.js";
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

/* ------------------------------------------------------------------ */
/* Manager CRUD (`Manager Manage Packages.pdf`)                        */
/* ------------------------------------------------------------------ */

/** Who is acting — structurally `AuthContext` from the authenticate middleware. */
export interface PackageViewer {
  userId: string;
  role: Role;
}

/**
 * A manager may only touch packages they own; admins may touch any package
 * (there is no implicit role hierarchy anywhere — this is the explicit one).
 */
function assertCanManage(pkg: CateringPackage, viewer: PackageViewer): void {
  if (viewer.role === "admin") return;
  if (pkg.managerId === viewer.userId) return;
  throw new ApiError(403, "FORBIDDEN", "You do not manage this package.");
}

/**
 * `category` is a free string on the wire (categories are DB-backed so the
 * admin can add new ones) — the server still rejects unknown names: either
 * a built-in or a row in the `categories` collection must exist.
 */
async function assertCategoryExists(name: string): Promise<void> {
  if ((PACKAGE_CATEGORIES as readonly string[]).includes(name)) return;
  const found = await categoryCollection.findOne({ name });
  if (!found) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      `Unknown category "${name}" — pick one from the category list.`,
    );
  }
}

/** Creates a package owned by the acting manager (`status` is server-set). */
export async function createPackage(
  input: CreatePackageInput,
  viewer: PackageViewer,
): Promise<CateringPackage> {
  await assertCategoryExists(input.category);
  const now = new Date().toISOString();
  const fields = {
    ...input,
    managerId: viewer.userId,
    // New packages behave exactly like the seeded catalog (browseable,
    // bookable) — the approval workflow is not part of this milestone.
    status: "approved" as const,
    createdAt: now,
    updatedAt: now,
  };

  // Untyped insert: the shared type declares `_id` required, but Mongo
  // assigns it — the same mixed-id situation as the legacy docs.
  const result = await dataBase.collection("services").insertOne(fields);
  return { ...fields, _id: String(result.insertedId) } as CateringPackage;
}

/** Partial update of a package the viewer owns (admin may edit any). */
export async function updatePackage(
  id: string,
  input: UpdatePackageInput,
  viewer: PackageViewer,
): Promise<CateringPackage> {
  const pkg = await findPackageById(id);
  if (!pkg) {
    throw new ApiError(404, "NOT_FOUND", "Package not found.");
  }
  assertCanManage(pkg, viewer);
  if (input.category !== undefined) {
    await assertCategoryExists(input.category);
  }

  // Drop `undefined` keys so a partial body never nulls existing fields.
  const sets: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) sets[key] = value;
  }

  const updated = await serviceCollection.findOneAndUpdate(
    { _id: pkg._id } as Filter<CateringPackage>,
    { $set: sets } as unknown as UpdateFilter<CateringPackage>,
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(409, "CONFLICT", "The package changed while updating — please retry.");
  }
  return updated;
}

/** Deletes a package the viewer owns (admin may delete any). */
export async function deletePackage(id: string, viewer: PackageViewer): Promise<string> {
  const pkg = await findPackageById(id);
  if (!pkg) {
    throw new ApiError(404, "NOT_FOUND", "Package not found.");
  }
  assertCanManage(pkg, viewer);

  await serviceCollection.deleteOne({ _id: pkg._id } as Filter<CateringPackage>);
  return String(pkg._id ?? id);
}

export default {
  loadService,
  loadServiceById,
  createPackage,
  updatePackage,
  deletePackage,
};
