/**
 * PataKaribu marketplace category icons.
 *
 * Every category stores an icon key (or an emoji) in `marketplace_categories.icon`.
 * Icons come from Lucide, which is open licensed, so the shapes are our own set
 * rather than copied artwork. New categories can pick a key in the admin panel.
 */

import {
  Apple,
  Armchair,
  Baby,
  BedDouble,
  BedSingle,
  Bike,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  Car,
  Coffee,
  CookingPot,
  Droplets,
  Dumbbell,
  Footprints,
  Gamepad2,
  Gift,
  GraduationCap,
  Grid2x2,
  Hammer,
  HardHat,
  Headphones,
  House,
  KeyRound,
  Laptop,
  Map,
  Music,
  Package,
  PartyPopper,
  PawPrint,
  Plane,
  PlugZap,
  Refrigerator,
  Ruler,
  Scissors,
  Shapes,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sofa,
  Sparkles,
  SprayCan,
  Tablet,
  Tag,
  Truck,
  Tv,
  Utensils,
  Watch,
  Wrench,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface CategoryIconDefinition {
  label: string;
  Icon: LucideIcon;
}

/**
 * Admin-selectable icon set. Keep keys stable; changing a key would orphan
 * categories that already store it.
 */
export const CATEGORY_ICONS: Record<string, CategoryIconDefinition> = {
  building: { label: "Buildings", Icon: Building2 },
  house: { label: "House", Icon: House },
  key: { label: "Keys", Icon: KeyRound },
  land: { label: "Land", Icon: Map },
  calendar: { label: "Short stay", Icon: CalendarDays },
  briefcase: { label: "Commercial", Icon: Briefcase },
  smartphone: { label: "Phone", Icon: Smartphone },
  tablet: { label: "Tablet", Icon: Tablet },
  headphones: { label: "Audio", Icon: Headphones },
  watch: { label: "Watch", Icon: Watch },
  tv: { label: "TV", Icon: Tv },
  laptop: { label: "Laptop", Icon: Laptop },
  camera: { label: "Camera", Icon: Camera },
  power: { label: "Power", Icon: Zap },
  car: { label: "Car", Icon: Car },
  motorbike: { label: "Motorbike", Icon: Bike },
  bicycle: { label: "Bicycle", Icon: Bike },
  sofa: { label: "Sofa", Icon: Sofa },
  armchair: { label: "Armchair", Icon: Armchair },
  fridge: { label: "Appliance", Icon: Refrigerator },
  kitchen: { label: "Kitchen", Icon: CookingPot },
  utensils: { label: "Utensils", Icon: Utensils },
  bed: { label: "Bed", Icon: BedDouble },
  "bed-single": { label: "Single bed", Icon: BedSingle },
  "bed-double": { label: "Double bed", Icon: BedDouble },
  shirt: { label: "Clothing", Icon: Shirt },
  shoe: { label: "Shoes", Icon: Footprints },
  bag: { label: "Bags", Icon: ShoppingBag },
  helmet: { label: "Safety", Icon: HardHat },
  scissors: { label: "Beauty", Icon: Scissors },
  sparkles: { label: "Cleaning", Icon: Sparkles },
  spray: { label: "Spray", Icon: SprayCan },
  hammer: { label: "Hammer", Icon: Hammer },
  wrench: { label: "Repairs", Icon: Wrench },
  ruler: { label: "Carpentry", Icon: Ruler },
  plumbing: { label: "Plumbing", Icon: Droplets },
  plug: { label: "Electrical", Icon: PlugZap },
  truck: { label: "Delivery", Icon: Truck },
  party: { label: "Events", Icon: PartyPopper },
  cap: { label: "Tutoring", Icon: GraduationCap },
  book: { label: "Books", Icon: BookOpen },
  paw: { label: "Pets", Icon: PawPrint },
  dumbbell: { label: "Fitness", Icon: Dumbbell },
  baby: { label: "Baby", Icon: Baby },
  package: { label: "Parcel", Icon: Package },
  tag: { label: "Tag", Icon: Tag },
  grid: { label: "Grid", Icon: Grid2x2 },
  shapes: { label: "Shapes", Icon: Shapes },
  music: { label: "Music", Icon: Music },
  game: { label: "Games", Icon: Gamepad2 },
  gift: { label: "Gift", Icon: Gift },
  coffee: { label: "Coffee", Icon: Coffee },
  food: { label: "Food", Icon: Apple },
  plane: { label: "Travel", Icon: Plane },
};

export const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS);

