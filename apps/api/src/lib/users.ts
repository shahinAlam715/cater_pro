import { DEFAULT_ROLE, isRole, type Role, type UserProfile } from "@caterpro/shared";
import { ObjectId } from "mongodb";

import { getDb } from "./db.js";

/**
 * Read/write access to the `user` collection owned by Better Auth.
 *
 * Note: the MongoDB adapter stores `_id` as an ObjectId and exposes it as a
 * hex string `id` on the way out.
 */

const USER_COLLECTION = "user";
const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  createdAt: Date;
}

interface UserDoc {
  _id: ObjectId;
  name?: string;
  email: string;
  role?: string;
  emailVerified?: boolean;
  createdAt?: Date;
}

function toUserRecord(doc: UserDoc): UserRecord {
  return {
    id: doc._id.toHexString(),
    name: doc.name ?? "",
    email: doc.email,
    // Unknown/missing role degrades to the safest value.
    role: isRole(doc.role) ? doc.role : DEFAULT_ROLE,
    emailVerified: doc.emailVerified ?? false,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt : new Date(0),
  };
}

function toObjectId(id: string): ObjectId | null {
  if (!OBJECT_ID_PATTERN.test(id)) return null;
  return new ObjectId(id);
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;

  const doc = await getDb()
    .collection<UserDoc>(USER_COLLECTION)
    .findOne({ _id: objectId });
  return doc ? toUserRecord(doc) : null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const doc = await getDb()
    .collection<UserDoc>(USER_COLLECTION)
    .findOne({ email: email.trim().toLowerCase() });
  return doc ? toUserRecord(doc) : null;
}

/** Admin-only role mutation. Returns the updated record or null if not found. */
export async function setUserRole(id: string, role: Role): Promise<UserRecord | null> {
  const objectId = toObjectId(id);
  if (!objectId) return null;

  const updated = await getDb()
    .collection<UserDoc>(USER_COLLECTION)
    .findOneAndUpdate(
      { _id: objectId },
      { $set: { role, updatedAt: new Date() } },
      { returnDocument: "after" },
    );

  return updated ? toUserRecord(updated) : null;
}

/** Marks the account email as verified (used by the seed script). */
export async function markEmailVerified(id: string): Promise<void> {
  const objectId = toObjectId(id);
  if (!objectId) return;
  await getDb()
    .collection(USER_COLLECTION)
    .updateOne({ _id: objectId }, { $set: { emailVerified: true } });
}

/** Serializes a record to the public API shape (ISO timestamps). */
export function toUserProfile(user: UserRecord): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}
