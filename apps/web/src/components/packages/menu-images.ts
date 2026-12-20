import type { FoodCategory, MenuItem } from "@caterpro/shared";

/**
 * Category-appropriate fallback photos for menu items without their own image
 * (all Unsplash URLs verified live). Keeps every menu card visually complete.
 */
const CATEGORY_IMAGES: Record<FoodCategory, string> = {
  Appetizer: "https://images.unsplash.com/photo-1541014741259-de529411b96a?auto=format&fit=crop&w=600&q=80",
  "Main Course": "https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=600&q=80",
  Dessert: "https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=600&q=80",
  Beverage: "https://images.unsplash.com/photo-1497534446932-c925b458314e?auto=format&fit=crop&w=600&q=80",
};

/** Own image when present, otherwise the category photo. */
export function menuItemImage(item: MenuItem): string {
  return item.image || CATEGORY_IMAGES[item.category];
}
