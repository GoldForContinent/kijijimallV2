export interface RiderProfile {
  id: number;
  name: string;
  phone: string;
  zoneId: number;
  zoneName: string;
  isActive: boolean;
  jobsCount: number;
  latitude?: string | null;
  longitude?: string | null;
  locationUpdatedAt?: string | null;
}

export interface RItem {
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

export interface RJob {
  id: number;
  orderNo: string;
  storeId: number;
  flowType: string;
  status: string;
  customerName: string;
  customerPhone: string;
  address: string;
  dropOffLat?: string | null;
  dropOffLng?: string | null;
  notes: string;
  items: RItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  deliveryOtp?: string;
  statusLog?: { status: string; at: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface RPool {
  id: number;
  orderNo: string;
  storeId: number;
  flowType: string;
  status: string;
  customerName: string;
  customerPhone: string;
  address: string;
  dropOffLat?: string | null;
  dropOffLng?: string | null;
  notes: string;
  items: RItem[];
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
}

export interface RData {
  rider: RiderProfile;
  jobs: RJob[];
  pool: RPool[];
  stores: Record<number, { name: string; slug: string; phone: string }>;
  stats: { active: number; delivering: number; completedToday: number; codDue: number };
}
