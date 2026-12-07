import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  Database,
  ExternalLink,
  FolderKanban,
  Lock,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShieldCheck,
  Tag,
  Truck,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useCurrency } from '../context/CurrencyContext';
import { useRouter } from '../context/RouterContext';
import {
  createAdminNotification,
  fetchAdminMembers,
  fetchAllCouponsAdmin,
  fetchAllUsersAdmin,
  fetchProductSuppliersAdmin,
  fetchStoreSettings,
  fetchSuppliersAdmin,
  markAdminNotificationRead,
  subscribeAdminNotifications,
  subscribeAllOrdersAdmin,
  syncLaunchCatalogToFirestore,
} from '../services/firestoreService';
import { formatCurrency, playOrderAlertChime } from '../utils/commerce';
import {
  computeAdminOverviewMetrics,
  DEFAULT_STORE_SETTINGS,
} from '../utils/adminAnalytics';
import type {
  AdminMemberRecord,
  AdminNotification,
  Coupon,
  Order,
  PaymentGatewayConfig,
  ProductSupplierLink,
  StoreSettings,
  Supplier,
  UserProfile,
} from '../types/commerce';
import { AdminOverviewPanel } from '../components/admin/AdminOverviewPanel';
import {
  AdminCategoriesPanel,
  AdminInventoryPanel,
  AdminProductsPanel,
} from '../components/admin/AdminCatalogPanels';
import {
  AdminCouponsPanel,
  AdminCustomersPanel,
  AdminOrdersPanel,
  AdminSuppliersPanel,
} from '../components/admin/AdminOperationsPanels';
import {
  AdminNotificationsPanel,
  AdminSettingsPanel,
} from '../components/admin/AdminSettingsAndNotificationsPanels';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'suppliers'
  | 'customers'
  | 'coupons'
  | 'notifications'
  | 'settings';

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Overview',
  orders: 'Orders',
  products: 'Products',
  categories: 'Categories',
  inventory: 'Inventory',
  suppliers: 'Suppliers',
  customers: 'Customers',
  coupons: 'Coupons',
  notifications: 'Notifications',
  settings: 'Store Settings',
};

