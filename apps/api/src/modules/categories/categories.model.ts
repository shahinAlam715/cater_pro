import type { CategoryRecord } from "@caterpro/shared";

import { dataBase } from "../../config/db.js";

/**
 * Catering category document (`categories` collection).
 *
 * The five built-in categories (from `PACKAGE_CATEGORIES`) are seeded into
 * this collection by the service layer so admin Edit/Delete works uniformly
 * for every category — nothing is hardcoded-only.
 */
export interface Category {
  _id?: string;
  name: string;
  description?: string;
  icon?: string;
  /** True for the seeded defaults (`PACKAGE_CATEGORIES`). */
  builtIn?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Wire shape: `_id` normalized to string (matches `CategoryRecord`). */
export type CategoryWire = CategoryRecord;

const iso = (value: Date | string | undefined): string | undefined =>
  value === undefined ? undefined : new Date(value).toISOString();

export function toWire(doc: Category): CategoryWire {
  const { _id, createdAt, updatedAt, ...rest } = doc;
  return {
    ...rest,
    _id: String(_id ?? ""),
    ...(iso(createdAt) ? { createdAt: iso(createdAt) } : {}),
    ...(iso(updatedAt) ? { updatedAt: iso(updatedAt) } : {}),
  };
}

export const categoryCollection = dataBase.collection<Category>("categories");
