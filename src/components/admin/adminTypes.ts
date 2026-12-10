import type {
  AdminStore as AStore,
  AdminHousing as AHousing,
  AdminViewingRequest as AViewingRequest,
  AdminKitchenOrder as AKitchenOrder,
  AdminOrder as AOrder,
  AdminStoreChangeRequest as AStoreChangeRequest,
  AdminPickupTask as APickupTask,
  AdminVendorFeeSummary as AVendorFeeSummary,
  AdminVendorFeeRecord as AVendorFeeRecord,
  AdminAgreementVersion as AAgreementVersion,
  AdminUser as AUser,
} from "@/lib/apiContracts";

export type {
  AStore,
  AHousing,
  AViewingRequest,
  AKitchenOrder,
  AOrder,
  AStoreChangeRequest,
  APickupTask,
  AVendorFeeSummary,
  AVendorFeeRecord,
  AAgreementVersion,
  AUser,
};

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

export interface AProduct {
  id: number;
  storeId: number;
  storeName: string;
  name: string;
  category: string;
  price: number;
  image: string;
  isActive: boolean;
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
  boosted: boolean;
  boostExpiresAt: string | null;
  likeCount: number;
  viewCount: number;
  createdAt: string;
}

export interface AMarketplaceCategory {
  id: number;
  parentId: number | null;
  kind: "item" | "service";
  name: string;
  slug: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  attributes: string[];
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
    payOnDeliveryEnabled: boolean;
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
  products: AProduct[];
  listings: AListing[];
  marketplaceCategories: AMarketplaceCategory[];
  riders: ARider[];
  finance: AFinance;
  types: {
    id: number;
    name: string;
    slug: string;
    icon: string;
    group: string;
    flowType: string;
    blurb: string;
    sortOrder: number;
    isActive: boolean;
    count: number;
    starters: string[];
  }[];
  zones: {
    id: number;
    name: string;
    slug: string;
    countyId: number;
    countyName: string;
    isActive: boolean;
    storeCount: number;
  }[];
  counties: { id: number; name: string | null; code: string | null }[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  auditLogs: Array<{ at: string; actor: string; action: string; target: string; targetId: number | null; meta: Record<string, unknown> }>;
}
