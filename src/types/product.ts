export type ProductGender = "men" | "women" | "unisex";

export type GenderFilter = "all" | ProductGender;

export type ProductCategory =
  | "t-shirt"
  | "dress"
  | "polo"
  | "polo-shirt"
  | "underwear"
  | "hoodie"
  | "tank-top"
  | "shorts"
  | "outerwear";

export type CategoryFilter = "all" | ProductCategory;

export const GENDER_OPTIONS: { value: GenderFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "men", label: "Men" },
  { value: "women", label: "Women" },
  { value: "unisex", label: "Unisex" },
];

export const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All Items" },
  { value: "t-shirt", label: "T-Shirt" },
  { value: "dress", label: "Dress" },
  { value: "polo", label: "Polo" },
  { value: "polo-shirt", label: "Polo Shirt" },
  { value: "underwear", label: "Underwear" },
  { value: "hoodie", label: "Hoodie & Sweater" },
  { value: "tank-top", label: "Tank Top" },
  { value: "shorts", label: "Shorts & Bottoms" },
  { value: "outerwear", label: "Outerwear" },
];

export const STANDARD_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "Free Size",
] as const;

export interface Product {
  id: string;
  serialCode: string;
  title: string;
  description: string;
  price: number;
  gender: ProductGender;
  category: ProductCategory;
  sizes: string[];
  imageUrl: string;
  inStock: boolean;
  createdAt: string;
}

export interface ProductInput {
  serialCode?: string;
  title: string;
  description: string;
  price: number;
  gender: ProductGender;
  category: ProductCategory;
  sizes: string[];
  imageUrl: string;
  inStock: boolean;
}

export interface QuoteItem {
  product: Product;
  size: string;
  quantity: number;
}

export interface BuyerDetails {
  name: string;
  contact: string;
  notes: string;
}

export function getCategoryLabel(category: ProductCategory): string {
  return (
    CATEGORY_OPTIONS.find((opt) => opt.value === category)?.label ?? category
  );
}

export function getGenderLabel(gender: ProductGender): string {
  switch (gender) {
    case "men":
      return "Men";
    case "women":
      return "Women";
    case "unisex":
      return "Unisex";
  }
}

