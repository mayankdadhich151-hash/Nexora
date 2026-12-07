import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateSupplierProfit,
  convertFromINR,
  detectDefaultCurrency,
  evaluateCoupon,
  searchAndFilterProducts,
  validateCheckoutForm,
} from './commerce';
import type { CartItem, Coupon, Product } from '../types/commerce';

const sampleProducts: Product[] = [
  {
    id: 'prod-watch',
    name: 'Aurelia Matte Chronograph',
    slug: 'aurelia-matte-chronograph',
    description: 'Brushed obsidian titanium timepiece with champagne gold indices.',
    shortDescription: 'Matte titanium chronograph with Italian leather strap.',
    categoryId: 'fashion-accessories',
    categoryName: 'Fashion & Accessories',
    originalPriceINR: 24999,
    priceINR: 18999,
    originalPriceUSD: 295,
    priceUSD: 225,
    images: ['/img1.jpg'],
    sizes: ['40mm', '42mm'],
    colors: ['Obsidian / Gold'],
    stock: 14,
    sku: 'NXR-WCH-01',
    featured: true,
    trending: true,
    bestSeller: true,
    newArrival: false,
    specialDeal: true,
  },
  {
    id: 'prod-kettle',
    name: 'Atelier Gooseneck Pour-Over Kettle',
    slug: 'atelier-gooseneck-pour-over-kettle',
    description: 'Precision variable-temperature electric coffee kettle in matte black.',
    shortDescription: 'Architectural electric gooseneck kettle with brass handle.',
    categoryId: 'home-kitchen',
    categoryName: 'Home & Kitchen',
    originalPriceINR: 11999,
    priceINR: 8999,
    originalPriceUSD: 142,
    priceUSD: 106,
    images: ['/img2.jpg'],
    sizes: ['900ml'],
    colors: ['Matte Black'],
    stock: 22,
    sku: 'NXR-HOM-03',
    featured: true,
    trending: false,
    bestSeller: true,
    newArrival: true,
    specialDeal: false,
  },
  {
    id: 'prod-serum',
    name: 'Nocturne Botanical Elixir Serum',
    slug: 'nocturne-botanical-elixir-serum',
    description: 'Cold-pressed botanical night restoration facial oil in smoked amber glass.',
    shortDescription: 'Luxury botanical facial oil for overnight barrier renewal.',
    categoryId: 'beauty-lifestyle',
    categoryName: 'Beauty & Lifestyle',
    originalPriceINR: 4999,
    priceINR: 3999,
    originalPriceUSD: 59,
    priceUSD: 47,
    images: ['/img3.jpg'],
    sizes: ['30ml', '50ml'],
    colors: ['Smoked Amber'],
    stock: 0,
    sku: 'NXR-BTY-04',
    featured: false,
    trending: true,
    bestSeller: false,
    newArrival: true,
    specialDeal: false,
  },
];

test('detectDefaultCurrency defaults to INR for India geo/timezone and USD internationally', () => {
  assert.equal(detectDefaultCurrency('IN', 'America/New_York'), 'INR');
  assert.equal(detectDefaultCurrency('US', 'Asia/Kolkata'), 'USD');
  assert.equal(detectDefaultCurrency(null, 'Asia/Kolkata'), 'INR');
  assert.equal(detectDefaultCurrency(null, 'Europe/London'), 'USD');
});

test('convertFromINR converts accurately using live FX rate', () => {
  assert.equal(convertFromINR(8500, 'INR', 85), 8500);
  assert.equal(convertFromINR(8500, 'USD', 85), 100);
});

test('searchAndFilterProducts ranks predictive text matches and filters by category and price range', () => {
  const kettleMatches = searchAndFilterProducts(sampleProducts, 'kettle');
  assert.equal(kettleMatches.length, 1);
  assert.equal(kettleMatches[0].id, 'prod-kettle');

  const fashionOnly = searchAndFilterProducts(sampleProducts, '', {
    categorySlugOrId: 'fashion-accessories',
  });
  assert.equal(fashionOnly.length, 1);
  assert.equal(fashionOnly[0].id, 'prod-watch');

  const midPriceInr = searchAndFilterProducts(sampleProducts, '', {
    currency: 'INR',
    minPrice: 5000,
    maxPrice: 15000,
  });
  assert.equal(midPriceInr.length, 1);
  assert.equal(midPriceInr[0].id, 'prod-kettle');

  const priceUsdFilter = searchAndFilterProducts(sampleProducts, '', {
    currency: 'USD',
    usdToInr: 85,
    minPrice: 150,
    maxPrice: 300,
  });
  assert.equal(priceUsdFilter.length, 1);
  assert.equal(priceUsdFilter[0].id, 'prod-watch');
});

test('calculateCartTotals computes free shipping, coupons, and Indian COD eligibility', () => {
  const cart: CartItem[] = [
    {
      productId: 'prod-kettle',
      slug: 'atelier-gooseneck-pour-over-kettle',
      name: 'Atelier Kettle',
      image: '/img2.jpg',
      priceINR: 8999,
      originalPriceINR: 11999,
      selectedSize: '900ml',
      selectedColor: 'Matte Black',
      quantity: 1,
      stock: 22,
    },
  ];
  const coupon: Coupon = {
    id: 'LUXE10',
    code: 'LUXE10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderINR: 5000,
    minOrderUSD: 60,
    maxUses: 100,
    usedCount: 2,
    active: true,
    expiresAt: '2030-12-31',
  };

  const indiaTotals = calculateCartTotals(cart, 'INR', 85, 'India', coupon);
  assert.equal(indiaTotals.subtotal, 8999);
  assert.equal(indiaTotals.discount, 900);
  assert.equal(indiaTotals.shippingFee, 0);
  assert.equal(indiaTotals.total, 8099);
  assert.equal(indiaTotals.codEligible, true);

  const intlTotals = calculateCartTotals(cart, 'USD', 85, 'United States', null);
  assert.equal(intlTotals.codEligible, false);
  assert.equal(intlTotals.shippingFee, 24);
});

test('evaluateCoupon rejects expired or under-minimum coupons', () => {
  const expired: Coupon = {
    id: 'OLD',
    code: 'OLD',
    discountType: 'percentage',
    discountValue: 20,
    minOrderINR: 0,
    minOrderUSD: 0,
    maxUses: 10,
    usedCount: 0,
    active: true,
    expiresAt: '2020-01-01',
  };
  const result = evaluateCoupon(expired, 10000, 'INR', 85, Date.parse('2026-06-01'));
  assert.equal(result.valid, false);
  assert.equal(result.discountAmount, 0);
});

test('calculateSupplierProfit computes net dropshipping profit and margin accurately', () => {
  const res = calculateSupplierProfit(18999, 9200, 650);
  assert.equal(res.totalSupplierCostINR, 9850);
  assert.equal(res.netProfitINR, 9149);
  assert.equal(res.marginPercent, 48.2);
});

test('validateCheckoutForm catches missing required customer fields', () => {
  const bad = validateCheckoutForm({
    customerName: 'A',
    customerEmail: 'invalid-email',
    customerPhone: '123',
    line1: '1',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.customerName);
  assert.ok(bad.errors.customerEmail);
  assert.ok(bad.errors.customerPhone);
  assert.ok(bad.errors.line1);

  const good = validateCheckoutForm({
    customerName: 'Aarav Sharma',
    customerEmail: 'aarav@example.com',
    customerPhone: '+91 9876543210',
    line1: '42 Marine Drive, Nariman Point',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400021',
    country: 'India',
  });
  assert.equal(good.valid, true);
});
