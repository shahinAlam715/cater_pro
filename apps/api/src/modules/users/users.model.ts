import { dataBase } from "../../config/db.js";

export type UserRole = "admin" | "manager" | "customer";

export type UserStatus = "active" | "inactive" | "suspended";

export interface User {
  _id?: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string;
  password?: string;
  phone?: string;
  address?: string;
  role: UserRole;
  status: UserStatus;
  businessName?: string;
  businessDescription?: string;
  businessImage?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const userCollection = dataBase.collection<User>("users")