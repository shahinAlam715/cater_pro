import { DEFAULT_ROLE, isRole, type Role, type UserProfile } from "@caterpro/shared";
import { ObjectId } from "mongodb";

import { getDb } from "./db.js";

/**
 * Read/write access to the `users` collection — the single home of both
 * Better Auth accounts (ObjectId `_id`) and the seeded app profiles
 * (legacy string `_id`). Every lookup is tolerant of both id types.
 *
 * Note: the MongoDB adapter stores `_id` as an ObjectId and exposes it as a
 * hex string `id` on the way out.
 */

const USER_COLLECTION = "users";
const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  emailVerified: boolean;
  /** Avatar URL when the account has one. */
  image?: string;
  /** Contact number (Better Auth additional field `phone`). */
  phone?: string;
  /** Public address (Better Auth additional field). */
  address?: string;
  /** Manager business profile (Better Auth additional fields). */
  businessName?: string;
  businessDescription?: string;
  businessImage?: string;
  createdAt: Date;
}

interface UserDoc {
  /** ObjectId for auth accounts, plain string for legacy profile docs. */
  _id: ObjectId | string;
  name?: string;
  email: string;
  role?: string;
  emailVerified?: boolean;
  image?: string | null;
  phone?: string | null;
  address?: string | null;
  businessName?: string | null;
  businessDescription?: string | null;
  businessImage?: string | null;
  /** Account status (`active` / `inactive` / `suspended`). */
  status?: string;
  createdAt?: Date;
}

function docId(doc: UserDoc): string {
  return doc._id instanceof ObjectId ? doc._id.toHexString() : String(doc._id);
}

function toUserRecord(doc: UserDoc): UserRecord {
  return {
    id: docId(doc),
    name: doc.name ?? "",
    email: doc.email,
    // Unknown/missing role degrades to the safest value.
    role: isRole(doc.role) ? doc.role : DEFAULT_ROLE,
    emailVerified: doc.emailVerified ?? false,
    ...(doc.image ? { image: doc.image } : {}),
    ...(doc.phone ? { phone: doc.phone } : {}),
    ...(doc.address ? { address: doc.address } : {}),
    ...(doc.businessName ? { businessName: doc.businessName } : {}),
    ...(doc.businessDescription ? { businessDescription: doc.businessDescription } : {}),
    ...(doc.businessImage ? { businessImage: doc.businessImage } : {}),
    createdAt: doc.createdAt instanceof Date ? doc.createdAt : new Date(0),
  };
}

/**
 * Matches auth accounts (ObjectId) and legacy profile docs (24-char hex
 * string) in one query — `_id` is stored as mixed types across the collection.
 */
function idFilter(id: string): { _id: ObjectId | string } {
  return OBJECT_ID_PATTERN.test(id) ? { _id: new ObjectId(id) } : { _id: id };
}

function isObjectIdShaped(id: string): boolean {
  return OBJECT_ID_PATTERN.test(id);
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  if (!id) return null;
  const collection = getDb().collection<UserDoc>(USER_COLLECTION);

  if (isObjectIdShaped(id)) {
    const asObject = await collection.findOne({ _id: new ObjectId(id) });
    if (asObject) return toUserRecord(asObject);
    // Legacy docs keep the same 24 chars as a plain string.
    const asString = await collection.findOne({ _id: id } as { _id: ObjectId | string });
    if (asString) return toUserRecord(asString);
    return null;
  }

  const doc = await collection.findOne({ _id: id } as { _id: ObjectId | string });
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
  if (!id) return null;

  const updated = await getDb()
    .collection<UserDoc>(USER_COLLECTION)
    .findOneAndUpdate(
      idFilter(id),
      { $set: { role, updatedAt: new Date() } },
      { returnDocument: "after" },
    );

  return updated ? toUserRecord(updated) : null;
}

/** Marks the account email as verified (used by the seed script). */
export async function markEmailVerified(id: string): Promise<void> {
  if (!id) return;
  await getDb()
    .collection<UserDoc>(USER_COLLECTION)
    .updateOne(idFilter(id), { $set: { emailVerified: true } });
}

/** Admin-only: Activate / Deactivate an account (`Admin Managers.pdf`). */
export async function setUserStatus(
  id: string,
  status: "active" | "inactive" | "suspended",
): Promise<UserRecord | null> {
  if (!id) return null;

  const updated = await getDb()
    .collection<UserDoc>(USER_COLLECTION)
    .findOneAndUpdate(
      idFilter(id),
      { $set: { status, updatedAt: new Date() } },
      { returnDocument: "after" },
    );

  return updated ? toUserRecord(updated) : null;
}

/** Serializes a record to the public API shape (ISO timestamps). */
export function toUserProfile(user: UserRecord): UserProfile {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    emailVerified: user.emailVerified,
    ...(user.image ? { image: user.image } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.address ? { address: user.address } : {}),
    ...(user.businessName ? { businessName: user.businessName } : {}),
    ...(user.businessDescription ? { businessDescription: user.businessDescription } : {}),
    ...(user.businessImage ? { businessImage: user.businessImage } : {}),
    createdAt: user.createdAt.toISOString(),
  };
}
