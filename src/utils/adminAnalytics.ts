import type {
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  StoreSettings,
  UserProfile,
} from '../types/commerce';
import {
  COD_MAX_ORDER_INR,
  DEFAULT_USD_TO_INR,
  FREE_SHIPPING_THRESHOLD_INR,
  INDIA_STANDARD_SHIPPING_INR,
  INTL_FREE_SHIPPING_THRESHOLD_USD,
  INTL_STANDARD_SHIPPING_USD,
} from './commerce';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  id: 'main',
  storeName: 'NEXORA',
  tagline: 'Discover More. Live Better.',
  supportEmail: 'concierge@nexora.store',
  supportPhone: '+91 98000 00000',
  businessAddress: 'Level 8, One Horizon Tower, Mumbai, Maharashtra 400051, India',
  defaultCurrency: 'INR',
  fallbackUsdToInr: DEFAULT_USD_TO_INR,
  autoDetectCurrency: true,
  freeShippingThresholdINR: FREE_SHIPPING_THRESHOLD_INR,
  indiaShippingFeeINR: INDIA_STANDARD_SHIPPING_INR,
  intlFreeShippingThresholdUSD: INTL_FREE_SHIPPING_THRESHOLD_USD,
  intlShippingFeeUSD: INTL_STANDARD_SHIPPING_USD,
  codEnabled: true,
  codMaxOrderINR: COD_MAX_ORDER_INR,
  lowStockThreshold: 10,
  taxEnabled: true,
  indiaGstPercent: 18,
  intlTaxPercent: 0,
  taxInclusivePricing: true,
  returnWindowDays: 14,
  refundProcessingDays: 5,
  returnPolicySummary:
    'Unused items in original packaging may be returned within 14 days of delivery. Approved refunds are processed back to the original payment method within 5 business days.',
};

export interface DailySalesPoint {
  date: string;
  revenueINR: number;
  orders: number;
}

export interface StatusBreakdownPoint {
  status: string;
  count: number;
}

export interface BestSellingProductRow {
  productId: string;
  name: string;
  image: string;
  unitsSold: number;
  revenueINR: number;
  ordersCount: number;
}

export interface AdminOverviewMetrics {
  totalRevenueINR: number;
  totalRevenueUSD: number;
  estimatedProfitINR: number;
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalCustomers: number;
  totalProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  averageOrderValueINR: number;
  salesSeries: DailySalesPoint[];
  statusBreakdown: StatusBreakdownPoint[];
  bestSellingProducts: BestSellingProductRow[];
}

export function isPendingOrderStatus(status: OrderStatus): boolean {
  return (
    status === 'Pending' ||
    status === 'Order Placed' ||
    status === 'Confirmed' ||
    status === 'Processing' ||
    status === 'Shipped' ||
    status === 'Out for Delivery'
  );
}

export function computeAdminOverviewMetrics(
  orders: Order[],
  products: Product[],
  customers: UserProfile[],
  usdToInr: number = DEFAULT_USD_TO_INR,
  lowStockThreshold: number = 10
): AdminOverviewMetrics {
  const safeRate = usdToInr > 1 ? usdToInr : DEFAULT_USD_TO_INR;
  const activeOrders = orders.filter((o) => o.status !== 'Cancelled');

  let totalRevenueINR = 0;
  let estimatedProfitINR = 0;
  let pendingOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;

  const byDate = new Map<string, DailySalesPoint>();
  const statusMap = new Map<string, number>([
    ['Pending', 0],
    ['Confirmed', 0],
    ['Processing', 0],
    ['Shipped', 0],
    ['Out for Delivery', 0],
    ['Delivered', 0],
    ['Cancelled', 0],
  ]);

  const productSales = new Map<string, BestSellingProductRow & { orderIds: Set<string> }>();

  for (const o of orders) {
    const bucketKey = o.status === 'Order Placed' ? 'Pending' : o.status;
    statusMap.set(bucketKey, (statusMap.get(bucketKey) || 0) + 1);

    if (o.status === 'Delivered') {
      deliveredOrders += 1;
    } else if (o.status === 'Cancelled') {
      cancelledOrders += 1;
    } else if (isPendingOrderStatus(o.status)) {
      pendingOrders += 1;
    }

    if (o.status === 'Cancelled') continue;

    const orderRevenueINR = o.currency === 'INR' ? o.total : o.total * safeRate;
    const orderProfitINR = o.currency === 'INR' ? o.estimatedProfit : o.estimatedProfit * safeRate;
    totalRevenueINR += orderRevenueINR;
    estimatedProfitINR += orderProfitINR;

    const day = (o.createdAt || '').slice(0, 10) || 'Unknown';
    const existingDay = byDate.get(day) || { date: day, revenueINR: 0, orders: 0 };
    existingDay.revenueINR += Math.round(orderRevenueINR);
    existingDay.orders += 1;
    byDate.set(day, existingDay);

    for (const item of o.items) {
      const unitInr =
        item.unitPriceINR > 0
          ? item.unitPriceINR
          : o.currency === 'INR'
            ? item.unitPrice
            : item.unitPrice * safeRate;
      const lineRevenueINR = Math.round(unitInr * item.quantity);
      const current = productSales.get(item.productId) || {
        productId: item.productId,
        name: item.name,
        image: item.image || '',
        unitsSold: 0,
        revenueINR: 0,
        ordersCount: 0,
        orderIds: new Set<string>(),
      };
      current.unitsSold += item.quantity;
      current.revenueINR += lineRevenueINR;
      current.orderIds.add(o.id);
      current.ordersCount = current.orderIds.size;
      productSales.set(item.productId, current);
    }
  }

  const roundedRevenueINR = Math.round(totalRevenueINR);
  const totalRevenueUSD = Math.round((roundedRevenueINR / safeRate) * 100) / 100;
  const averageOrderValueINR =
    activeOrders.length > 0 ? Math.round(roundedRevenueINR / activeOrders.length) : 0;

  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= lowStockThreshold).length;
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;

  const salesSeries = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  const statusBreakdown = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));
  const bestSellingProducts: BestSellingProductRow[] = Array.from(productSales.values())
    .map(({ orderIds: _ignored, ...row }) => row)
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueINR - a.revenueINR)
    .slice(0, 8);

  return {
    totalRevenueINR: roundedRevenueINR,
    totalRevenueUSD,
    estimatedProfitINR: Math.round(estimatedProfitINR),
    totalOrders: orders.length,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    totalCustomers: customers.length,
    totalProducts: products.length,
    lowStockCount,
    outOfStockCount,
    averageOrderValueINR,
    salesSeries,
    statusBreakdown,
    bestSellingProducts,
  };
}