export const AdminDashboardPage: React.FC = () => {
  const { user, isAdmin, authReady, signInWithGoogle, signInWithEmail, logout } = useAuth();
  const { products, categories, catalogSource, reloadCatalog, pushToast } = useStore();
  const { usdToInr } = useCurrency();
  const { navigate, setPageMeta } = useRouter();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  // Admin Auth Gate Form State (Firebase Auth only — zero hardcoded passwords)
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Live Firestore Admin Datasets
  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [productSuppliers, setProductSuppliers] = useState<Record<string, ProductSupplierLink>>({});
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [adminMembers, setAdminMembers] = useState<AdminMemberRecord[]>([]);
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig | null>(null);
  const [syncingCatalog, setSyncingCatalog] = useState(false);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [liveAlertOrder, setLiveAlertOrder] = useState<Order | null>(null);
  const seenOrderIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    setPageMeta({
      title: 'Admin Console — NEXORA',
      description:
        'NEXORA executive commerce dashboard for real-time analytics, orders, inventory, dropshipping suppliers, and store settings.',
      jsonLd: null,
    });
  }, [setPageMeta]);

  const loadAdminResources = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [supList, prodSupMap, couponList, userList, settingsDoc, adminsList] =
        await Promise.all([
          fetchSuppliersAdmin(),
          fetchProductSuppliersAdmin(),
          fetchAllCouponsAdmin(),
          fetchAllUsersAdmin(),
          fetchStoreSettings(),
          fetchAdminMembers(),
        ]);
      setSuppliers(supList);
      setProductSuppliers(prodSupMap);
      setCoupons(couponList);
      setCustomers(userList);
      setStoreSettings(settingsDoc);
      setAdminMembers(adminsList);
    } catch {
      // Surfacing via ErrorBoundary / toast as needed
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady || !isAdmin) return;
    void loadAdminResources();

    fetch('/api/payments/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: PaymentGatewayConfig | null) => {
        if (cfg) setGatewayConfig(cfg);
      })
      .catch(() => {});

    const unsubOrders = subscribeAllOrdersAdmin((nextOrders) => {
      if (seenOrderIdsRef.current === null) {
        seenOrderIdsRef.current = new Set(nextOrders.map((o) => o.id));
      } else {
        const brandNewOrders = nextOrders.filter((o) => !seenOrderIdsRef.current?.has(o.id));
        if (brandNewOrders.length > 0) {
          for (const ord of brandNewOrders) {
            seenOrderIdsRef.current.add(ord.id);
            void createAdminNotification({
              id: `ntf_order_${ord.orderNumber.replace(/[^A-Za-z0-9_\-]/g, '')}`,
              type: 'new_order',
              title: `New Order ${ord.orderNumber}`,
              message: `${ord.customerName} placed an order for ${formatCurrency(ord.total, ord.currency)} (${ord.paymentMethod}).`,
              orderNumber: ord.orderNumber,
            }).catch(() => {});
          }
          setLiveAlertOrder(brandNewOrders[0]);
          if (soundEnabledRef.current) {
            playOrderAlertChime();
          }
        }
      }
      setOrders(nextOrders);
    });

    const unsubNotifications = subscribeAdminNotifications((items) => {
      setNotifications(items);
    });

    return () => {
      unsubOrders();
      unsubNotifications();
    };
  }, [authReady, isAdmin, loadAdminResources]);

  const metrics = useMemo(
    () =>
      computeAdminOverviewMetrics(
        orders,
        products,
        customers,
        usdToInr,
        storeSettings.lowStockThreshold
      ),
    [orders, products, customers, usdToInr, storeSettings.lowStockThreshold]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleSyncCatalog = async () => {
    setSyncingCatalog(true);
    try {
      await syncLaunchCatalogToFirestore();
      await reloadCatalog();
      pushToast('Catalog synchronized to Cloud Firestore.', 'success');
    } catch {
      pushToast('Failed to sync catalog to Firestore.', 'error');
    } finally {
      setSyncingCatalog(false);
    }
  };

  const handleAdminEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      await signInWithEmail(emailInput, passwordInput);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      setAuthError(
        msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')
          ? 'Invalid email or password.'
          : msg.includes('auth/operation-not-allowed')
            ? 'Email/Password sign-in is not enabled in Firebase Console. Use Google Sign-In below.'
            : 'Unable to sign in. Verify your Firebase administrator credentials.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleAdminGoogleLogin = async () => {
    setAuthError('');
    setAuthSubmitting(true);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Google sign-in was cancelled or blocked by popup settings.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleInspectOrder = useCallback((orderId: string) => {
    setSelectedOrderId(orderId);
    setTab('orders');
    setMobileNavOpen(false);
  }, []);

  const handleJumpToOrderNumber = useCallback(
    (orderNumber: string) => {
      const found = orders.find((o) => o.orderNumber === orderNumber);
      if (found) {
        setSelectedOrderId(found.id);
      }
      setTab('orders');
      setBellOpen(false);
    },
    [orders]
  );

  // Loading Firebase Auth state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-white flex flex-col items-center justify-center px-6">
        <p className="font-display text-3xl tracking-[0.25em] text-white">NEXORA</p>
        <p className="text-xs text-[#C6A25A] uppercase tracking-[0.2em] mt-3">
          Verifying Administrator Session...
        </p>
      </div>
    );
  }

  // Dedicated Secure Admin Authentication Gate (Unauthenticated or Non-Admin User)
  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-white flex flex-col justify-between px-4 py-8 sm:px-8">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display text-2xl tracking-[0.24em] text-white"
          >
            NEXORA
          </a>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-[#E5C887] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Storefront
          </button>
        </div>

        <div className="max-w-md w-full mx-auto my-12 bg-[#141417] border border-white/10 p-7 sm:p-9 space-y-6 shadow-2xl">
          <div className="space-y-2 text-center">
            <div className="w-11 h-11 mx-auto border border-[#C6A25A]/40 bg-[#C6A25A]/10 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[#E5C887]" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#C6A25A]">
              Restricted Merchant Portal
            </p>
            <h1 className="font-display text-3xl text-white">
              {user ? 'Administrator Access Required' : 'NEXORA Admin Sign-In'}
            </h1>
            <p className="text-xs text-white/65 leading-relaxed">
              {user
                ? `Signed in as ${user.email}. This account does not hold verified NEXORA administrator privileges.`
                : 'Authenticate via Firebase with an authorized administrator account to manage orders, inventory, suppliers, and settings.'}
            </p>
          </div>

          {user ? (
            <div className="space-y-3 pt-2">
              <button
                type="button"
                onClick={async () => {
                  await logout();
                }}
                className="w-full py-3 bg-[#C6A25A] text-[#0B0B0D] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#D5B572] transition-colors cursor-pointer"
              >
                Sign Out & Switch Account
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full py-3 border border-white/15 text-white/80 text-xs hover:text-white hover:border-white/40 transition-colors cursor-pointer"
              >
                Continue to NEXORA Storefront
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <button
                type="button"
                disabled={authSubmitting}
                onClick={handleAdminGoogleLogin}
                className="w-full py-3 bg-white text-[#0B0B0D] text-xs font-semibold tracking-[0.06em] hover:bg-[#F2EFE9] transition-colors disabled:opacity-50 cursor-pointer"
              >
                Continue with Google (Firebase Auth)
              </button>

              <div className="flex items-center gap-3 text-[11px] text-white/40">
                <span className="flex-1 h-px bg-white/10" />
                <span>OR ADMIN EMAIL</span>
                <span className="flex-1 h-px bg-white/10" />
              </div>

              <form onSubmit={handleAdminEmailLogin} className="space-y-3.5">
                <div>
                  <label htmlFor="admin-email" className="block text-[11px] text-white/70 mb-1">
                    Administrator Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@nexora.store"
                    className="w-full px-3.5 py-2.5 bg-[#0B0B0D] border border-white/15 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#C6A25A]"
                  />
                </div>
                <div>
                  <label htmlFor="admin-password" className="block text-[11px] text-white/70 mb-1">
                    Password
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 bg-[#0B0B0D] border border-white/15 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#C6A25A]"
                  />
                </div>

                {authError && (
                  <p className="p-3 bg-[#3A1616] border border-[#8E2A22] text-xs text-[#F5C6C2]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-3 bg-[#C6A25A] text-[#0B0B0D] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#D5B572] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {authSubmitting ? 'Verifying...' : 'Sign In to Admin Console'}
                </button>
              </form>
            </div>
          )}

          <div className="pt-4 border-t border-white/10 flex items-start gap-2 text-[11px] text-white/50">
            <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#C6A25A]" />
            <span>
              Protected by Firebase Authentication and Firestore RBAC rules. Standard customer sign-ups cannot elevate privileges.
            </span>
          </div>
        </div>

        <p className="text-center text-[11px] text-white/40">
          NEXORA Executive Commerce Console · Role-Based Access Enforced
        </p>
      </div>
    );
  }

  const navItems: Array<{
    key: AdminTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { key: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'orders', label: 'Orders', icon: <Package className="w-4 h-4" />, badge: metrics.pendingOrders || undefined },
    { key: 'products', label: 'Products', icon: <Boxes className="w-4 h-4" /> },
    { key: 'categories', label: 'Categories', icon: <FolderKanban className="w-4 h-4" /> },
    {
      key: 'inventory',
      label: 'Inventory',
      icon: <Database className="w-4 h-4" />,
      badge: metrics.lowStockCount + metrics.outOfStockCount || undefined,
    },
    { key: 'suppliers', label: 'Suppliers', icon: <Truck className="w-4 h-4" /> },
    { key: 'customers', label: 'Customers', icon: <Users className="w-4 h-4" /> },
    { key: 'coupons', label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadCount || undefined,
    },
    { key: 'settings', label: 'Store Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0B0B0D] text-white">
      <div className="px-5 h-16 border-b border-white/10 flex items-center justify-between">
        <div>
          <p className="font-display text-xl tracking-[0.22em] text-white leading-none">NEXORA</p>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#C6A25A] mt-1">
            Admin Console
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close admin sidebar"
          className="lg:hidden p-1.5 text-white/70 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer border-l-2 ${
                active
                  ? 'bg-white/10 text-white border-[#C6A25A]'
                  : 'text-white/65 border-transparent hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className={active ? 'text-[#E5C887]' : 'text-white/50'}>{item.icon}</span>
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#C6A25A] text-[#0B0B0D] font-semibold">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-2.5">
        <button
          type="button"
          disabled={syncingCatalog}
          onClick={handleSyncCatalog}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 bg-white/10 hover:bg-white/15 text-xs text-white font-medium transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#E5C887] ${syncingCatalog ? 'animate-spin' : ''}`} />
          <span>
            {syncingCatalog
              ? 'Syncing...'
              : catalogSource === 'firestore'
                ? 'Re-Sync Catalog'
                : 'Initialize Firestore Catalog'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 border border-white/15 hover:border-[#C6A25A] text-xs text-white/80 hover:text-white transition-colors cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>View Storefront</span>
        </button>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-white/60">
          <span className="truncate">{user.email}</span>
          <button
            type="button"
            onClick={async () => {
              await logout();
            }}
            aria-label="Sign out of admin console"
            title="Sign out"
            className="p-1.5 text-white/60 hover:text-[#E5C887] cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F5F0]">
      {/* Desktop Fixed Obsidian Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileNavOpen(false)}
              className="fixed inset-0 bg-black/60"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'tween', duration: 0.2 }}
              className="relative z-10 w-64 max-w-[82vw] h-full"
            >
              {renderSidebarContent()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Workspace Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky SaaS Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#E6E2DA] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin navigation"
              className="lg:hidden p-2 -ml-2 text-[#0B0B0D] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0B0B0D] truncate">
                {TAB_LABELS[tab]}
              </p>
              <p className="text-[11px] text-[#78746C] hidden sm:block">
                NEXORA Merchant Operations · Cloud Firestore Live
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute order alert chime' : 'Enable order alert chime'}
              title={soundEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
              className="p-2 border border-[#E6E2DA] bg-[#FAFAF8] text-[#0B0B0D] hover:border-[#0B0B0D] cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#9F7C38]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#8A857C]" />
              )}
            </button>

            {/* Real-Time Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative p-2 border border-[#E6E2DA] bg-[#FAFAF8] text-[#0B0B0D] hover:border-[#0B0B0D] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-[#0B0B0D] text-[#E5C887] font-mono-num text-[10px] font-semibold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-[#E6E2DA] shadow-xl z-40">
                  <div className="p-3 border-b border-[#EFECE5] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0B0B0D]">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('notifications');
                        setBellOpen(false);
                      }}
                      className="text-[11px] font-medium text-[#9F7C38] hover:text-[#0B0B0D] cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#F2EFE9]">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#6B6760] text-center">
                        No alerts yet.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 text-xs space-y-1 ${!n.read ? 'bg-[#FDFBF6]' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-[#0B0B0D] truncate">{n.title}</p>
                            {!n.read && (
                              <button
                                type="button"
                                onClick={() => void markAdminNotificationRead(n.id)}
                                className="text-[10px] text-[#9F7C38] hover:underline shrink-0 cursor-pointer"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-[#52504C] line-clamp-2">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('/')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] cursor-pointer"
            >
              <span>Storefront</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#E5C887]" />
            </button>
          </div>
        </header>

        {/* Live New-Order Visual Alert Banner */}
        {liveAlertOrder && (
          <div className="bg-[#0B0B0D] text-white px-4 sm:px-6 lg:px-8 py-3 border-b border-[#C6A25A] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              <Bell className="w-4 h-4 text-[#E5C887] shrink-0" />
              <span>
                <strong className="text-[#E5C887]">New Order Received:</strong>{' '}
                <span className="font-mono-num">{liveAlertOrder.orderNumber}</span> from{' '}
                {liveAlertOrder.customerName} ({formatCurrency(liveAlertOrder.total, liveAlertOrder.currency)})
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleInspectOrder(liveAlertOrder.id);
                  setLiveAlertOrder(null);
                }}
                className="px-3 py-1 bg-[#C6A25A] text-[#0B0B0D] text-xs font-semibold cursor-pointer"
              >
                Open Order
              </button>
              <button
                type="button"
                onClick={() => setLiveAlertOrder(null)}
                className="text-xs text-white/70 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active Dashboard Panel */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
          >
            {tab === 'overview' && (
              <AdminOverviewPanel
                metrics={metrics}
                recentOrders={orders}
                gatewayConfig={gatewayConfig}
                catalogSource={catalogSource}
                onNavigateTab={(nextTab) => setTab(nextTab as AdminTab)}
                onInspectOrder={handleInspectOrder}
              />
            )}

            {tab === 'orders' && (
              <AdminOrdersPanel
                orders={orders}
                suppliers={suppliers}
                initialSelectedOrderId={selectedOrderId}
                onClearInitialOrder={() => setSelectedOrderId(null)}
                onToast={pushToast}
              />
            )}

            {tab === 'products' && (
              <AdminProductsPanel
                products={products}
                categories={categories}
                suppliers={suppliers}
                productSuppliers={productSuppliers}
                onRefresh={async () => {
                  await reloadCatalog();
                  await loadAdminResources();
                }}
                onToast={pushToast}
              />
            )}

            {tab === 'categories' && (
              <AdminCategoriesPanel
                categories={categories}
                onRefresh={reloadCatalog}
                onToast={pushToast}
              />
            )}

            {tab === 'inventory' && (
              <AdminInventoryPanel
                products={products}
                lowStockThreshold={storeSettings.lowStockThreshold}
                onRefresh={reloadCatalog}
                onToast={pushToast}
              />
            )}

            {tab === 'suppliers' && (
              <AdminSuppliersPanel
                suppliers={suppliers}
                products={products}
                productSuppliers={productSuppliers}
                orders={orders}
                onRefresh={loadAdminResources}
                onToast={pushToast}
              />
            )}

            {tab === 'customers' && (
              <AdminCustomersPanel
                customers={customers}
                orders={orders}
                usdToInr={usdToInr}
                onInspectOrder={handleInspectOrder}
              />
            )}

            {tab === 'coupons' && (
              <AdminCouponsPanel
                coupons={coupons}
                onRefresh={loadAdminResources}
                onToast={pushToast}
              />
            )}

            {tab === 'notifications' && (
              <AdminNotificationsPanel
                notifications={notifications}
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled((v) => !v)}
                onJumpToOrderNumber={handleJumpToOrderNumber}
                onToast={pushToast}
              />
            )}

            {tab === 'settings' && (
              <AdminSettingsPanel
                settings={storeSettings}
                adminMembers={adminMembers}
                currentUserUid={user.uid}
                onSettingsSaved={(next) => setStoreSettings(next)}
                onRefreshAdmins={loadAdminResources}
                onToast={pushToast}
              />
            )}
          </motion.div>
        </main>
      </div>
    </div>
  );
};