const FALLBACK: CategoryIconDefinition = { label: "Category", Icon: Tag };

export type ResolvedCategoryIcon =
  | { type: "icon"; key: string; label: string; Icon: LucideIcon }
  | { type: "emoji"; emoji: string };

function isEmoji(value: string): boolean {
  /* Emoji are short, non-ASCII strings. ASCII icon keys are handled above. */
  return value.length > 0 && value.length <= 8 && /[^\x00-\x7F]/.test(value);
}

/** Turn a stored icon value into something renderable. */
export function resolveCategoryIcon(value?: string | null): ResolvedCategoryIcon {
  const raw = (value ?? "").trim();
  if (!raw) return { type: "icon", key: "tag", label: FALLBACK.label, Icon: FALLBACK.Icon };
  const definition = CATEGORY_ICONS[raw.toLowerCase()];
  if (definition) return { type: "icon", key: raw.toLowerCase(), label: definition.label, Icon: definition.Icon };
  if (isEmoji(raw)) return { type: "emoji", emoji: raw };
  return { type: "icon", key: "tag", label: FALLBACK.label, Icon: FALLBACK.Icon };
}

/**
 * Best guess for a category that has no icon yet, so a newly added category
 * still looks finished until an admin picks one.
 */
export function suggestCategoryIcon(name: string): string {
  const text = name.toLowerCase();
  const rules: Array<[RegExp, string]> = [
    [/house|home|apartment|bungalow|bedsitter|rent/, "house"],
    [/plot|land|acre/, "land"],
    [/commercial|office|shop/, "briefcase"],
    [/phone|sim/, "smartphone"],
    [/tablet|ipad/, "tablet"],
    [/watch/, "watch"],
    [/tv|television|audio|speaker|radio/, "tv"],
    [/laptop|computer|pc\b|desktop/, "laptop"],
    [/camera|photo/, "camera"],
    [/generator|solar|power|battery/, "power"],
    [/car|vehicle|matatu|truck\b/, "car"],
    [/motor|bodaboda|bike|bicycle/, "motorbike"],
    [/sofa|couch|seat/, "sofa"],
    [/fridge|freezer|appliance|washing/, "fridge"],
    [/kitchen|cook|pot|utensil/, "kitchen"],
    [/bed|mattress/, "bed"],
    [/cloth|shirt|dress|fashion|wear/, "shirt"],
    [/shoe|sneaker|sandal/, "shoe"],
    [/bag|handbag|luggage/, "bag"],
    [/beauty|salon|barber|hair|nail/, "scissors"],
    [/clean|laundry|wash/, "sparkles"],
    [/repair|fix|mechanic/, "wrench"],
    [/plumb|pipe|water/, "plumbing"],
    [/electric|wiring|socket/, "plug"],
    [/carpent|wood|furniture\b/, "ruler"],
    [/build|mason|construction|fundi/, "helmet"],
    [/tutor|lesson|teach|school|education/, "cap"],
    [/transport|delivery|courier|moving/, "truck"],
    [/event|catering|party|wedding/, "party"],
    [/pet|dog|cat/, "paw"],
    [/gym|fitness|sport/, "dumbbell"],
    [/baby|kid|child|toy/, "baby"],
    [/food|fruit|vegetable|grocer/, "food"],
    [/other|misc/, "shapes"],
  ];
  for (const [pattern, key] of rules) {
    if (pattern.test(text)) return key;
  }
  return "tag";
}
