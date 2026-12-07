import type { CartItem, Coupon, CurrencyCode, Product } from '../types/commerce';

export const DEFAULT_USD_TO_INR = 84.5;
export const FREE_SHIPPING_THRESHOLD_INR = 4999;
export const INDIA_STANDARD_SHIPPING_INR = 199;
export const INTL_FREE_SHIPPING_THRESHOLD_USD = 180;
export const INTL_STANDARD_SHIPPING_USD = 24;
export const COD_MAX_ORDER_INR = 50000;

export const SUPPORTED_COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'United Arab Emirates',
  'Singapore',
  'Canada',
  'Australia',
  'Germany',
  'France',
  'Japan',
] as const;

export function detectDefaultCurrency(
  serverCountryCode: string | null | undefined,
  timeZone?: string | null
): CurrencyCode {
  if (serverCountryCode) {
    return serverCountryCode.toUpperCase() === 'IN' ? 'INR' : 'USD';
  }
  const tz = (timeZone || '').toLowerCase();
  if (tz.includes('kolkata') || tz.includes('calcutta') || tz === 'asia/india') {
    return 'INR';
  }
  return 'USD';
}

export function convertFromINR(
  amountINR: number,
  currency: CurrencyCode,
  usdToInr: number = DEFAULT_USD_TO_INR
): number {
  if (!Number.isFinite(amountINR) || amountINR < 0) return 0;
  if (currency === 'INR') {
    return Math.round(amountINR);
  }
  const safeRate = usdToInr > 1 ? usdToInr : DEFAULT_USD_TO_INR;
  return Math.round((amountINR / safeRate) * 100) / 100;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Math.round(safe));
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatPriceFromINR(
  amountINR: number,
  currency: CurrencyCode,
  usdToInr: number = DEFAULT_USD_TO_INR
): string {
  return formatCurrency(convertFromINR(amountINR, currency, usdToInr), currency);
}

export function calculateDiscountPercent(originalPrice: number, currentPrice: number): number {
  if (!originalPrice || originalPrice <= currentPrice) return 0;
  return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
}

export interface CouponValidationResult {
  valid: boolean;
  discountAmount: number;
  reason?: string;
}

