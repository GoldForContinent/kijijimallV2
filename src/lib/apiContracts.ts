/**
 * Shared API/request-response contracts (D1.1).
 * Keep runtime behavior unchanged; prefer compile-time alignment across routes and consumers.
 */

export type ApiErrorResponse = { ok: false; error: string };
export type ApiOkResponse<T extends Record<string, unknown> = Record<string, unknown>> = { ok: true } & T;

export interface SessionUser {
  id: number;
  name?: string;
  phone?: string;
  email?: string | null;
  role: string;
}

export interface SessionStatusData {
  userId: number;
  role: string;
  remember: boolean;
  inactivityMs: number;
  mustChangePassword?: boolean;
}

export type SessionStatusSuccess = ApiOkResponse<{ data: SessionStatusData }>;
export type SessionStatusResponse = SessionStatusSuccess | ApiErrorResponse;

// ---- Admin (shared with admin UI consumers) ----
export interface AdminStore {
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
  dealWeight: number;
  isOpen: boolean;
  ownerId?: number | null;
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

export interface AdminHousing {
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
  landlordUserId?: number | null;
  status: "pending" | "verified" | "rejected";
  isActive?: boolean;
  createdAt: string;
}

export interface AdminViewingRequest {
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

export interface AdminKitchenOrder {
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

export interface AdminOrderItem {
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
}

export interface AdminOrder {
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
  items: AdminOrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  customerMarkedPaidAt?: string | null;
  vendorConfirmedPaidAt?: string | null;
  platformFeeAccruedAt?: string | null;
  deliveryOtp?: string;
  statusLog: { status: string; at: string; note?: string }[];
  riderId?: number | null;
  riderName?: string | null;
  riderPhone?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminStoreChangeRequest {
  id: number;
  storeId: number;
  storeName: string;
  storeSlug: string;
  businessTypeId: number | null;
  requestedByUserId: number | null;
  requestedByName: string;
  requestedByPhone: string;
  status: "pending" | "approved" | "rejected";
  payload: {
    name?: string;
    tagline?: string;
    description?: string;
    cover?: string;
    phone?: string;
    deliveryFee?: number;
    minOrder?: number;
    prepMinutes?: number;
    zoneId?: number;
  };
  notes: string | null;
  reviewedBy: number | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface AdminPickupTask {
  id: number;
  jobType: "vendor_pickup";
  zoneId: number;
  zoneName: string;
  status: string;
  vendorName: string;
  vendorPhone: string;
  pickupAddress: string;
  expectedDate: string;
  expectedWindow: string;
  itemSummary: string;
  storeId: number | null;
  storeName: string | null;
  notes: string | null;
  riderId: number | null;
  riderName: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminVendorFeeSummary {
  vendorId: number;
  storeId: number | null;
  storeName: string | null;
  outstandingCount: number;
  outstandingFeesKes: number;
  accruedCount: number;
  remittedCount: number;
}

export interface AdminVendorFeeRecord {
  id: number;
  orderId: number;
  orderNo: string;
  vendorId: number | null;
  storeId: number | null;
  storeName: string | null;
  feeAmount: number;
  currency: string;
  status: "accrued" | "remitted" | "void";
  accruedAt: string;
  remittedAt: string | null;
  remittanceReference: string | null;
  notes: string | null;
  agreementVersionId: number | null;
}

export interface AdminAgreementVersion {
  id: number;
  version: string;
  title: string;
  body: string;
  effectiveFrom: string;
  isActive: boolean;
  isDraft: boolean;
  createdAt: string;
}

export interface AdminUser {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  role: string;
  status: "active" | "suspended" | "deactivated";
  hasPassword: boolean;
  isDemo: boolean;
  createdAt: string;
  suspendedAt: string | null;
  suspendedReason: string | null;
  forcePasswordReset: boolean;
}

// ---- Vendor (key dashboard-facing contracts) ----
export interface VendorStoreInfo {
  id: number;
  name: string;
  slug: string;
  flowType: string;
  isOpen: boolean;
  prepMinutes: number;
  phone?: string;
  tagline?: string;
  description?: string;
  cover?: string;
  deliveryFee?: number;
  minOrder?: number;
  zoneId?: number;
}

export interface VendorOrderItem {
  productId?: number;
  name: string;
  qty: number;
  price?: number;
  options?: string;
}

export interface VendorOrder {
  id: number;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes?: string;
  items: VendorOrderItem[];
  itemCount?: number;
  subtotal?: number;
  deliveryFee?: number;
  total: number;
  status: string;
  paymentStatus?: string;
  paymentMethod?: string;
  customerMarkedPaidAt?: string | null;
  vendorConfirmedPaidAt?: string | null;
  flowType?: string;
  createdAt: string;
  updatedAt?: string;
}

// ---- Orders (checkout/payment-claim facing) ----
export interface CheckoutRequest {
  items: Array<{ productId: number; dealId?: number; qty: number; options?: string; storeSlug: string; storeName: string }>;
  customerName: string;
  customerPhone: string;
  address: string;
  notes?: string;
  dropOffLat?: string | null;
  dropOffLng?: string | null;
  paymentMethod: "mpesa" | "bank" | "cod";
  paymentReference?: string;
  payOnDelivery?: boolean;
}

export interface CheckoutResponse {
  ok: true;
  orderId: number;
  orderNo: string;
  total: number;
  token: string;
  customerPhone: string;
  storeName: string;
}

export interface PaymentClaimRequest {
  orderId?: number;
  orderNo?: string;
  token?: string;
  phone?: string;
  action: "customer_paid" | "vendor_confirm_paid";
}
