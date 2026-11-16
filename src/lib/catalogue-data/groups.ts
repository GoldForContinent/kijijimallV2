import type { BusinessGroup, GroupMeta } from "./types";

export const GROUPS: GroupMeta[] = [
  {
    key: "shop",
    label: "Sell products",
    tagline: "Groceries, hardware, beauty, baby â€” buy by the item and get it delivered.",
    vendorPitch: "A catalogue with cart, checkout and delivery.",
    outcome:
      "You'll get a shop dashboard: list products, set prices, toggle stock, and accept orders that come in with a rider.",
  },
  {
    key: "food",
    label: "Serve food & drinks",
    tagline: "Hot meals, snacks and coffee from kitchens around you.",
    vendorPitch: "A menu with options, prep time and a 'preparing' status.",
    outcome:
      "You'll get a menu dashboard: organise dishes into sections, add choices and add-ons, set prep time, and flip busy mode when the kitchen is slammed.",
  },
  {
    key: "reorder",
    label: "Repeat delivery",
    tagline: "Water, gas, milk and bread â€” one tap and it's on the way again.",
    vendorPitch: "One-tap repeat ordering with delivery windows.",
    outcome:
      "You'll get a repeat-delivery dashboard: publish your refill items, set delivery windows, and see regulars' repeat orders.",
  },
  {
    key: "listing",
    label: "List & connect",
    tagline: "Second-hand, farm produce, livestock â€” deal directly, no middleman.",
    vendorPitch: "Listings and enquiries. Buyers contact you directly.",
    outcome:
      "You'll get a listings dashboard: post items, mark them sold, renew them, and read the enquiries that come in. No cart, no delivery â€” you close the deal yourself.",
  },
  {
    key: "services",
    label: "Offer a service",
    tagline: "Fundis, salons, laundry, tutors, cleaners â€” book a pro near you.",
    vendorPitch: "A service listing with a booking request inbox.",
    outcome:
      "You'll get a services dashboard: describe what you do, set your rates and coverage, and manage booking requests.",
  },
  {
    key: "pharmacy",
    label: "Pharmacy",
    tagline: "Consult a pharmacist, or send your prescription for review.",
    vendorPitch: "A consult inbox, prescription review, and a curated OTC shelf.",
    outcome:
      "You'll get a pharmacy dashboard: answer consultations, review uploaded prescriptions, and manage a curated over-the-counter shelf. Medicines are never sold without review.",
  },
  {
    key: "housing",
    label: "Rent out property",
    tagline: "Vacant houses and apartments, checked before they go live.",
    vendorPitch: "Property listings with viewing requests and verification.",
    outcome:
      "You'll get a property dashboard: list units, receive viewing requests, and track which listings KijijiMall has verified.",
  },
];

export const GROUP_BY_KEY: Record<BusinessGroup, GroupMeta> = GROUPS.reduce(
  (acc, g) => {
    acc[g.key] = g;
    return acc;
  },
  {} as Record<BusinessGroup, GroupMeta>
);
