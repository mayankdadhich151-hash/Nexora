import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import { LAUNCH_CATEGORIES, LAUNCH_PRODUCTS } from '../data/catalogSeed';
import { hashOrderContact } from '../utils/commerce';
import { DEFAULT_STORE_SETTINGS, sanitizeStoreSettings } from '../utils/adminAnalytics';
import type {
  AdminMemberRecord,
  AdminNotification,
  AdminNotificationType,
  Category,
  Coupon,
  Order,
  OrderStatus,
  OrderTrackingRecord,
  Product,
  ProductSupplierLink,
  Review,
  StoreSettings,
  Supplier,
  UserProfile,
} from '../types/commerce';

function tsToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function normalizeCategory(raw: Record<string, unknown>): Category {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    slug: String(raw.slug || ''),
    description: String(raw.description || ''),
    image: String(raw.image || ''),
    featured: Boolean(raw.featured),
    sortOrder: Number(raw.sortOrder || 0),
    createdAt: tsToIso(raw.createdAt),
    updatedAt: tsToIso(raw.updatedAt),
  };
}

function normalizeProduct(raw: Record<string, unknown>): Product {
  return {
    id: String(raw.id || ''),
    name: String(raw.name || ''),
    slug: String(raw.slug || ''),
    description: String(raw.description || ''),
    shortDescription: String(raw.shortDescription || ''),
    categoryId: String(raw.categoryId || ''),
    categoryName: String(raw.categoryName || ''),
    originalPriceINR: Number(raw.originalPriceINR || 0),
    priceINR: Number(raw.priceINR || 0),
    originalPriceUSD: Number(raw.originalPriceUSD || 0),
    priceUSD: Number(raw.priceUSD || 0),
    images: Array.isArray(raw.images) ? raw.images.map(String) : [],
    sizes: Array.isArray(raw.sizes) ? raw.sizes.map(String) : ['One Size'],
    colors: Array.isArray(raw.colors) ? raw.colors.map(String) : ['Obsidian'],
    stock: Number(raw.stock || 0),
    sku: String(raw.sku || ''),
    featured: Boolean(raw.featured),
    trending: Boolean(raw.trending),
    bestSeller: Boolean(raw.bestSeller),
    newArrival: Boolean(raw.newArrival),
    specialDeal: Boolean(raw.specialDeal),
    createdAt: tsToIso(raw.createdAt),
    updatedAt: tsToIso(raw.updatedAt),
  };
}

function normalizeOrder(raw: Record<string, unknown>): Order {
  return {
    id: String(raw.id || ''),
    orderNumber: String(raw.orderNumber || ''),
    userId: String(raw.userId || ''),
    customerName: String(raw.customerName || ''),
    customerEmail: String(raw.customerEmail || ''),
    customerPhone: String(raw.customerPhone || ''),
    shippingAddress: (raw.shippingAddress as Order['shippingAddress']) || {
      line1: '',
      city: '',
      state: '',
      postalCode: '',
    },
    country: String(raw.country || 'India'),
    currency: raw.currency === 'USD' ? 'USD' : 'INR',
    items: Array.isArray(raw.items) ? (raw.items as Order['items']) : [],
    subtotal: Number(raw.subtotal || 0),
    discount: Number(raw.discount || 0),
    couponCode: String(raw.couponCode || ''),
    shippingFee: Number(raw.shippingFee || 0),
    total: Number(raw.total || 0),
    paymentMethod: (raw.paymentMethod as Order['paymentMethod']) || 'COD',
    paymentStatus: (raw.paymentStatus as Order['paymentStatus']) || 'pending',
    paymentReference: String(raw.paymentReference || ''),
    status: (raw.status as OrderStatus) || 'Order Placed',
    supplierId: String(raw.supplierId || ''),
    supplierName: String(raw.supplierName || ''),
    supplierOrderRef: String(raw.supplierOrderRef || ''),
    supplierOrderStatus: String(raw.supplierOrderStatus || 'Unassigned'),
    supplierTrackingNumber: String(raw.supplierTrackingNumber || ''),
    supplierTotalCost: Number(raw.supplierTotalCost || 0),
    estimatedProfit: Number(raw.estimatedProfit || 0),
    createdAt: tsToIso(raw.createdAt),
    updatedAt: tsToIso(raw.updatedAt),
  };
}

