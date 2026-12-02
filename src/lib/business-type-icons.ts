/**
 * PataKaribu business-type icons.
 *
 * `business_types.icon` stores a stable key. The key is mapped to an open-
 * licensed Lucide icon here so the homepage, Stores page, signup wizard,
 * catalogue and admin all render the same mark. Keep existing keys unchanged;
 * adding a new key is safe.
 */

import {
  Baby,
  Beef,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Car,
  Carrot,
  ChefHat,
  Coffee,
  CookingPot,
  Croissant,
  Cross,
  Droplets,
  Egg,
  Fish,
  Flame,
  GraduationCap,
  Hammer,
  Hand,
  Home,
  Milk,
  Newspaper,
  Package,
  PenTool,
  Sandwich,
  Scissors,
  Shirt,
  Smartphone,
  Sofa,
  Soup,
  Sparkles,
  Sprout,
  Store,
  Tag,
  Truck,
  UtensilsCrossed,
  Wheat,
  Wine,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface BusinessTypeIconDefinition {
  label: string;
  Icon: LucideIcon;
}

export const BUSINESS_TYPE_ICONS: Record<string, BusinessTypeIconDefinition> = {
  store: { label: "Shop", Icon: Store },
  package: { label: "Parcel", Icon: Package },
  tag: { label: "Marketplace", Icon: Tag },
  utensils: { label: "Restaurant", Icon: UtensilsCrossed },
  croissant: { label: "Bakery", Icon: Croissant },
  coffee: { label: "Café", Icon: Coffee },
  burger: { label: "Fast food", Icon: Sandwich },
  soup: { label: "Hot food", Icon: Soup },
  "chef-hat": { label: "Kitchen", Icon: ChefHat },
  "cooking-pot": { label: "Cooking", Icon: CookingPot },
  droplets: { label: "Water & refill", Icon: Droplets },
  milk: { label: "Milk", Icon: Milk },
  cross: { label: "Pharmacy", Icon: Cross },
  smartphone: { label: "Phones", Icon: Smartphone },
  tablet: { label: "Tablets", Icon: Smartphone },
  laptop: { label: "Computers", Icon: Briefcase },
  camera: { label: "Photography", Icon: Camera },
  car: { label: "Transport", Icon: Car },
  bike: { label: "Boda & bikes", Icon: Bike },
  truck: { label: "Delivery", Icon: Truck },
  home: { label: "Home & property", Icon: Home },
  sofa: { label: "Furniture", Icon: Sofa },
  "pen-tool": { label: "Design", Icon: PenTool },
  sparkles: { label: "Beauty", Icon: Sparkles },
  scissors: { label: "Salon & tailoring", Icon: Scissors },
  shirt: { label: "Fashion", Icon: Shirt },
  baby: { label: "Baby items", Icon: Baby },
  wine: { label: "Drinks", Icon: Wine },
  flame: { label: "Hot deals", Icon: Flame },
  hammer: { label: "Hardware", Icon: Hammer },
  wrench: { label: "Repairs", Icon: Wrench },
  sprout: { label: "Farm & garden", Icon: Sprout },
  beef: { label: "Butchery", Icon: Beef },
  carrot: { label: "Groceries", Icon: Carrot },
  fish: { label: "Fish", Icon: Fish },
  egg: { label: "Poultry", Icon: Egg },
  wheat: { label: "Grain", Icon: Wheat },
  building: { label: "Building", Icon: Building2 },
  newspaper: { label: "News & books", Icon: Newspaper },
  "graduation-cap": { label: "Tutoring", Icon: GraduationCap },
  book: { label: "Books", Icon: BookOpen },
  hand: { label: "Services", Icon: Hand },
};

export const BUSINESS_TYPE_ICON_KEYS = Object.keys(BUSINESS_TYPE_ICONS);

const FALLBACK: BusinessTypeIconDefinition = BUSINESS_TYPE_ICONS.store;

/** Turn a stored business-type icon key into a renderable Lucide definition. */
export function resolveBusinessTypeIcon(value?: string | null): BusinessTypeIconDefinition {
  const key = (value ?? "").trim().toLowerCase();
  return BUSINESS_TYPE_ICONS[key] ?? FALLBACK;
}

/**
 * Sensible default while an admin is naming a new trade. The admin can always
 * replace it from the icon picker.
 */
export function suggestBusinessTypeIcon(name: string): string {
  const text = name.toLowerCase();
  const rules: Array<[RegExp, string]> = [
    [/pharmac|chemist|medicine|drug/, "cross"],
    [/water|refill|gas|droplet/, "droplets"],
    [/milk/, "milk"],
    [/bakery|bread|pastry|cake/, "croissant"],
    [/coffee|tea|cafe/, "coffee"],
    [/restaurant|kitchen|food|meal|choma|eat|,? cater/, "utensils"],
    [/butch|meat/, "beef"],
    [/fish/, "fish"],
    [/egg|poultry|chicken/, "egg"],
    [/farm|garden|produce|agri/, "sprout"],
    [/grocery|greengrocer|fruit|vegetable/, "carrot"],
    [/salon|barber|beauty|hair|nail/, "scissors"],
    [/tailor|sewing|fashion|clothes|shirt/, "shirt"],
    [/repair|plumb|electric|fundi|handyman/, "wrench"],
    [/hardware|build|construct|metal/, "hammer"],
    [/phone|mobile|tablet|electronic/, "smartphone"],
    [/computer|laptop|it\b/, "laptop"],
    [/photo|camera/, "camera"],
    [/boda|bike|motorcycle/, "bike"],
    [/transport|taxi|car\b/, "car"],
    [/deliver|courier|freight/, "truck"],
    [/furniture|sofa|interior/, "sofa"],
    [/property|housing|rent|landlord/, "home"],
    [/tutor|school|education|college/, "graduation-cap"],
    [/book|stationery/, "book"],
    [/baby|kids/, "baby"],
    [/drink|bar|juice/, "wine"],
    [/design|art|print/, "pen-tool"],
    [/hot deal|discount|bargain/, "flame"],
    [/clean|laundry/, "sparkles"],
  ];
  for (const [pattern, key] of rules) {
    if (pattern.test(text)) return key;
  }
  return "store";
}
