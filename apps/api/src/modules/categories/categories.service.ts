import type { CategoryInput, UpdateCategoryInput } from "@caterpro/shared";
import {
  PACKAGE_CATEGORIES,
  PACKAGE_CATEGORY_DESCRIPTIONS,
} from "@caterpro/shared";
import { ObjectId, type Filter, type UpdateFilter } from "mongodb";

import { ApiError } from "../../lib/http.js";
import { serviceCollection } from "../service/services.model.js";
import { categoryCollection, toWire, type Category, type CategoryWire } from "./categories.model.js";

/**
 * Category business logic.
 *
 * Rules enforced here (never trusted from the client):
 *  - `name` is unique (case-insensitive) across built-in and custom rows;
 *  - a category used by at least one package cannot be deleted (409);
 *  - the five built-in categories are idempotently seeded on first read so
 *    Edit/Delete always has real documents to act on.
 */

/** Newest first? No — stable name order so the admin table never jitters. */
const byName = { name: 1 } as const;

/** Idempotent: insert any built-in category that is not in the collection yet. */
async function ensureBuiltIns(): Promise<void> {
  const existing = await categoryCollection
    .find({ name: { $in: [...PACKAGE_CATEGORIES] } }, { projection: { name: 1 } })
    .toArray();
  const have = new Set(existing.map((doc) => doc.name));

  const missing = PACKAGE_CATEGORIES.filter((name) => !have.has(name)).map((name) => ({
    name,
    description: PACKAGE_CATEGORY_DESCRIPTIONS[name],
    builtIn: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));

  if (missing.length > 0) {
    await categoryCollection.insertMany(missing as Category[]);
  }
}

/** Every category (built-ins first seeded), name-ordered. */
const listCategories = async (): Promise<CategoryWire[]> => {
  await ensureBuiltIns();
  const docs = await categoryCollection.find({}).sort(byName).toArray();
  return docs.map(toWire);
};

/** Case-insensitive uniqueness check used by create + rename. */
async function nameTaken(name: string, exceptId?: string): Promise<boolean> {
  const filter: Filter<Category> = {
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  };
  if (exceptId && ObjectId.isValid(exceptId)) {
    filter._id = { $ne: new ObjectId(exceptId) } as unknown as Filter<Category>["_id"];
  }
  return (await categoryCollection.findOne(filter)) !== null;
}

/** Admin creates a category (unique name). */
const createCategory = async (input: CategoryInput): Promise<CategoryWire> => {
  if (await nameTaken(input.name)) {
    throw new ApiError(409, "CONFLICT", `A category named "${input.name}" already exists.`);
  }

  const now = new Date().toISOString();
  const doc: Category = {
    name: input.name,
    description: input.description,
    icon: input.icon,
    createdAt: now,
    updatedAt: now,
  };

  const result = await categoryCollection.insertOne(doc as Category & { _id: ObjectId });
  return toWire({ ...doc, _id: String(result.insertedId) });
};

/** Admin edits a category's name / description / icon. */
const updateCategory = async (id: string, input: UpdateCategoryInput): Promise<CategoryWire> => {
  const existing = await findById(id);
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Category not found.");
  }

  if (input.name && input.name !== existing.name && (await nameTaken(input.name, id))) {
    throw new ApiError(409, "CONFLICT", `A category named "${input.name}" already exists.`);
  }

  // Drop `undefined` keys so a partial body never nulls existing fields.
  const sets: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) sets[key] = value;
  }

  const updated = await categoryCollection.findOneAndUpdate(
    { _id: existing._id } as Filter<Category>,
    { $set: sets } as unknown as UpdateFilter<Category>,
    { returnDocument: "after" },
  );
  if (!updated) {
    throw new ApiError(409, "CONFLICT", "The category changed while updating — please retry.");
  }
  return toWire(updated);
};

/** Admin deletes a category — blocked while any package still uses it. */
const deleteCategory = async (id: string): Promise<string> => {
  const existing = await findById(id);
  if (!existing) {
    throw new ApiError(404, "NOT_FOUND", "Category not found.");
  }

  const inUse = await serviceCollection.countDocuments({ category: existing.name }, { limit: 1 });
  if (inUse > 0) {
    throw new ApiError(
      409,
      "CONFLICT",
      `"${existing.name}" is used by existing packages — reassign them before deleting it.`,
    );
  }

  await categoryCollection.deleteOne({ _id: existing._id } as Filter<Category>);
  return String(existing._id);
};

/** `_id` may be a legacy string or an ObjectId — resolve both. */
async function findById(id: string): Promise<Category | null> {
  const byString = await categoryCollection.findOne({ _id: id } as Filter<Category>);
  if (byString) return byString;

  if (!ObjectId.isValid(id)) return null;
  const doc = await categoryCollection.findOne({ _id: new ObjectId(id) } as unknown as Filter<Category>);
  return doc;
}

export default {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
