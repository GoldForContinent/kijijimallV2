
export interface AStore {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  cover: string;
  phone: string;
  isVerified: boolean;
  status: "pending" | "approved" | "rejected";
  badge: string;
  businessTypeId: number;
  typeName: string;
  flowType: string;
  zoneId: number;
  zoneName: string;
  deliveryFee: number;
  minOrder: number;
  prepMinutes: number;
  rating: number;
  reviewCount: number;
  isOpen: boolean;
  ownerName: string;
  ownerPhone: string;
  createdAt: string;
  monetization?: {
    plan: string;
    markupPercent: number;
    markupFloorKes: number;
    markupCapKes: number;
    commissionPercent: number;
    subscriptionKes: number;
    subscriptionItemLimit: number;
    bookingFeeKes: number;
    planActiveFrom: string | null;
    planActiveUntil: string | null;
    planNotes: string;
  };
}

export interface AHousing {
  id: number;
  title: string;
  description: string;
  image: string;
  photos: { id: number; image: string; caption: string }[];
  rent: number;
  deposit: number;
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  address: string;
  zoneId: number;
  zoneName: string;
  landlordName: string;
  landlordPhone: string;
  status: "pending" | "verified" | "rejected";
  createdAt: string;
}

export interface AViewingRequest {
  id: number;
  housingId: number;
  housingTitle: string;
  landlordName: string;
  landlordPhone: string;
  address: string;
  rent: number;
  name: string;
  phone: string;
  preferredDate: string;
  message: string;
  status: string;
  createdAt: string;
}

export interface AKitchenOrder {
  id: number;
  orderNo: string;
  storeId: number;
  storeName: string;
  storeIsOpen: boolean;
  customerName: string;
  customerPhone: string;
  items: { name: string; qty: number; options?: string }[];
  total: number;
  status: string;
  prepMinutes: number;
  elapsedMinutes: number;
  isDelayed: boolean;
  delayedMinutes: number;
  createdAt: string;
}

export interface AOrder {
  id: number;
  orderNo: string;
  zoneId: number;
  zoneName: string;
  storeId: number;
  storeName: string;
  flowType: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes: string;
  items: {
    productId: number;
    dealId?: number;
    name: string;
    image?: string;
    price: number;
    qty: number;
    options?: string;
    storeId: number;
    storeSlug: string;
    storeName: string;
  }[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  deliveryOtp: string;
  riderId: number | null;
  riderName: string;
  riderPhone: string;
  statusLog: { status: string; at: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface AConsultation {
  id: number;
  storeId: number;
  storeName: string;
  ref: string;
  kind: "consult" | "prescription";
  customerName: string;
  customerPhone: string;
  symptoms: string;
  prescriptionImage: string;
  status: "pending" | "approved" | "rejected" | "dispensed";
  pharmacistNote: string;
  items: unknown[];
  orderId: number | null;
  createdAt: string;
}

export interface AListing {
  id: number;
  title: string;
  description: string;
  price: number;
  kind: "item" | "service";
  category: string;
  condition: string;
  image: string;
  rateNote: string;
  zoneId: number;
  zoneName: string;
  sellerName: string;
  sellerPhone: string;
  sellerUserId: number | null;
  sellerNameFromAccount: string;
  sellerPhoneFromAccount: string;
  isNegotiable: boolean;
  isActive: boolean;
  isSold: boolean;
  createdAt: string;
}

export interface ARider {
  id: number;
  name: string;
  phone: string;
  zoneId: number;
  zoneName: string;
  isActive: boolean;
  jobsCount: number;
  activeJobs: number;
  completedJobs: number;
  codCollected: number;
  codSettled: number;
  codDue: number;
  userId?: number | null;
}

export interface AFinance {
  commissionRate: number;
  gmv: number;
  deliveryFees: number;
  platformCommission: number;
  vendorNet: number;
  mpesaTotal: number;
  codTotal: number;
  storeLedger: {
    storeId: number;
    storeName: string;
    flowType: string;
    orderCount: number;
    grossSales: number;
    commission: number;
    netPayout: number;
    payoutStatus: string;
  }[];
}

export interface AData {
  stats: {
    stores: number;
    pending: number;
    pendingStores: number;
    pendingHouses: number;
    pendingConsults: number;
    pendingViewings: number;
    delayedKitchenOrders: number;
    activeOrders: number;
    orders: number;
    revenue: number;
    listings: number;
    houses: number;
    riders: number;
  };
  settings: {
    siteName: string;
    tagline: string;
    whatsapp: string;
    primary: string;
    accent: string;
    radius: string;
    commission: number;
    mpesaTill: string;
    footerNote: string;
  };
  banners: {
    id: number;
    title: string;
    subtitle: string;
    ctaText: string;
    ctaLink: string;
    image: string;
    isActive: boolean;
    endsAt: string;
  }[];
  sections: { key: string; label: string; isEnabled: boolean; sortOrder: number }[];
  stores: AStore[];
  pendingStores: { id: number; name: string; tagline: string; phone: string; typeName: string; flowType?: string; createdAt: string }[];
  housing: AHousing[];
  pendingHouses: { id: number; title: string; rent: number; landlordName: string; landlordPhone: string; address: string; createdAt: string }[];
  viewingRequests: AViewingRequest[];
  kitchenOrders: AKitchenOrder[];
  deals: { id: number; productName: string; storeName: string; price: number; stockLimit: number; sold: number; isFeatured: boolean; endsAt: string }[];
  orders: AOrder[];
  consultations: AConsultation[];
  listings: AListing[];
  riders: ARider[];
  finance: AFinance;
  types: { id: number; name: string; slug: string; flowType: string; isActive: boolean; count: number; starters: string[] }[];
  zones: { id: number; name: string; slug: string; isActive: boolean; storeCount: number }[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  auditLogs: Array<{ at: string; actor: string; action: string; target: string; targetId: number | null; meta: Record<string, unknown> }>;
}

interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  blurb: string;
  badge?: (d: AData) => number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}


interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  blurb: string;
  badge?: (d: AData) => number;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

