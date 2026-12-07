import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerSummaries,
  computeAdminOverviewMetrics,
  filterAdminOrders,
  sanitizeStoreSettings,
} from './adminAnalytics';
import type { Order, Product, UserProfile } from '../types/commerce';

const mockProducts: Product[] = [
  {
    id: 'p1',
    name: 'Aurelia Chronograph',
    slug: 'aurelia-chronograph',
    description: 'Luxury titanium watch.',
    shortDescription: 'Titanium watch.',
    categoryId: 'fashion',
    categoryName: 'Fashion & Accessories',
    originalPriceINR: 24999,
    priceINR: 18999,
    originalPriceUSD: 295,
    priceUSD: 225,
    images: ['/img1.jpg'],
    sizes: ['42mm'],
    colors: ['Obsidian'],
    stock: 4,
    sku: 'NXR-1',
    featured: true,
    trending: true,
    bestSeller: true,
    newArrival: false,
    specialDeal: false,
  },
  {
    id: 'p2',
    name: 'Atelier Kettle',
    slug: 'atelier-kettle',
    description: 'Gooseneck coffee kettle.',
    shortDescription: 'Gooseneck kettle.',
    categoryId: 'home',
    categoryName: 'Home & Kitchen',
    originalPriceINR: 11999,
    priceINR: 8999,
    originalPriceUSD: 142,
    priceUSD: 106,
    images: ['/img2.jpg'],
    sizes: ['900ml'],
    colors: ['Matte Black'],
    stock: 0,
    sku: 'NXR-2',
    featured: false,
    trending: false,
    bestSeller: false,
    newArrival: true,
    specialDeal: false,
  },
];

const mockCustomers: UserProfile[] = [
  {
    uid: 'u1',
    email: 'ananya@example.com',
    displayName: 'Ananya Verma',
    phone: '+91 9876543210',
    role: 'customer',
    addresses: [],
    wishlist: ['p1'],
  },
  {
    uid: 'u2',
    email: 'daniel@example.com',
    displayName: 'Daniel Reed',
    phone: '+1 4155550199',
    role: 'customer',
    addresses: [],
    wishlist: [],
  },
];

const mockOrders: Order[] = [
  {
    id: 'ord_1',
    orderNumber: 'NXR-2026-A1001',
    userId: 'u1',
    customerName: 'Ananya Verma',
    customerEmail: 'ananya@example.com',
    customerPhone: '+91 9876543210',
    shippingAddress: { line1: '10 MG Road', city: 'Mumbai', state: 'MH', postalCode: '400001' },
    country: 'India',
    currency: 'INR',
    items: [
      {
        productId: 'p1',
        name: 'Aurelia Chronograph',
        image: '/img1.jpg',
        selectedSize: '42mm',
        selectedColor: 'Obsidian',
        quantity: 2,
        unitPrice: 18999,
        unitPriceINR: 18999,
      },
    ],
    subtotal: 37998,
    discount: 0,
    couponCode: '',
    shippingFee: 0,
    total: 37998,
    paymentMethod: 'COD',
    paymentStatus: 'pending',
    paymentReference: '',
    status: 'Order Placed',
    supplierId: 'sup1',
    supplierName: 'Geneva Craft',
    supplierOrderRef: 'SUP-ORD-77',
    supplierOrderStatus: 'Packing',
    supplierTrackingNumber: 'AWB12345',
    supplierTotalCost: 20000,
    estimatedProfit: 17998,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'ord_2',
    orderNumber: 'NXR-2026-B2002',
    userId: 'u2',
    customerName: 'Daniel Reed',
    customerEmail: 'daniel@example.com',
    customerPhone: '+1 4155550199',
    shippingAddress: { line1: '500 Market St', city: 'San Francisco', state: 'CA', postalCode: '94105' },
    country: 'United States',
    currency: 'USD',
    items: [
      {
        productId: 'p2',
        name: 'Atelier Kettle',
        image: '/img2.jpg',
        selectedSize: '900ml',
        selectedColor: 'Matte Black',
        quantity: 1,
        unitPrice: 106,
        unitPriceINR: 8999,
      },
    ],
    subtotal: 106,
    discount: 0,
    couponCode: '',
    shippingFee: 24,
    total: 130,
    paymentMethod: 'STRIPE',
    paymentStatus: 'verified',
    paymentReference: 'pi_123456',
    status: 'Delivered',
    supplierId: '',
    supplierName: '',
    supplierOrderStatus: 'Delivered',
    supplierTrackingNumber: 'DHL9988',
    supplierTotalCost: 50,
    estimatedProfit: 80,
    createdAt: '2026-12-02T12:00:00.000Z',
    updatedAt: '2026-12-02T14:00:00.000Z',
  },
  {
    id: 'ord_3',
    orderNumber: 'NXR-2026-C3003',
    userId: 'u1',
    customerName: 'Ananya Verma',
    customerEmail: 'ananya@example.com',
    customerPhone: '+91 9876543210',
    shippingAddress: { line1: '10 MG Road', city: 'Mumbai', state: 'MH', postalCode: '400001' },
    country: 'India',
    currency: 'INR',
    items: [
      {
        productId: 'p2',
        name: 'Atelier Kettle',
        image: '/img2.jpg',
        selectedSize: '900ml',
        selectedColor: 'Matte Black',
        quantity: 1,
        unitPrice: 8999,
        unitPriceINR: 8999,
      },
    ],
    subtotal: 8999,
    discount: 0,
    couponCode: '',
    shippingFee: 0,
    total: 8999,
    paymentMethod: 'COD',
    paymentStatus: 'pending',
    paymentReference: '',
    status: 'Cancelled',
    supplierId: '',
    supplierName: '',
    supplierOrderStatus: 'Cancelled',
    supplierTrackingNumber: '',
    supplierTotalCost: 0,
    estimatedProfit: 0,
    createdAt: '2026-12-02T15:00:00.000Z',
    updatedAt: '2026-12-02T16:00:00.000Z',
  },
];

