export type CurrencyCode = 'INR' | 'USD';

export type OrderStatus =
  | 'Pending'
  | 'Order Placed'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export const ADMIN_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export type PaymentMethod = 'RAZORPAY' | 'STRIPE' | 'COD';
export type PaymentStatus = 'pending' | 'verified' | 'failed' | 'refunded';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  featured: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription: string;
  categoryId: string;
  categoryName: string;
  originalPriceINR: number;
  priceINR: number;
  originalPriceUSD: number;
  priceUSD: number;
  images: string[];
  sizes: string[];
  colors: string[];
  stock: number;
  sku: string;
  featured: boolean;
  trending: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  specialDeal: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductSupplierLink {
  productId: string;
  supplierId: string;
  supplierName: string;
  supplierProductId: string;
  supplierCostINR: number;
  supplierShippingINR: number;
  updatedAt?: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone: string;
  role: 'customer' | 'admin';
  addresses: SavedAddress[];
  wishlist: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  productId: string;
  slug: string;
  name: string;
  image: string;
  priceINR: number;
  originalPriceINR: number;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
  stock: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  sku?: string;
  image: string;
  selectedSize: string;
  selectedColor: string;
  quantity: number;
  unitPrice: number;
  unitPriceINR: number;
}

export interface ShippingAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: ShippingAddress;
  country: string;
  currency: CurrencyCode;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode: string;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  status: OrderStatus;
  supplierId: string;
  supplierName: string;
  supplierOrderRef?: string;
  supplierOrderStatus: string;
  supplierTrackingNumber: string;
  supplierTotalCost: number;
  estimatedProfit: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTrackingRecord {
  orderNumber: string;
  userId: string;
  emailHash: string;
  phoneHash: string;
  status: OrderStatus;
  supplierTrackingNumber: string;
  country: string;
  currency: CurrencyCode;
  total: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderINR: number;
  minOrderUSD: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  country: string;
  website: string;
  leadTimeDays: number;
  notes: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoreSettings {
  id: string;
  storeName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  businessAddress: string;
  defaultCurrency: CurrencyCode;
  fallbackUsdToInr: number;
  autoDetectCurrency: boolean;
  freeShippingThresholdINR: number;
  indiaShippingFeeINR: number;
  intlFreeShippingThresholdUSD: number;
  intlShippingFeeUSD: number;
  codEnabled: boolean;
  codMaxOrderINR: number;
  lowStockThreshold: number;
  taxEnabled: boolean;
  indiaGstPercent: number;
  intlTaxPercent: number;
  taxInclusivePricing: boolean;
  returnWindowDays: number;
  refundProcessingDays: number;
  returnPolicySummary: string;
  updatedAt?: string;
}

export type AdminNotificationType = 'new_order' | 'status_change' | 'low_stock' | 'system';

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  orderNumber: string;
  read: boolean;
  createdAt: string;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  grantedAt: string;
}

export interface PaymentGatewayConfig {
  razorpay: {
    configured: boolean;
    keyId: string | null;
    requiredEnvVars: string[];
  };
  stripe: {
    configured: boolean;
    requiredEnvVars: string[];
  };
  cod: {
    enabled: boolean;
    eligibleCountry: string;
    maxOrderINR: number;
  };
}