export interface OrderFilterCriteria {
  query?: string;
  status?: 'ALL' | OrderStatus;
  paymentStatus?: 'ALL' | PaymentStatus;
}

export function filterAdminOrders(orders: Order[], criteria: OrderFilterCriteria): Order[] {
  const q = (criteria.query || '').trim().toLowerCase();
  return orders.filter((order) => {
    if (criteria.status && criteria.status !== 'ALL') {
      if (criteria.status === 'Pending') {
        if (order.status !== 'Pending' && order.status !== 'Order Placed') return false;
      } else if (order.status !== criteria.status) {
        return false;
      }
    }
    if (criteria.paymentStatus && criteria.paymentStatus !== 'ALL') {
      if (order.paymentStatus !== criteria.paymentStatus) return false;
    }
    if (!q) return true;
    const haystack = [
      order.orderNumber,
      order.customerName,
      order.customerEmail,
      order.customerPhone,
      order.supplierName,
      order.supplierTrackingNumber,
      order.supplierOrderRef || '',
      order.country,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export interface CustomerPurchaseSummary {
  customer: UserProfile;
  orders: Order[];
  orderCount: number;
  totalSpentINR: number;
  lastOrderDate: string | null;
}

export function buildCustomerSummaries(
  customers: UserProfile[],
  orders: Order[],
  usdToInr: number = DEFAULT_USD_TO_INR,
  searchQuery: string = ''
): CustomerPurchaseSummary[] {
  const safeRate = usdToInr > 1 ? usdToInr : DEFAULT_USD_TO_INR;
  const q = searchQuery.trim().toLowerCase();

  return customers
    .filter((c) => {
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    })
    .map((customer) => {
      const custOrders = orders
        .filter((o) => o.userId === customer.uid)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const totalSpentINR = Math.round(
        custOrders
          .filter((o) => o.status !== 'Cancelled')
          .reduce((sum, o) => sum + (o.currency === 'INR' ? o.total : o.total * safeRate), 0)
      );

      return {
        customer,
        orders: custOrders,
        orderCount: custOrders.length,
        totalSpentINR,
        lastOrderDate: custOrders[0]?.createdAt || null,
      };
    })
    .sort((a, b) => b.totalSpentINR - a.totalSpentINR || b.orderCount - a.orderCount);
}

export function sanitizeStoreSettings(input: Partial<StoreSettings>): StoreSettings {
  const merged = { ...DEFAULT_STORE_SETTINGS, ...input };
  const clampNum = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  return {
    id: 'main',
    storeName: String(merged.storeName || 'NEXORA').trim().slice(0, 80) || 'NEXORA',
    tagline: String(merged.tagline || '').trim().slice(0, 160),
    supportEmail: String(merged.supportEmail || '').trim().slice(0, 200),
    supportPhone: String(merged.supportPhone || '').trim().slice(0, 40),
    businessAddress: String(merged.businessAddress || '').trim().slice(0, 300),
    defaultCurrency: merged.defaultCurrency === 'USD' ? 'USD' : 'INR',
    fallbackUsdToInr: clampNum(merged.fallbackUsdToInr, 10, 500, DEFAULT_USD_TO_INR),
    autoDetectCurrency: Boolean(merged.autoDetectCurrency),
    freeShippingThresholdINR: Math.round(clampNum(merged.freeShippingThresholdINR, 0, 500000, 4999)),
    indiaShippingFeeINR: Math.round(clampNum(merged.indiaShippingFeeINR, 0, 50000, 199)),
    intlFreeShippingThresholdUSD: Math.round(clampNum(merged.intlFreeShippingThresholdUSD, 0, 10000, 180)),
    intlShippingFeeUSD: Math.round(clampNum(merged.intlShippingFeeUSD, 0, 1000, 24)),
    codEnabled: Boolean(merged.codEnabled),
    codMaxOrderINR: Math.round(clampNum(merged.codMaxOrderINR, 0, 500000, 50000)),
    lowStockThreshold: Math.round(clampNum(merged.lowStockThreshold, 1, 500, 10)),
    taxEnabled: Boolean(merged.taxEnabled),
    indiaGstPercent: Math.round(clampNum(merged.indiaGstPercent, 0, 50, 18) * 100) / 100,
    intlTaxPercent: Math.round(clampNum(merged.intlTaxPercent, 0, 50, 0) * 100) / 100,
    taxInclusivePricing: Boolean(merged.taxInclusivePricing),
    returnWindowDays: Math.round(clampNum(merged.returnWindowDays, 0, 90, 14)),
    refundProcessingDays: Math.round(clampNum(merged.refundProcessingDays, 1, 30, 5)),
    returnPolicySummary: String(merged.returnPolicySummary || '').trim().slice(0, 1000),
  };
}
