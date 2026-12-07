import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { LAUNCH_CATEGORIES, LAUNCH_PRODUCTS } from '../data/catalogSeed';
import {
  fetchCategories,
  fetchProducts,
  fetchReviews,
} from '../services/firestoreService';
import type { CartItem, Category, Product, Review } from '../types/commerce';

const CART_STORAGE_KEY = 'nexora_shopping_bag_v1';

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'neutral' | 'success' | 'error';
}

interface StoreContextValue {
  categories: Category[];
  products: Product[];
  reviews: Review[];
  catalogSource: 'firestore' | 'baseline';
  loadingCatalog: boolean;
  cart: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  authModalOpen: boolean;
  toasts: ToastMessage[];
  setCartOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  addToCart: (product: Product, options?: { size?: string; color?: string; quantity?: number; openDrawer?: boolean }) => void;
  updateCartQuantity: (productId: string, size: string, color: string, quantity: number) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  clearCart: () => void;
  reloadCatalog: () => Promise<void>;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [categories, setCategories] = useState<Category[]>(LAUNCH_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(LAUNCH_PRODUCTS);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [catalogSource, setCatalogSource] = useState<'firestore' | 'baseline'>('baseline');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore invalid cache
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'neutral') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const reloadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [fsCategories, fsProducts, fsReviews] = await Promise.all([
        fetchCategories(),
        fetchProducts(),
        fetchReviews(),
      ]);
      if (fsCategories.length > 0) {
        setCategories(fsCategories);
      } else {
        setCategories(LAUNCH_CATEGORIES);
      }
      if (fsProducts.length > 0) {
        setProducts(fsProducts);
        setCatalogSource('firestore');
      } else {
        setProducts(LAUNCH_PRODUCTS);
        setCatalogSource('baseline');
      }
      setReviews(fsReviews);
    } catch {
      // Keep baseline catalog if Firestore is temporarily unreachable
      setCategories(LAUNCH_CATEGORIES);
      setProducts(LAUNCH_PRODUCTS);
      setCatalogSource('baseline');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  const addToCart = useCallback(
    (
      product: Product,
      options?: { size?: string; color?: string; quantity?: number; openDrawer?: boolean }
    ) => {
      if (product.stock <= 0) {
        pushToast(`${product.name} is currently out of stock.`, 'error');
        return;
      }
      const selectedSize = options?.size || product.sizes[0] || 'One Size';
      const selectedColor = options?.color || product.colors[0] || 'Obsidian';
      const qtyToAdd = Math.max(1, options?.quantity || 1);

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) =>
            i.productId === product.id &&
            i.selectedSize === selectedSize &&
            i.selectedColor === selectedColor
        );
        if (idx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(product.stock, updated[idx].quantity + qtyToAdd);
          updated[idx] = { ...updated[idx], quantity: nextQty, stock: product.stock };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            image: product.images[0] || '',
            priceINR: product.priceINR,
            originalPriceINR: product.originalPriceINR,
            selectedSize,
            selectedColor,
            quantity: Math.min(product.stock, qtyToAdd),
            stock: product.stock,
          },
        ];
      });

      if (options?.openDrawer !== false) {
        setCartOpen(true);
      } else {
        pushToast(`Added ${product.name} to your bag.`, 'success');
      }
    },
    [pushToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, size: string, color: string, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter(
            (i) => !(i.productId === productId && i.selectedSize === size && i.selectedColor === color)
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((item) =>
          item.productId === productId && item.selectedSize === size && item.selectedColor === color
            ? { ...item, quantity: Math.min(item.stock || 99, quantity) }
            : item
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter(
        (i) => !(i.productId === productId && i.selectedSize === size && i.selectedColor === color)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        categories,
        products,
        reviews,
        catalogSource,
        loadingCatalog,
        cart,
        cartCount,
        cartOpen,
        authModalOpen,
        toasts,
        setCartOpen,
        setAuthModalOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        reloadCatalog,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
