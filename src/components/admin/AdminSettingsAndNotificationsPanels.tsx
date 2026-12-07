import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  ShieldCheck,
  Trash2,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AdminMemberRecord,
  AdminNotification,
  CurrencyCode,
  StoreSettings,
} from '../../types/commerce';
import {
  deleteAdminNotification,
  grantAdminMember,
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
  revokeAdminMember,
  saveStoreSettingsAdmin,
} from '../../services/firestoreService';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../lib/firebase';
import { playOrderAlertChime } from '../../utils/commerce';

export const AdminNotificationsPanel: React.FC<{
  notifications: AdminNotification[];
  soundEnabled: boolean;
  onToggleSound: () => void;
  onJumpToOrderNumber: (orderNumber: string) => void;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}> = ({ notifications, soundEnabled, onToggleSound, onJumpToOrderNumber, onToast }) => {
  const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');
  const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
  const visible = filter === 'UNREAD' ? notifications.filter((n) => !n.read) : notifications;

  const handleMarkAll = async () => {
    try {
      await markAllAdminNotificationsRead(unreadIds);
      onToast('All notifications marked as read.', 'success');
    } catch {
      onToast('Unable to update notifications.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Live Operations Feed</p>
          <h2 className="font-display text-3xl text-[#0B0B0D]">Order & System Notifications</h2>
          <p className="text-xs text-[#52504C] mt-0.5">
            Real-time new order alerts, status changes, and persisted read state synchronized with Cloud Firestore.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E6E2DA] text-xs font-medium text-[#0B0B0D] hover:border-[#0B0B0D] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-[#9F7C38]" /> : <VolumeX className="w-3.5 h-3.5 text-[#8A857C]" />}
            <span>{soundEnabled ? 'Sound Alerts On' : 'Sound Muted'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playOrderAlertChime();
              onToast('Order alert chime played.');
            }}
            className="px-3.5 py-2 bg-white border border-[#E6E2DA] text-xs font-medium hover:border-[#0B0B0D] cursor-pointer"
          >
            Test Sound
          </button>

          {unreadIds.length > 0 && (
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#E5C887]" />
              Mark All Read ({unreadIds.length})
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2 text-xs">
        <button
          type="button"
          onClick={() => setFilter('ALL')}
          className={`px-3.5 py-1.5 border font-medium cursor-pointer ${
            filter === 'ALL'
              ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
              : 'bg-white text-[#52504C] border-[#E6E2DA]'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('UNREAD')}
          className={`px-3.5 py-1.5 border font-medium cursor-pointer ${
            filter === 'UNREAD'
              ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
              : 'bg-white text-[#52504C] border-[#E6E2DA]'
          }`}
        >
          Unread ({unreadIds.length})
        </button>
      </div>

      <div className="bg-white border border-[#E6E2DA] divide-y divide-[#F2EFE9]">
        {visible.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Bell className="w-6 h-6 mx-auto text-[#B8934A] stroke-[1.5]" />
            <p className="text-sm font-medium text-[#0B0B0D]">
              {filter === 'UNREAD' ? 'All caught up' : 'No notifications recorded yet'}
            </p>
            <p className="text-xs text-[#6B6760]">
              New customer orders and order status updates will appear here in real time.
            </p>
          </div>
        ) : (
          visible.map((n) => (
            <div
              key={n.id}
              className={`p-4 flex flex-wrap items-start justify-between gap-4 ${
                !n.read ? 'bg-[#FDFBF6] border-l-2 border-l-[#C6A25A]' : ''
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] font-semibold border ${
                      n.type === 'new_order'
                        ? 'bg-[#0B0B0D] text-[#E5C887] border-[#0B0B0D]'
                        : 'bg-[#FAFAF8] text-[#52504C] border-[#E6E2DA]'
                    }`}
                  >
                    {n.type.replace('_', ' ')}
                  </span>
                  <p className="text-sm font-medium text-[#0B0B0D]">{n.title}</p>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-[#C6A25A]" aria-label="Unread" />
                  )}
                </div>
                <p className="text-xs text-[#52504C]">{n.message}</p>
                <p className="text-[11px] font-mono-num text-[#78746C]">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.orderNumber && (
                  <button
                    type="button"
                    onClick={() => onJumpToOrderNumber(n.orderNumber)}
                    className="px-3 py-1.5 border border-[#0B0B0D] text-xs font-medium hover:bg-[#0B0B0D] hover:text-white transition-colors cursor-pointer"
                  >
                    View Order
                  </button>
                )}
                {!n.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markAdminNotificationRead(n.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#E6E2DA] text-xs text-[#3A3835] hover:border-[#0B0B0D] cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#245A31]" />
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await deleteAdminNotification(n.id);
                    onToast('Notification removed.');
                  }}
                  aria-label="Delete notification"
                  className="p-1.5 text-[#78746C] hover:text-[#A33B2E] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AdminSettingsPanel: React.FC<{
  settings: StoreSettings;
  adminMembers: AdminMemberRecord[];
  currentUserUid: string;
  onSettingsSaved: (next: StoreSettings) => void;
  onRefreshAdmins: () => Promise<void>;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}> = ({
  settings,
  adminMembers,
  currentUserUid,
  onSettingsSaved,
  onRefreshAdmins,
  onToast,
}) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveStoreSettingsAdmin(form);
      onSettingsSaved(saved);
      onToast('Store settings saved to Cloud Firestore.', 'success');
    } catch {
      onToast('Unable to save store settings. Check all numeric ranges.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleGrantAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = newAdminUid.trim();
    const email = newAdminEmail.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_\-]{6,128}$/.test(uid) || !email.includes('@')) {
      onToast('Enter a valid Firebase User UID and verified email address.', 'error');
      return;
    }
    setSavingAdmin(true);
    try {
      await grantAdminMember(uid, email);
      setNewAdminUid('');
      setNewAdminEmail('');
      await onRefreshAdmins();
      onToast(`Administrator role granted to ${email}.`, 'success');
    } catch {
      onToast('Failed to grant admin role.', 'error');
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Store Configuration</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Store Settings & Access Control</h2>
        <p className="text-xs text-[#52504C] mt-0.5">
          Manage NEXORA brand details, currency, shipping thresholds, tax rates, return policies, and administrator RBAC.
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* 1. Store Information */}
        <section className="bg-white border border-[#E6E2DA] p-6 space-y-4">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Store Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Store Name</label>
              <input
                type="text"
                required
                value={form.storeName}
                onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Support Email</label>
              <input
                type="email"
                value={form.supportEmail}
                onChange={(e) => setForm({ ...form, supportEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Support Phone</label>
              <input
                type="text"
                value={form.supportPhone}
                onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Registered Business Address</label>
              <input
                type="text"
                value={form.businessAddress}
                onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA]"
              />
            </div>
          </div>
        </section>

        {/* 2. Currency Settings */}
        <section className="bg-white border border-[#E6E2DA] p-6 space-y-4">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Currency Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Default Store Currency</label>
              <select
                value={form.defaultCurrency}
                onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value as CurrencyCode })}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E6E2DA]"
              >
                <option value="INR">INR (₹ Indian Rupee)</option>
                <option value="USD">USD ($ US Dollar)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">Fallback USD → INR Rate</label>
              <input
                type="number"
                step="0.01"
                min={10}
                max={500}
                value={form.fallbackUsdToInr}
                onChange={(e) => setForm({ ...form, fallbackUsdToInr: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#3A3835] py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoDetectCurrency}
                onChange={(e) => setForm({ ...form, autoDetectCurrency: e.target.checked })}
              />
              Auto-detect INR/USD from shopper location
            </label>
          </div>
        </section>

        {/* 3. Shipping, COD & Inventory Alerts */}
        <section className="bg-white border border-[#E6E2DA] p-6 space-y-4">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Shipping & Fulfillment Settings</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                India Free Shipping Above (INR)
              </label>
              <input
                type="number"
                min={0}
                value={form.freeShippingThresholdINR}
                onChange={(e) => setForm({ ...form, freeShippingThresholdINR: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                India Standard Shipping Fee (INR)
              </label>
              <input
                type="number"
                min={0}
                value={form.indiaShippingFeeINR}
                onChange={(e) => setForm({ ...form, indiaShippingFeeINR: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Low-Stock Alert Threshold (Units)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={form.lowStockThreshold}
                onChange={(e) => setForm({ ...form, lowStockThreshold: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                International Free Shipping Above (USD)
              </label>
              <input
                type="number"
                min={0}
                value={form.intlFreeShippingThresholdUSD}
                onChange={(e) => setForm({ ...form, intlFreeShippingThresholdUSD: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                International Standard Shipping (USD)
              </label>
              <input
                type="number"
                min={0}
                value={form.intlShippingFeeUSD}
                onChange={(e) => setForm({ ...form, intlShippingFeeUSD: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                India COD Maximum Order (INR)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                value={form.codMaxOrderINR}
                onChange={(e) => setForm({ ...form, codMaxOrderINR: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#3A3835] cursor-pointer">
            <input
              type="checkbox"
              checked={form.codEnabled}
              onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })}
            />
            Enable Cash on Delivery (COD) for eligible Indian orders
          </label>
        </section>

        {/* 4. Tax Settings */}
        <section className="bg-white border border-[#E6E2DA] p-6 space-y-4">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Tax Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">India GST Rate (%)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={50}
                value={form.indiaGstPercent}
                onChange={(e) => setForm({ ...form, indiaGstPercent: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                International VAT / Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={50}
                value={form.intlTaxPercent}
                onChange={(e) => setForm({ ...form, intlTaxPercent: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-[#3A3835]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.taxEnabled}
                onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })}
              />
              Enable Tax Calculations
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.taxInclusivePricing}
                onChange={(e) => setForm({ ...form, taxInclusivePricing: e.target.checked })}
              />
              Catalog prices are tax-inclusive
            </label>
          </div>
        </section>

        {/* 5. Return & Refund Settings */}
        <section className="bg-white border border-[#E6E2DA] p-6 space-y-4">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Return & Refund Settings</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Return Eligibility Window (Days)
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={form.returnWindowDays}
                onChange={(e) => setForm({ ...form, returnWindowDays: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Refund Processing Time (Business Days)
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={form.refundProcessingDays}
                onChange={(e) => setForm({ ...form, refundProcessingDays: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#3A3835] mb-1">
                Return & Refund Policy Summary
              </label>
              <textarea
                rows={3}
                value={form.returnPolicySummary}
                onChange={(e) => setForm({ ...form, returnPolicySummary: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-[#E6E2DA]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-[11px] text-[#78746C]">
              {settings.updatedAt
                ? `Last saved ${new Date(settings.updatedAt).toLocaleString()}`
                : 'Using default launch settings until saved.'}
            </p>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving Settings...' : 'Save All Store Settings'}
            </button>
          </div>
        </section>
      </form>

      {/* 6. Admin RBAC Management */}
      <section className="bg-white border border-[#E6E2DA] p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#B8934A]" />
          <div>
            <h3 className="font-display text-2xl text-[#0B0B0D]">Administrator Role-Based Access (RBAC)</h3>
            <p className="text-xs text-[#52504C]">
              Standard customer registrations are permanently locked to <code className="font-mono-num">role: &apos;customer&apos;</code> in Firestore rules. Only verified administrators listed below can access <code className="font-mono-num">/admin</code>.
            </p>
          </div>
        </div>

        <div className="p-3.5 bg-[#FAFAF8] border border-[#E6E2DA] text-xs space-y-1">
          <p className="font-medium text-[#0B0B0D]">Primary Bootstrapped Administrator</p>
          <p className="font-mono-num text-[#52504C]">{BOOTSTRAPPED_ADMIN_EMAIL} (Email-verified Firebase Auth required)</p>
        </div>

        <form onSubmit={handleGrantAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Firebase User UID"
            value={newAdminUid}
            onChange={(e) => setNewAdminUid(e.target.value)}
            className="px-3 py-2 text-xs font-mono-num border border-[#E6E2DA]"
          />
          <input
            type="email"
            required
            placeholder="Admin Verified Email"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            className="px-3 py-2 text-xs border border-[#E6E2DA]"
          />
          <button
            type="submit"
            disabled={savingAdmin}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#E5C887]" />
            {savingAdmin ? 'Granting...' : 'Grant Admin Access'}
          </button>
        </form>

        {adminMembers.length > 0 && (
          <div className="divide-y divide-[#F2EFE9] border border-[#EFECE5]">
            {adminMembers.map((m) => (
              <div key={m.uid} className="p-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-[#0B0B0D]">{m.email}</p>
                  <p className="font-mono-num text-[11px] text-[#78746C]">UID: {m.uid}</p>
                </div>
                {m.uid !== currentUserUid && (
                  <button
                    type="button"
                    onClick={async () => {
                      await revokeAdminMember(m.uid);
                      await onRefreshAdmins();
                      onToast(`Revoked admin access for ${m.email}.`);
                    }}
                    className="text-[#A33B2E] hover:underline cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
