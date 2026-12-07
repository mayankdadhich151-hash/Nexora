import React, { useEffect, useState } from 'react';
import { Heart, LogOut, MapPin, Package, Plus, ShieldCheck, Trash2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStore } from '../context/StoreContext';
import { useCurrency } from '../context/CurrencyContext';
import { useRouter } from '../context/RouterContext';
import { cancelOrderByCustomer, fetchUserOrders } from '../services/firestoreService';
import { SUPPORTED_COUNTRIES } from '../utils/commerce';
import type { Order, SavedAddress } from '../types/commerce';
import { ResilientImage } from '../components/ResilientImage';

type AccountTab = 'orders' | 'profile' | 'addresses' | 'wishlist';

export const AccountPage: React.FC = () => {
  const {
    user,
    profile,
    isAdmin,
    logout,
    saveAddresses,
    updateContactDetails,
    toggleWishlistItem,
  } = useAuth();
  const { products, addToCart, setAuthModalOpen, pushToast } = useStore();
  const { formatPrice, formatNative } = useCurrency();
  const { navigate, setPageMeta } = useRouter();

  const [tab, setTab] = useState<AccountTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newAddress, setNewAddress] = useState<Omit<SavedAddress, 'id'>>({
    label: 'Home',
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [addingAddress, setAddingAddress] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'My Account — NEXORA',
      description: 'Manage your NEXORA profile, saved addresses, wishlist, and order history.',
      jsonLd: null,
    });
  }, [setPageMeta]);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPhone(profile?.phone || '');
  }, [profile, user]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    let active = true;
    setLoadingOrders(true);
    fetchUserOrders(user.uid)
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch(() => {
        if (active) setOrders([]);
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-6">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9F7C38]">NEXORA Member Access</p>
        <h1 className="font-display text-4xl sm:text-5xl text-[#0B0B0D]">Your Private Account</h1>
        <p className="text-sm text-[#52504C] leading-relaxed">
          Sign in or create an account to view your order history, manage saved shipping addresses,
          curate your wishlist, and track deliveries.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-7 py-3.5 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] cursor-pointer"
          >
            Sign In / Create Account
          </button>
          <button
            type="button"
            onClick={() => navigate('/track')}
            className="px-7 py-3.5 border border-[#E6E2DA] bg-white text-[#0B0B0D] text-sm font-medium hover:border-[#0B0B0D] cursor-pointer"
          >
            Track an Order
          </button>
        </div>
      </div>
    );
  }

  const wishlistProducts = products.filter((p) => profile?.wishlist?.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateContactDetails(displayName, phone);
      pushToast('Profile details updated.', 'success');
    } catch {
      pushToast('Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const current = profile?.addresses || [];
    if (current.length >= 5) {
      pushToast('Maximum of 5 saved addresses reached.', 'error');
      return;
    }
    const created: SavedAddress = {
      ...newAddress,
      id: `addr_${Date.now()}`,
    };
    await saveAddresses([...current, created]);
    setNewAddress({
      label: 'Home',
      fullName: '',
      phone: '',
      line1: '',
      line2: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'India',
    });
    setAddingAddress(false);
    pushToast('Address saved to your account.', 'success');
  };

  const handleRemoveAddress = async (id: string) => {
    const next = (profile?.addresses || []).filter((a) => a.id !== id);
    await saveAddresses(next);
    pushToast('Address removed.');
  };

  const handleCancelOrder = async (order: Order) => {
    if (order.status !== 'Order Placed') return;
    try {
      await cancelOrderByCustomer(order.id, order.orderNumber);
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: 'Cancelled' } : o))
      );
      pushToast(`Order ${order.orderNumber} has been cancelled.`);
    } catch {
      pushToast('Unable to cancel order.', 'error');
    }
  };

  const tabs: Array<{ key: AccountTab; label: string; icon: React.ReactNode }> = [
    { key: 'orders', label: `Orders (${orders.length})`, icon: <Package className="w-4 h-4" /> },
    { key: 'profile', label: 'Profile', icon: <User className="w-4 h-4" /> },
    {
      key: 'addresses',
      label: `Addresses (${profile?.addresses?.length || 0})`,
      icon: <MapPin className="w-4 h-4" />,
    },
    {
      key: 'wishlist',
      label: `Wishlist (${wishlistProducts.length})`,
      icon: <Heart className="w-4 h-4" />,
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E6E2DA]">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">Customer Account</p>
          <h1 className="mt-1 font-display text-4xl text-[#0B0B0D]">
            {profile?.displayName || user.displayName || 'NEXORA Member'}
          </h1>
          <p className="text-sm text-[#52504C] mt-1">{user.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#B8934A] text-white text-xs font-medium hover:bg-[#9F7C38] cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              pushToast('Signed out.');
              navigate('/');
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E6E2DA] bg-white text-xs font-medium text-[#0B0B0D] hover:border-[#0B0B0D] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Account Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.key
                ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                : 'bg-white text-[#52504C] border-[#E6E2DA] hover:border-[#0B0B0D]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <p className="text-sm text-[#52504C]">Loading your orders...</p>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-[#E6E2DA] p-10 text-center space-y-3">
              <p className="font-display text-2xl text-[#0B0B0D]">No orders placed yet</p>
              <p className="text-sm text-[#52504C]">
                Your verified NEXORA purchases and live courier tracking links will appear here.
              </p>
              <button
                type="button"
                onClick={() => navigate('/collections')}
                className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
              >
                Explore Catalog
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <article key={order.id} className="bg-white border border-[#E6E2DA] p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#F2EFE9]">
                  <div>
                    <p className="font-mono-num text-sm font-semibold text-[#0B0B0D]">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-[#6B6760] mt-0.5">
                      {new Date(order.createdAt).toLocaleString()} · {order.paymentMethod} ({order.paymentStatus})
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-semibold text-[#9F7C38]">{order.status}</p>
                    <p className="font-mono-num text-sm font-semibold text-[#0B0B0D] mt-0.5">
                      {formatNative(order.total, order.currency)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {order.items.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="flex items-center justify-between text-sm">
                      <span className="text-[#3A3835]">
                        {item.name} ({item.selectedSize}, {item.selectedColor}) × {item.quantity}
                      </span>
                      <span className="font-mono-num text-[#0B0B0D]">
                        {formatNative(item.unitPrice * item.quantity, order.currency)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#F2EFE9] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#6B6760]">
                    Tracking: <strong className="font-mono-num text-[#0B0B0D]">{order.supplierTrackingNumber || 'Pending dispatch'}</strong>
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/track?order=${encodeURIComponent(order.orderNumber)}`)}
                      className="text-xs font-medium text-[#0B0B0D] underline cursor-pointer"
                    >
                      Track Order
                    </button>
                    {order.status === 'Order Placed' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order)}
                        className="text-xs font-medium text-[#A33B2E] hover:underline cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="max-w-lg bg-white border border-[#E6E2DA] p-7 space-y-4">
          <h2 className="font-display text-2xl text-[#0B0B0D]">Personal Information</h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#3A3835] mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-[#3A3835] mb-1">
              Mobile Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] cursor-pointer"
          >
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}

      {tab === 'addresses' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[#0B0B0D]">Saved Shipping Addresses</h2>
            <button
              type="button"
              onClick={() => setAddingAddress((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Address
            </button>
          </div>

          {addingAddress && (
            <form
              onSubmit={handleAddAddress}
              className="bg-white border border-[#E6E2DA] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl"
            >
              <input
                type="text"
                required
                placeholder="Label (Home, Office)"
                value={newAddress.label}
                onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                className="px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <input
                type="text"
                required
                placeholder="Recipient Full Name"
                value={newAddress.fullName}
                onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                className="px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <input
                type="tel"
                required
                placeholder="Mobile Number"
                value={newAddress.phone}
                onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                className="px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <select
                value={newAddress.country}
                onChange={(e) => setNewAddress({ ...newAddress, country: e.target.value })}
                className="px-3.5 py-2 text-sm bg-white border border-[#E6E2DA]"
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Street Address"
                value={newAddress.line1}
                onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
                className="sm:col-span-2 px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <input
                type="text"
                required
                placeholder="City"
                value={newAddress.city}
                onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                className="px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <input
                type="text"
                required
                placeholder="State / Province"
                value={newAddress.state}
                onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                className="px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <input
                type="text"
                required
                placeholder="PIN / Postal Code"
                value={newAddress.postalCode}
                onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                className="px-3.5 py-2 text-sm border border-[#E6E2DA]"
              />
              <div className="sm:col-span-2 flex gap-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
                >
                  Save Address
                </button>
                <button
                  type="button"
                  onClick={() => setAddingAddress(false)}
                  className="px-5 py-2.5 border border-[#E6E2DA] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {(profile?.addresses || []).length === 0 ? (
              <p className="text-sm text-[#52504C]">No saved addresses yet.</p>
            ) : (
              (profile?.addresses || []).map((addr) => (
                <div key={addr.id} className="bg-white border border-[#E6E2DA] p-5 flex flex-col justify-between gap-4">
                  <div className="text-sm space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#9F7C38]">{addr.label}</p>
                    <p className="font-medium text-[#0B0B0D]">{addr.fullName}</p>
                    <p className="text-[#52504C]">{addr.line1}</p>
                    <p className="text-[#52504C]">
                      {addr.city}, {addr.state} {addr.postalCode}
                    </p>
                    <p className="text-[#52504C]">{addr.country} · {addr.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAddress(addr.id)}
                    className="self-start inline-flex items-center gap-1 text-xs text-[#A33B2E] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'wishlist' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistProducts.length === 0 ? (
            <div className="col-span-full bg-white border border-[#E6E2DA] p-10 text-center space-y-3">
              <p className="font-display text-2xl text-[#0B0B0D]">Your wishlist is empty</p>
              <p className="text-sm text-[#52504C]">Save favorite NEXORA pieces while browsing to revisit them anytime.</p>
            </div>
          ) : (
            wishlistProducts.map((product) => (
              <div key={product.id} className="bg-white border border-[#E6E2DA] overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-[#F2EFE9]">
                  <ResilientImage src={product.images[0]} alt={product.name} className="w-full h-full object-cover" />
                </div>
                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs text-[#6B6760]">{product.categoryName}</p>
                    <h3 className="font-display text-xl text-[#0B0B0D] mt-0.5">{product.name}</h3>
                    <p className="font-mono-num text-sm font-medium text-[#0B0B0D] mt-1">
                      {formatPrice(product.priceINR)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => addToCart(product, { openDrawer: true })}
                      className="flex-1 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
                    >
                      Move to Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlistItem(product.id)}
                      className="px-3 py-2.5 border border-[#E6E2DA] text-xs text-[#52504C] hover:text-[#A33B2E] cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