test('computeAdminOverviewMetrics computes accurate Firestore-derived KPIs, charts, and best sellers', () => {
  const metrics = computeAdminOverviewMetrics(mockOrders, mockProducts, mockCustomers, 85, 10);

  // Order 1 (37998 INR) + Order 2 (130 * 85 = 11050 INR); Order 3 is cancelled
  assert.equal(metrics.totalRevenueINR, 49048);
  assert.equal(metrics.totalOrders, 3);
  assert.equal(metrics.pendingOrders, 1);
  assert.equal(metrics.deliveredOrders, 1);
  assert.equal(metrics.cancelledOrders, 1);
  assert.equal(metrics.totalCustomers, 2);
  assert.equal(metrics.totalProducts, 2);
  assert.equal(metrics.lowStockCount, 1);
  assert.equal(metrics.outOfStockCount, 1);
  assert.equal(metrics.salesSeries.length, 2);
  assert.equal(metrics.bestSellingProducts[0].productId, 'p1');
  assert.equal(metrics.bestSellingProducts[0].unitsSold, 2);
});

test('filterAdminOrders matches status, payment status, and search queries including Pending alias', () => {
  const pendingMatches = filterAdminOrders(mockOrders, { status: 'Pending' });
  assert.equal(pendingMatches.length, 1);
  assert.equal(pendingMatches[0].id, 'ord_1');

  const verifiedMatches = filterAdminOrders(mockOrders, { paymentStatus: 'verified' });
  assert.equal(verifiedMatches.length, 1);
  assert.equal(verifiedMatches[0].id, 'ord_2');

  const trackingSearch = filterAdminOrders(mockOrders, { query: 'DHL9988' });
  assert.equal(trackingSearch.length, 1);
  assert.equal(trackingSearch[0].orderNumber, 'NXR-2026-B2002');
});

test('buildCustomerSummaries aggregates customer spend excluding cancelled orders and supports search', () => {
  const all = buildCustomerSummaries(mockCustomers, mockOrders, 85);
  assert.equal(all.length, 2);
  assert.equal(all[0].customer.uid, 'u1');
  assert.equal(all[0].orderCount, 2);
  assert.equal(all[0].totalSpentINR, 37998);

  const search = buildCustomerSummaries(mockCustomers, mockOrders, 85, 'daniel');
  assert.equal(search.length, 1);
  assert.equal(search[0].totalSpentINR, 11050);
});

test('sanitizeStoreSettings clamps out-of-range numeric settings safely', () => {
  const clean = sanitizeStoreSettings({
    indiaGstPercent: 250,
    lowStockThreshold: -5,
    returnWindowDays: 999,
    defaultCurrency: 'USD',
  });
  assert.equal(clean.indiaGstPercent, 50);
  assert.equal(clean.lowStockThreshold, 1);
  assert.equal(clean.returnWindowDays, 90);
  assert.equal(clean.defaultCurrency, 'USD');
});