export function evaluateCoupon(
  coupon: Coupon | null,
  subtotalInCurrency: number,
  currency: CurrencyCode,
  usdToInr: number = DEFAULT_USD_TO_INR,
  nowMs: number = Date.now()
): CouponValidationResult {
  if (!coupon) {
    return { valid: false, discountAmount: 0, reason: 'Coupon code not found.' };
  }
  if (!coupon.active) {
    return { valid: false, discountAmount: 0, reason: 'This coupon is currently inactive.' };
  }
  if (coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discountAmount: 0, reason: 'This coupon has reached its redemption limit.' };
  }
  if (coupon.expiresAt) {
    const expMs = Date.parse(coupon.expiresAt);
    if (!Number.isNaN(expMs) && expMs < nowMs) {
      return { valid: false, discountAmount: 0, reason: 'This coupon has expired.' };
    }
  }
  const minRequired = currency === 'INR' ? coupon.minOrderINR : coupon.minOrderUSD;
  if (subtotalInCurrency < minRequired) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimum order of ${formatCurrency(minRequired, currency)} required.`,
    };
  }

  let discountAmount = 0;
  if (coupon.discountType === 'percentage') {
    discountAmount = (subtotalInCurrency * Math.min(coupon.discountValue, 90)) / 100;
  } else {
    const fixedInCurrency =
      currency === 'INR'
        ? coupon.discountValue
        : convertFromINR(coupon.discountValue, 'USD', usdToInr);
    discountAmount = Math.min(fixedInCurrency, subtotalInCurrency);
  }

  const rounded = currency === 'INR' ? Math.round(discountAmount) : Math.round(discountAmount * 100) / 100;
  return { valid: true, discountAmount: rounded };
}

export interface CartTotals {
  subtotal: number;
  subtotalINR: number;
  discount: number;
  shippingFee: number;
  total: number;
  totalINR: number;
  codEligible: boolean;
  freeShippingRemaining: number;
}

export function calculateCartTotals(
  items: CartItem[],
  currency: CurrencyCode,
  usdToInr: number = DEFAULT_USD_TO_INR,
  country: string = 'India',
  coupon: Coupon | null = null
): CartTotals {
  const subtotalINR = items.reduce((sum, item) => sum + item.priceINR * item.quantity, 0);
  const subtotal = items.reduce(
    (sum, item) => sum + convertFromINR(item.priceINR, currency, usdToInr) * item.quantity,
    0
  );
  const normalizedSubtotal = currency === 'INR' ? Math.round(subtotal) : Math.round(subtotal * 100) / 100;

  const couponEval = coupon
    ? evaluateCoupon(coupon, normalizedSubtotal, currency, usdToInr)
    : { valid: false, discountAmount: 0 };
  const discount = couponEval.valid ? couponEval.discountAmount : 0;
  const afterDiscount = Math.max(0, normalizedSubtotal - discount);

  const isIndia = country.trim().toLowerCase() === 'india';
  let shippingFee = 0;
  let freeShippingRemaining = 0;

  if (items.length > 0) {
    if (isIndia) {
      const threshold =
        currency === 'INR'
          ? FREE_SHIPPING_THRESHOLD_INR
          : convertFromINR(FREE_SHIPPING_THRESHOLD_INR, 'USD', usdToInr);
      const standardFee =
        currency === 'INR'
          ? INDIA_STANDARD_SHIPPING_INR
          : convertFromINR(INDIA_STANDARD_SHIPPING_INR, 'USD', usdToInr);
      if (afterDiscount >= threshold) {
        shippingFee = 0;
      } else {
        shippingFee = standardFee;
        freeShippingRemaining = Math.max(0, threshold - afterDiscount);
      }
    } else {
      const threshold =
        currency === 'USD'
          ? INTL_FREE_SHIPPING_THRESHOLD_USD
          : Math.round(INTL_FREE_SHIPPING_THRESHOLD_USD * usdToInr);
      const standardFee =
        currency === 'USD'
          ? INTL_STANDARD_SHIPPING_USD
          : Math.round(INTL_STANDARD_SHIPPING_USD * usdToInr);
      if (afterDiscount >= threshold) {
        shippingFee = 0;
      } else {
        shippingFee = standardFee;
        freeShippingRemaining = Math.max(0, threshold - afterDiscount);
      }
    }
  }

  const totalRaw = afterDiscount + shippingFee;
  const total = currency === 'INR' ? Math.round(totalRaw) : Math.round(totalRaw * 100) / 100;
  const totalINR = currency === 'INR' ? total : Math.round(total * usdToInr);
  const codEligible = isIndia && items.length > 0 && totalINR <= COD_MAX_ORDER_INR;

  return {
    subtotal: normalizedSubtotal,
    subtotalINR: Math.round(subtotalINR),
    discount,
    shippingFee,
    total,
    totalINR,
    codEligible,
    freeShippingRemaining:
      currency === 'INR'
        ? Math.round(freeShippingRemaining)
        : Math.round(freeShippingRemaining * 100) / 100,
  };
}

export interface SearchFilterOptions {
  categorySlugOrId?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  currency?: CurrencyCode;
  usdToInr?: number;
  sortBy?: 'relevance' | 'price-asc' | 'price-desc' | 'newest';
  inStockOnly?: boolean;
}

export interface ScoredProduct {
  product: Product;
  score: number;
}

export function searchAndFilterProducts(
  products: Product[],
  rawQuery: string,
  options: SearchFilterOptions = {}
): Product[] {
  const query = rawQuery.trim().toLowerCase();
  const tokens = query ? query.split(/\s+/).filter(Boolean) : [];
  const currency = options.currency || 'INR';
  const usdToInr = options.usdToInr || DEFAULT_USD_TO_INR;

  const scored: ScoredProduct[] = [];

  for (const product of products) {
    // Category filter (supports 'all', categoryId, slug, or special collections)
    if (options.categorySlugOrId && options.categorySlugOrId !== 'all') {
      const target = options.categorySlugOrId.toLowerCase();
      if (target === 'trending-products' || target === 'trending') {
        if (!product.trending) continue;
      } else if (target === 'best-sellers' || target === 'bestsellers') {
        if (!product.bestSeller) continue;
      } else if (target === 'new-arrivals') {
        if (!product.newArrival) continue;
      } else if (target === 'special-deals') {
        if (!product.specialDeal) continue;
      } else {
        const matchesId = product.categoryId.toLowerCase() === target;
        const matchesName = slugify(product.categoryName) === target;
        if (!matchesId && !matchesName) continue;
      }
    }

    if (options.inStockOnly && product.stock <= 0) {
      continue;
    }

    const activePrice = convertFromINR(product.priceINR, currency, usdToInr);
    if (typeof options.minPrice === 'number' && Number.isFinite(options.minPrice) && activePrice < options.minPrice) {
      continue;
    }
    if (typeof options.maxPrice === 'number' && Number.isFinite(options.maxPrice) && activePrice > options.maxPrice) {
      continue;
    }

    if (tokens.length === 0) {
      scored.push({ product, score: product.featured ? 10 : 5 });
      continue;
    }

    const nameLower = product.name.toLowerCase();
    const catLower = product.categoryName.toLowerCase();
    const shortLower = product.shortDescription.toLowerCase();
    const descLower = product.description.toLowerCase();
    const skuLower = product.sku.toLowerCase();
    const colorsLower = product.colors.join(' ').toLowerCase();

    let score = 0;
    let allTokensMatched = true;

    for (const token of tokens) {
      let tokenScore = 0;
      if (nameLower === token) tokenScore += 120;
      else if (nameLower.startsWith(token)) tokenScore += 80;
      else if (nameLower.includes(token)) tokenScore += 55;

      if (catLower.includes(token)) tokenScore += 35;
      if (skuLower.includes(token)) tokenScore += 40;
      if (colorsLower.includes(token)) tokenScore += 20;
      if (shortLower.includes(token)) tokenScore += 18;
      if (descLower.includes(token)) tokenScore += 10;

      if (tokenScore === 0) {
        allTokensMatched = false;
        break;
      }
      score += tokenScore;
    }

    if (allTokensMatched && score > 0) {
      if (product.bestSeller) score += 5;
      if (product.trending) score += 3;
      scored.push({ product, score });
    }
  }

  const sortBy = options.sortBy || 'relevance';
  scored.sort((a, b) => {
    if (sortBy === 'price-asc') return a.product.priceINR - b.product.priceINR;
    if (sortBy === 'price-desc') return b.product.priceINR - a.product.priceINR;
    if (sortBy === 'newest') {
      return (b.product.createdAt || '').localeCompare(a.product.createdAt || '');
    }
    if (b.score !== a.score) return b.score - a.score;
    return a.product.name.localeCompare(b.product.name);
  });

  return scored.map((entry) => entry.product);
}

export interface SupplierProfitResult {
  netProfitINR: number;
  marginPercent: number;
  totalSupplierCostINR: number;
}

export function calculateSupplierProfit(
  sellingPriceINR: number,
  supplierCostINR: number,
  supplierShippingINR: number
): SupplierProfitResult {
  const totalSupplierCostINR = Math.max(0, supplierCostINR) + Math.max(0, supplierShippingINR);
  const netProfitINR = Math.round((sellingPriceINR - totalSupplierCostINR) * 100) / 100;
  const marginPercent =
    sellingPriceINR > 0 ? Math.round((netProfitINR / sellingPriceINR) * 1000) / 10 : 0;
  return { netProfitINR, marginPercent, totalSupplierCostINR };
}

export interface CheckoutFormInput {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof CheckoutFormInput, string>>;
}

export function validateCheckoutForm(input: CheckoutFormInput): CheckoutValidationResult {
  const errors: Partial<Record<keyof CheckoutFormInput, string>> = {};
  if (input.customerName.trim().length < 2) {
    errors.customerName = 'Please enter your full name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.customerEmail.trim())) {
    errors.customerEmail = 'Please enter a valid email address.';
  }
  const phoneDigits = input.customerPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15) {
    errors.customerPhone = 'Please enter a valid mobile number (7–15 digits).';
  }
  if (input.line1.trim().length < 4) {
    errors.line1 = 'Please enter your complete street address.';
  }
  if (input.city.trim().length < 2) {
    errors.city = 'City is required.';
  }
  if (input.state.trim().length < 2) {
    errors.state = 'State or province is required.';
  }
  if (input.postalCode.trim().length < 3) {
    errors.postalCode = 'Postal / PIN code is required.';
  }
  if (input.country.trim().length < 2) {
    errors.country = 'Please select a shipping country.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const randomPart = Math.random().toString(36).substring(2, 7).toUpperCase();
  const timePart = Date.now().toString(36).slice(-3).toUpperCase();
  return `NXR-${year}-${timePart}${randomPart}`;
}

export function normalizeContactForHash(contact: string): string {
  const trimmed = contact.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  return trimmed.replace(/\D/g, '');
}

export async function sha256Hex(value: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(value);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashOrderContact(orderNumber: string, contact: string): Promise<string> {
  return sha256Hex(`${orderNumber.trim().toUpperCase()}:${normalizeContactForHash(contact)}`);
}

export function playOrderAlertChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66]; // Warm D5 -> A5 -> D6 triad chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.11);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.11 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.11);
      osc.stop(ctx.currentTime + idx * 0.11 + 0.45);
    });
  } catch {
    // Ignore autoplay restriction errors silently
  }
}
