import type{ CateringPackage } from "./services.model.js";

const loadService = async(): Promise<CateringPackage[]> =>{
    return fakeServiceData
}

export default {
    loadService
}

const fakeServiceData: CateringPackage[] = [
  {
    "_id": "676a10000000000000000001",
    "name": "Royal Wedding Package",
    "description": "A premium catering package designed for weddings and grand celebrations.",
    "category": "Wedding Catering",
    "image": "https://images.unsplash.com/photo-1511795409834-ef04bbd61622",
    "pricePerPerson": 850,
    "minimumGuests": 100,
    "menuItems": [
      {
        "name": "Chicken Roast",
        "image": "https://images.unsplash.com/photo-1598103442097-8b74394b95c6",
        "description": "Traditional spicy chicken roast with rich gravy.",
        "category": "Main Course"
      },
      {
        "name": "Beef Tehari",
        "description": "Aromatic basmati rice cooked with tender beef.",
        "category": "Main Course"
      },
      {
        "name": "Borhani",
        "description": "Traditional refreshing yogurt-based drink.",
        "category": "Beverage"
      },
      {
        "name": "Shahi Firni",
        "description": "Creamy rice pudding flavored with cardamom.",
        "category": "Dessert"
      }
    ],
    "additionalInformation": "Professional serving staff and event food arrangement included.",
    "managerId": "676a20000000000000000001",
    "status": "approved",
    "isFeatured": true,
    "isAvailable": true,
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-05T10:00:00.000Z"
  },
  {
    "_id": "676a10000000000000000002",
    "name": "Corporate Lunch Package",
    "description": "A professional lunch catering solution for corporate meetings and office events.",
    "category": "Corporate Catering",
    "image": "https://images.unsplash.com/photo-1555244162-803834f70033",
    "pricePerPerson": 550,
    "minimumGuests": 30,
    "menuItems": [
      {
        "name": "Chicken Biryani",
        "description": "Delicious chicken biryani with aromatic spices.",
        "category": "Main Course"
      },
      {
        "name": "Vegetable Salad",
        "description": "Fresh seasonal vegetables with light dressing.",
        "category": "Appetizer"
      },
      {
        "name": "Soft Drinks",
        "description": "Chilled refreshing soft drinks.",
        "category": "Beverage"
      },
      {
        "name": "Chocolate Cake",
        "description": "Soft chocolate cake served as dessert.",
        "category": "Dessert"
      }
    ],
    "additionalInformation": "Suitable for office meetings, seminars and conferences.",
    "managerId": "676a20000000000000000002",
    "status": "approved",
    "isFeatured": true,
    "isAvailable": true,
    "createdAt": "2026-12-02T09:00:00.000Z",
    "updatedAt": "2026-12-06T09:00:00.000Z"
  },
  {
    "_id": "676a10000000000000000003",
    "name": "Birthday Celebration Package",
    "description": "A fun and delicious catering package for memorable birthday celebrations.",
    "category": "Birthday Catering",
    "image": "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3",
    "pricePerPerson": 450,
    "minimumGuests": 20,
    "menuItems": [
      {
        "name": "Chicken Burger",
        "description": "Juicy chicken burger with fresh vegetables.",
        "category": "Main Course"
      },
      {
        "name": "French Fries",
        "description": "Crispy golden potato fries.",
        "category": "Appetizer"
      },
      {
        "name": "Birthday Cake",
        "description": "Special chocolate birthday cake.",
        "category": "Dessert"
      },
      {
        "name": "Fruit Juice",
        "description": "Fresh seasonal fruit juice.",
        "category": "Beverage"
      }
    ],
    "additionalInformation": "Perfect for kids' birthdays and family birthday parties.",
    "managerId": "676a20000000000000000001",
    "status": "approved",
    "isFeatured": true,
    "isAvailable": true,
    "createdAt": "2026-12-03T08:00:00.000Z",
    "updatedAt": "2026-12-07T08:00:00.000Z"
  },
  {
    "_id": "676a10000000000000000004",
    "name": "Outdoor BBQ Package",
    "description": "An outdoor catering experience featuring delicious grilled food and refreshing drinks.",
    "category": "Outdoor Catering",
    "image": "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
    "pricePerPerson": 700,
    "minimumGuests": 40,
    "menuItems": [
      {
        "name": "Grilled Chicken",
        "description": "Juicy grilled chicken with special BBQ seasoning.",
        "category": "Main Course"
      },
      {
        "name": "BBQ Beef Kebab",
        "description": "Tender beef kebab with smoky flavor.",
        "category": "Main Course"
      },
      {
        "name": "Garlic Bread",
        "description": "Freshly baked garlic bread.",
        "category": "Appetizer"
      },
      {
        "name": "Lemon Mint Juice",
        "description": "Refreshing lemon and mint drink.",
        "category": "Beverage"
      }
    ],
    "additionalInformation": "Outdoor food setup and serving arrangements included.",
    "managerId": "676a20000000000000000003",
    "status": "approved",
    "isFeatured": false,
    "isAvailable": true,
    "createdAt": "2026-12-04T11:00:00.000Z",
    "updatedAt": "2026-12-08T11:00:00.000Z"
  },
  {
    "_id": "676a10000000000000000005",
    "name": "Family Gathering Package",
    "description": "A traditional food package for family reunions and special family occasions.",
    "category": "Family Gathering",
    "image": "https://images.unsplash.com/photo-1547592180-85f173990554",
    "pricePerPerson": 600,
    "minimumGuests": 25,
    "menuItems": [
      {
        "name": "Mutton Kacchi Biryani",
        "description": "Traditional aromatic kacchi biryani with tender mutton.",
        "category": "Main Course"
      },
      {
        "name": "Chicken Tikka",
        "description": "Spicy grilled chicken tikka.",
        "category": "Appetizer"
      },
      {
        "name": "Borhani",
        "description": "Traditional yogurt-based refreshing drink.",
        "category": "Beverage"
      },
      {
        "name": "Jorda",
        "description": "Sweet aromatic rice dessert with nuts.",
        "category": "Dessert"
      }
    ],
    "additionalInformation": "Ideal for family reunions, anniversaries and social gatherings.",
    "managerId": "676a20000000000000000002",
    "status": "approved",
    "isFeatured": false,
    "isAvailable": true,
    "createdAt": "2026-12-05T12:00:00.000Z",
    "updatedAt": "2026-12-09T12:00:00.000Z"
  }
]