// --- CATEGORIES ---
export async function fetchCategories(): Promise<Category[]> {
  try {
    const q = query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeCategory(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }
}

export async function saveCategory(category: Omit<Category, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `categories/${category.id}`;
  const cleanPayload = {
    id: category.id,
    name: category.name.trim().slice(0, 80),
    slug: category.slug.trim().slice(0, 140),
    description: category.description.trim().slice(0, 400),
    image: category.image.trim().slice(0, 500),
    featured: Boolean(category.featured),
    sortOrder: Math.max(0, Math.min(1000, Math.round(category.sortOrder || 0))),
  };
  let opType = isNew ? OperationType.CREATE : OperationType.GET;
  try {
    const ref = doc(db, 'categories', category.id);
    const existingSnap = isNew ? null : await getDoc(ref);
    const shouldCreate = isNew || !existingSnap?.exists();
    opType = shouldCreate ? OperationType.CREATE : OperationType.UPDATE;

    if (shouldCreate) {
      await setDoc(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: cleanPayload.name,
        slug: cleanPayload.slug,
        description: cleanPayload.description,
        image: cleanPayload.image,
        featured: cleanPayload.featured,
        sortOrder: cleanPayload.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, opType, path);
  }
}

export async function deleteCategoryDoc(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

// --- PRODUCTS ---
export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeProduct(d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

function buildProductPayload(product: Omit<Product, 'createdAt' | 'updatedAt'>) {
  const safePriceINR = Math.max(1, Math.min(10000000, Number(product.priceINR) || 1));
  const safeOriginalINR = Math.max(
    safePriceINR,
    Math.min(10000000, Number(product.originalPriceINR) || safePriceINR)
  );
  const safePriceUSD = Math.max(1, Math.min(200000, Number(product.priceUSD) || Math.max(1, Math.round(safePriceINR / 84.5))));
  const safeOriginalUSD = Math.max(
    safePriceUSD,
    Math.min(200000, Number(product.originalPriceUSD) || Math.max(safePriceUSD, Math.round(safeOriginalINR / 84.5)))
  );
  const cleanName = product.name.trim().slice(0, 140);
  const cleanShort = product.shortDescription.trim().slice(0, 300);
  const cleanDesc = product.description.trim().slice(0, 3000);
  const safeSlug = /^[a-z0-9\-]{2,140}$/.test(product.slug)
    ? product.slug
    : product.id.toLowerCase().replace(/[^a-z0-9\-]/g, '-').slice(0, 140);

  return {
    id: product.id,
    name: cleanName.length >= 2 ? cleanName : `${cleanName} Item`.trim(),
    slug: safeSlug.length >= 2 ? safeSlug : `item-${Date.now()}`,
    description: cleanDesc.length >= 10 ? cleanDesc : `${cleanName} curated release by NEXORA.`,
    shortDescription: cleanShort.length >= 5 ? cleanShort : `${cleanName} by NEXORA.`,
    categoryId: product.categoryId,
    categoryName: product.categoryName.trim().slice(0, 80) || 'Fashion & Accessories',
    originalPriceINR: safeOriginalINR,
    priceINR: safePriceINR,
    originalPriceUSD: safeOriginalUSD,
    priceUSD: safePriceUSD,
    images: product.images.filter(Boolean).slice(0, 8),
    sizes: (product.sizes.filter(Boolean).length ? product.sizes.filter(Boolean) : ['One Size']).slice(0, 10),
    colors: (product.colors.filter(Boolean).length ? product.colors.filter(Boolean) : ['Obsidian']).slice(0, 10),
    stock: Math.max(0, Math.min(100000, Math.round(Number(product.stock) || 0))),
    sku: (product.sku.trim().slice(0, 64).length >= 2 ? product.sku.trim().slice(0, 64) : `NXR-${product.id.slice(0, 6).toUpperCase()}`),
    featured: Boolean(product.featured),
    trending: Boolean(product.trending),
    bestSeller: Boolean(product.bestSeller),
    newArrival: Boolean(product.newArrival),
    specialDeal: Boolean(product.specialDeal),
  };
}

export async function saveProduct(product: Omit<Product, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `products/${product.id}`;
  const cleanPayload = buildProductPayload(product);
  let opType = isNew ? OperationType.CREATE : OperationType.GET;
  try {
    const ref = doc(db, 'products', product.id);
    const existingSnap = isNew ? null : await getDoc(ref);
    const shouldCreate = isNew || !existingSnap?.exists();
    opType = shouldCreate ? OperationType.CREATE : OperationType.UPDATE;

    if (shouldCreate) {
      await setDoc(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { id: _ignoredId, ...mutableFields } = cleanPayload;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, opType, path);
  }
}

export async function updateProductStock(
  productOrId: string | Product,
  stock: number
): Promise<void> {
  const productId = typeof productOrId === 'string' ? productOrId : productOrId.id;
  const path = `products/${productId}`;
  const safeStock = Math.max(0, Math.min(100000, Math.round(stock)));
  let opType = OperationType.GET;
  try {
    const ref = doc(db, 'products', productId);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      opType = OperationType.UPDATE;
      await updateDoc(ref, {
        stock: safeStock,
        updatedAt: serverTimestamp(),
      });
    } else {
      const fallback =
        typeof productOrId === 'object'
          ? productOrId
          : LAUNCH_PRODUCTS.find((p) => p.id === productId);
      if (!fallback) {
        throw new Error('Product document does not exist in Firestore yet.');
      }
      opType = OperationType.CREATE;
      const cleanPayload = buildProductPayload({ ...fallback, stock: safeStock });
      await setDoc(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, opType, path);
  }
}

export async function deleteProductDoc(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

// Admin-only one-click Launch Catalog Sync to Cloud Firestore (existence-aware for safe re-sync)
export async function syncLaunchCatalogToFirestore(): Promise<void> {
  try {
    const [existingCatSnaps, existingProdSnaps] = await Promise.all([
      Promise.all(LAUNCH_CATEGORIES.map((cat) => getDoc(doc(db, 'categories', cat.id)))),
      Promise.all(LAUNCH_PRODUCTS.map((prod) => getDoc(doc(db, 'products', prod.id)))),
    ]);

    const batch = writeBatch(db);
    LAUNCH_CATEGORIES.forEach((cat, idx) => {
      const ref = doc(db, 'categories', cat.id);
      if (existingCatSnaps[idx]?.exists()) {
        batch.update(ref, {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          image: cat.image,
          featured: cat.featured,
          sortOrder: cat.sortOrder,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ...cat,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    LAUNCH_PRODUCTS.forEach((prod, idx) => {
      const ref = doc(db, 'products', prod.id);
      const cleanPayload = buildProductPayload(prod);
      if (existingProdSnaps[idx]?.exists()) {
        const { id: _ignoredId, ...mutableFields } = cleanPayload;
        batch.update(ref, {
          ...mutableFields,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ...cleanPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'categories,products');
  }
}

// --- REVIEWS ---
export async function fetchReviews(): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        id: String(raw.id || d.id),
        productId: String(raw.productId || ''),
        userId: String(raw.userId || ''),
        authorName: String(raw.authorName || ''),
        rating: Number(raw.rating || 5),
        title: String(raw.title || ''),
        comment: String(raw.comment || ''),
        createdAt: tsToIso(raw.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function createReview(review: Omit<Review, 'createdAt'>): Promise<void> {
  const path = `reviews/${review.id}`;
  try {
    await setDoc(doc(db, 'reviews', review.id), {
      ...review,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- USER PROFILES ---
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  const attemptGet = async () => {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data();
    return {
      uid: String(raw.uid || uid),
      email: String(raw.email || ''),
      displayName: String(raw.displayName || ''),
      phone: String(raw.phone || ''),
      role: raw.role === 'admin' ? 'admin' : 'customer',
      addresses: Array.isArray(raw.addresses) ? raw.addresses : [],
      wishlist: Array.isArray(raw.wishlist) ? raw.wishlist.map(String) : [],
      createdAt: tsToIso(raw.createdAt),
      updatedAt: tsToIso(raw.updatedAt),
    } satisfies UserProfile;
  };

  try {
    return await attemptGet();
  } catch (firstError) {
    const msg = firstError instanceof Error ? firstError.message.toLowerCase() : '';
    if (msg.includes('client is offline') || msg.includes('unavailable')) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      try {
        return await attemptGet();
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, path);
      }
    }
    handleFirestoreError(firstError, OperationType.GET, path);
  }
}

export async function createUserProfile(profile: Omit<UserProfile, 'createdAt' | 'updatedAt'>): Promise<void> {
  const path = `users/${profile.uid}`;
  try {
    await setDoc(doc(db, 'users', profile.uid), {
      ...profile,
      role: 'customer',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'phone' | 'addresses' | 'wishlist'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        uid: String(raw.uid || d.id),
        email: String(raw.email || ''),
        displayName: String(raw.displayName || ''),
        phone: String(raw.phone || ''),
        role: raw.role === 'admin' ? 'admin' : 'customer',
        addresses: Array.isArray(raw.addresses) ? raw.addresses : [],
        wishlist: Array.isArray(raw.wishlist) ? raw.wishlist.map(String) : [],
        createdAt: tsToIso(raw.createdAt),
        updatedAt: tsToIso(raw.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function checkAdminMembership(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// --- ORDERS & ATOMIC TRACKING ---
export async function createOrderAtomic(
  orderInput: Omit<Order, 'createdAt' | 'updatedAt'>,
  couponToIncrement?: Coupon | null
): Promise<void> {
  const path = `orders/${orderInput.id}`;
  try {
    const [emailHash, phoneHash] = await Promise.all([
      hashOrderContact(orderInput.orderNumber, orderInput.customerEmail),
      hashOrderContact(orderInput.orderNumber, orderInput.customerPhone),
    ]);

    const itemCount = orderInput.items.reduce((sum, item) => sum + item.quantity, 0);
    const batch = writeBatch(db);

    const orderRef = doc(db, 'orders', orderInput.id);
    const trackingRef = doc(db, 'orderTracking', orderInput.orderNumber);

    batch.set(orderRef, {
      ...orderInput,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(trackingRef, {
      orderNumber: orderInput.orderNumber,
      userId: orderInput.userId,
      emailHash,
      phoneHash,
      status: orderInput.status,
      supplierTrackingNumber: orderInput.supplierTrackingNumber,
      country: orderInput.country,
      currency: orderInput.currency,
      total: orderInput.total,
      itemCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (couponToIncrement) {
      const couponRef = doc(db, 'coupons', couponToIncrement.id);
      batch.update(couponRef, {
        usedCount: couponToIncrement.usedCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeOrder(d.data()));
  } catch {
    // Fallback without composite index if needed
    try {
      const qFallback = query(collection(db, 'orders'), where('userId', '==', uid), limit(50));
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => normalizeOrder(d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'orders');
    }
  }
}

export function subscribeAllOrdersAdmin(
  onUpdate: (orders: Order[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => normalizeOrder(d.data()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export async function updateOrderAdmin(
  orderId: string,
  orderNumber: string,
  updates: Partial<
    Pick<
      Order,
      | 'status'
      | 'paymentStatus'
      | 'supplierId'
      | 'supplierName'
      | 'supplierOrderRef'
      | 'supplierOrderStatus'
      | 'supplierTrackingNumber'
      | 'supplierTotalCost'
      | 'estimatedProfit'
    >
  >
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const trackingRef = doc(db, 'orderTracking', orderNumber);
    const trackingSnap = await getDoc(trackingRef);
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (trackingSnap.exists()) {
      const trackingUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.status !== undefined) trackingUpdates.status = updates.status;
      if (updates.supplierTrackingNumber !== undefined) {
        trackingUpdates.supplierTrackingNumber = updates.supplierTrackingNumber;
      }
      batch.update(trackingRef, trackingUpdates);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOrderByCustomer(orderId: string, orderNumber: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orderTracking', orderNumber), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function lookupOrderTracking(
  orderNumber: string,
  contact: string
): Promise<{ found: boolean; verified: boolean; record?: OrderTrackingRecord }> {
  const cleanNumber = orderNumber.trim().toUpperCase();
  if (!/^[A-Z0-9\-]{4,40}$/.test(cleanNumber)) {
    return { found: false, verified: false };
  }
  const path = `orderTracking/${cleanNumber}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', cleanNumber));
    if (!snap.exists()) {
      return { found: false, verified: false };
    }
    const raw = snap.data();
    const candidateHash = await hashOrderContact(cleanNumber, contact);
    const matches = candidateHash === raw.emailHash || candidateHash === raw.phoneHash;
    if (!matches) {
      return { found: true, verified: false };
    }
    return {
      found: true,
      verified: true,
      record: {
        orderNumber: String(raw.orderNumber),
        userId: String(raw.userId),
        emailHash: String(raw.emailHash),
        phoneHash: String(raw.phoneHash),
        status: raw.status as OrderStatus,
        supplierTrackingNumber: String(raw.supplierTrackingNumber || ''),
        country: String(raw.country || ''),
        currency: raw.currency === 'USD' ? 'USD' : 'INR',
        total: Number(raw.total || 0),
        itemCount: Number(raw.itemCount || 1),
        createdAt: tsToIso(raw.createdAt),
        updatedAt: tsToIso(raw.updatedAt),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// --- COUPONS ---
export async function lookupCouponByCode(code: string): Promise<Coupon | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9_\-]{2,40}$/.test(cleanCode)) return null;
  const path = `coupons/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'coupons', cleanCode));
    if (!snap.exists()) return null;
    const raw = snap.data();
    return {
      id: String(raw.id || cleanCode),
      code: String(raw.code || cleanCode),
      discountType: raw.discountType === 'fixed' ? 'fixed' : 'percentage',
      discountValue: Number(raw.discountValue || 0),
      minOrderINR: Number(raw.minOrderINR || 0),
      minOrderUSD: Number(raw.minOrderUSD || 0),
      maxUses: Number(raw.maxUses || 1),
      usedCount: Number(raw.usedCount || 0),
      active: Boolean(raw.active),
      expiresAt: String(raw.expiresAt || ''),
      createdAt: tsToIso(raw.createdAt),
      updatedAt: tsToIso(raw.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllCouponsAdmin(): Promise<Coupon[]> {
  try {
    const snap = await getDocs(query(collection(db, 'coupons'), limit(100)));
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        id: String(raw.id || d.id),
        code: String(raw.code || d.id),
        discountType: raw.discountType === 'fixed' ? 'fixed' : 'percentage',
        discountValue: Number(raw.discountValue || 0),
        minOrderINR: Number(raw.minOrderINR || 0),
        minOrderUSD: Number(raw.minOrderUSD || 0),
        maxUses: Number(raw.maxUses || 1),
        usedCount: Number(raw.usedCount || 0),
        active: Boolean(raw.active),
        expiresAt: String(raw.expiresAt || ''),
        createdAt: tsToIso(raw.createdAt),
        updatedAt: tsToIso(raw.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'coupons');
  }
}

export async function saveCouponAdmin(
  coupon: Omit<Coupon, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `coupons/${coupon.id}`;
  try {
    const ref = doc(db, 'coupons', coupon.id);
    if (isNew) {
      await setDoc(ref, {
        ...coupon,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        minOrderINR: coupon.minOrderINR,
        minOrderUSD: coupon.minOrderUSD,
        maxUses: coupon.maxUses,
        active: coupon.active,
        expiresAt: coupon.expiresAt,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCouponAdmin(couponId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupons/${couponId}`);
  }
}

// --- SUPPLIERS & PRODUCT-SUPPLIER LINKS (ADMIN ONLY) ---
export async function fetchSuppliersAdmin(): Promise<Supplier[]> {
  try {
    const snap = await getDocs(query(collection(db, 'suppliers'), limit(100)));
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        id: String(raw.id || d.id),
        name: String(raw.name || ''),
        contactName: String(raw.contactName || ''),
        contactEmail: String(raw.contactEmail || ''),
        contactPhone: String(raw.contactPhone || ''),
        country: String(raw.country || ''),
        website: String(raw.website || ''),
        leadTimeDays: Number(raw.leadTimeDays || 7),
        notes: String(raw.notes || ''),
        active: Boolean(raw.active),
        createdAt: tsToIso(raw.createdAt),
        updatedAt: tsToIso(raw.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'suppliers');
  }
}

export async function saveSupplierAdmin(
  supplier: Omit<Supplier, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `suppliers/${supplier.id}`;
  try {
    const ref = doc(db, 'suppliers', supplier.id);
    if (isNew) {
      await setDoc(ref, {
        ...supplier,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: supplier.name,
        contactName: supplier.contactName,
        contactEmail: supplier.contactEmail,
        contactPhone: supplier.contactPhone,
        country: supplier.country,
        website: supplier.website,
        leadTimeDays: supplier.leadTimeDays,
        notes: supplier.notes,
        active: supplier.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteSupplierAdmin(supplierId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'suppliers', supplierId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `suppliers/${supplierId}`);
  }
}

export async function fetchProductSuppliersAdmin(): Promise<Record<string, ProductSupplierLink>> {
  try {
    const snap = await getDocs(query(collection(db, 'productSuppliers'), limit(150)));
    const map: Record<string, ProductSupplierLink> = {};
    for (const d of snap.docs) {
      const raw = d.data();
      const productId = String(raw.productId || d.id);
      map[productId] = {
        productId,
        supplierId: String(raw.supplierId || ''),
        supplierName: String(raw.supplierName || ''),
        supplierProductId: String(raw.supplierProductId || ''),
        supplierCostINR: Number(raw.supplierCostINR || 0),
        supplierShippingINR: Number(raw.supplierShippingINR || 0),
        updatedAt: tsToIso(raw.updatedAt),
      };
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'productSuppliers');
  }
}

export async function saveProductSupplierAdmin(
  link: Omit<ProductSupplierLink, 'updatedAt'>
): Promise<void> {
  const path = `productSuppliers/${link.productId}`;
  try {
    await setDoc(doc(db, 'productSuppliers', link.productId), {
      ...link,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- NEWSLETTER & CONTACT ---
export async function subscribeNewsletter(uid: string, email: string): Promise<void> {
  const id = `sub_${uid.slice(0, 12)}_${Date.now()}`;
  const path = `newsletter/${id}`;
  try {
    await setDoc(doc(db, 'newsletter', id), {
      id,
      email: email.trim().toLowerCase(),
      userId: uid,
      subscribedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitContactMessage(input: {
  userId: string;
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `contactMessages/${id}`;
  try {
    await setDoc(doc(db, 'contactMessages', id), {
      id,
      name: input.name.trim(),
      email: input.email.trim(),
      subject: input.subject.trim(),
      message: input.message.trim(),
      userId: input.userId,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- FIREBASE STORAGE PRODUCT / CATEGORY IMAGE UPLOADS ---
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export async function uploadProductImageToStorage(
  file: File,
  folder: 'products' | 'categories' = 'products',
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only JPG, PNG, WebP, or AVIF images are supported.');
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const safeName = file.name
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '-')
    .slice(0, 64);
  const storagePath = `${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  return new Promise<string>((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          onProgress(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (error) => {
        const code = (error as { code?: string })?.code || '';
        if (code === 'storage/unauthorized') {
          reject(
            new Error(
              'Firebase Storage upload denied. Deploy storage.rules in Firebase Console -> Storage -> Rules.'
            )
          );
        } else if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
          reject(
            new Error(
              'Firebase Storage bucket is not enabled yet. Enable Storage in Firebase Console or paste an image URL below.'
            )
          );
        } else {
          reject(new Error(error.message || 'Image upload failed.'));
        }
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err instanceof Error ? err : new Error('Could not retrieve uploaded image URL.'));
        }
      }
    );
  });
}

// --- STORE SETTINGS (ADMIN MANAGED) ---
export async function fetchStoreSettings(): Promise<StoreSettings> {
  const path = 'storeSettings/main';
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'main'));
    if (!snap.exists()) return DEFAULT_STORE_SETTINGS;
    const raw = snap.data();
    return {
      ...sanitizeStoreSettings(raw as Partial<StoreSettings>),
      updatedAt: tsToIso(raw.updatedAt),
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function saveStoreSettingsAdmin(settings: StoreSettings): Promise<StoreSettings> {
  const path = 'storeSettings/main';
  const clean = sanitizeStoreSettings(settings);
  let opType = OperationType.GET;
  try {
    const refDoc = doc(db, 'storeSettings', 'main');
    const existingSnap = await getDoc(refDoc);
    opType = existingSnap.exists() ? OperationType.UPDATE : OperationType.CREATE;
    await setDoc(refDoc, {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return { ...clean, updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, opType, path);
  }
}

// --- REAL-TIME ADMIN NOTIFICATIONS ---
export function subscribeAdminNotifications(
  onUpdate: (notifications: AdminNotification[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'adminNotifications'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AdminNotification[] = snapshot.docs
        .map((d) => {
          const raw = d.data();
          return {
            id: String(raw.id || d.id),
            type: (raw.type as AdminNotificationType) || 'system',
            title: String(raw.title || ''),
            message: String(raw.message || ''),
            orderNumber: String(raw.orderNumber || ''),
            read: Boolean(raw.read),
            createdAt: tsToIso(raw.createdAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function createAdminNotification(input: {
  id?: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  orderNumber?: string;
}): Promise<void> {
  const id = (input.id || `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
    .replace(/[^a-zA-Z0-9_\-]/g, '')
    .slice(0, 128);
  const path = `adminNotifications/${id}`;
  try {
    await setDoc(doc(db, 'adminNotifications', id), {
      id,
      type: input.type,
      title: input.title.trim().slice(0, 140),
      message: input.message.trim().slice(0, 500),
      orderNumber: (input.orderNumber || '').trim().slice(0, 40),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markAdminNotificationRead(notificationId: string): Promise<void> {
  const path = `adminNotifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'adminNotifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllAdminNotificationsRead(notificationIds: string[]): Promise<void> {
  if (notificationIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of notificationIds.slice(0, 100)) {
      batch.update(doc(db, 'adminNotifications', id), { read: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'adminNotifications');
  }
}

export async function deleteAdminNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'adminNotifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adminNotifications/${notificationId}`);
  }
}

// --- RBAC ADMIN MEMBERS MANAGEMENT ---
export async function fetchAdminMembers(): Promise<AdminMemberRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        uid: String(raw.uid || d.id),
        email: String(raw.email || ''),
        grantedAt: tsToIso(raw.grantedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function grantAdminMember(uid: string, email: string): Promise<void> {
  const cleanUid = uid.trim();
  const cleanEmail = email.trim().toLowerCase();
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      grantedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeAdminMember(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
