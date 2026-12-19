import { dataBase } from "../../config/db.js";

export type CateringCategory =
  | "Wedding Catering"
  | "Corporate Catering"
  | "Birthday Catering"
  | "Outdoor Catering"
  | "Family Gathering";

export type PackageStatus = "pending" | "approved" | "rejected";

export type FoodCategory =
  | "Appetizer"
  | "Main Course"
  | "Dessert"
  | "Beverage";

export interface MenuItem {
  name: string;
  image?: string;
  description: string;
  category: FoodCategory;
}

export interface CateringPackage {
    _id: string;
  name: string;
  description: string;
  category: CateringCategory;
  image: string;
  pricePerPerson: number;
  minimumGuests: number;
  menuItems: MenuItem[];
  additionalInformation?: string;
  managerId: string;
  status: PackageStatus;
  isFeatured: boolean;
  isAvailable: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const serviceCollection = dataBase.collection<CateringPackage>("services")