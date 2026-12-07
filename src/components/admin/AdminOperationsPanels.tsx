import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Edit2,
  Plus,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ADMIN_ORDER_STATUSES,
  type Coupon,
  type Order,
  type OrderStatus,
  type PaymentStatus,
  type Product,
  type ProductSupplierLink,
  type Supplier,
  type UserProfile,
} from '../../types/commerce';
import {
  createAdminNotification,
  deleteCouponAdmin,
  deleteSupplierAdmin,
  saveCouponAdmin,
  saveSupplierAdmin,
  updateOrderAdmin,
} from '../../services/firestoreService';
import { calculateSupplierProfit, formatCurrency, slugify } from '../../utils/commerce';
import { buildCustomerSummaries, filterAdminOrders } from '../../utils/adminAnalytics';

function orderStatusBadge(status: string): string {
  switch (status) {
    case 'Delivered':
      return 'bg-[#EEF6F0] text-[#245A31] border-[#C9E2CF]';
    case 'Cancelled':
      return 'bg-[#FDF2F2] text-[#A33B2E] border-[#ECC8C4]';
    case 'Shipped':
    case 'Out for Delivery':
      return 'bg-[#F0F4FA] text-[#234876] border-[#CAD9EC]';
    default:
      return 'bg-[#FDF6E8] text-[#8A6724] border-[#E8D5AE]';
  }
}

export const AdminOrdersPanel: React.FC<{
  orders: Order[];
  suppliers: Supplier[];
  initialSelectedOrderId?: string | null;
  onClearInitialOrder?: () => void;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}> = ({ orders, suppliers, initialSelectedOrderId, onClearInitialOrder, onToast }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | PaymentStatus>('ALL');

  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);

  const [draftStatus, setDraftStatus] = useState<OrderStatus>('Pending');
  const [draftPaymentStatus, setDraftPaymentStatus] = useState<PaymentStatus>('pending');
  const [draftSupplierId, setDraftSupplierId] = useState('');
  const [draftSupplierRef, setDraftSupplierRef] = useState('');
  const [draftSupplierStatus, setDraftSupplierStatus] = useState('');
  const [draftTracking, setDraftTracking] = useState('');
  const [draftSupplierCost, setDraftSupplierCost] = useState(0);

  const filtered = useMemo(
    () =>
      filterAdminOrders(orders, {
        query: searchQuery,
        status: statusFilter,
        paymentStatus: paymentFilter,
      }),
    [orders, searchQuery, statusFilter, paymentFilter]
  );

  const beginEdit = (o: Order) => {
    setExpandedOrderId(o.id);
    setDraftStatus(o.status === 'Order Placed' ? 'Pending' : o.status);
    setDraftPaymentStatus(o.paymentStatus);
    setDraftSupplierId(o.supplierId);
    setDraftSupplierRef(o.supplierOrderRef || '');
    setDraftSupplierStatus(o.supplierOrderStatus || 'Pending Dispatch');
    setDraftTracking(o.supplierTrackingNumber || '');
    setDraftSupplierCost(o.supplierTotalCost || 0);
  };

  useEffect(() => {
    if (initialSelectedOrderId) {
      const target = orders.find((o) => o.id === initialSelectedOrderId);
      if (target) {
        beginEdit(target);
      }
      onClearInitialOrder?.();
    }
  }, [initialSelectedOrderId, orders, onClearInitialOrder]);

  const commitOrderUpdate = async (o: Order) => {
    const sup = suppliers.find((s) => s.id === draftSupplierId);
    const profit = Math.round((o.total - draftSupplierCost) * 100) / 100;
    const statusChanged = o.status !== draftStatus;

    setSavingOrderId(o.id);
    try {
      await updateOrderAdmin(o.id, o.orderNumber, {
        status: draftStatus,
        paymentStatus: draftPaymentStatus,
        supplierId: draftSupplierId,
        supplierName: sup?.name || o.supplierName || '',
        supplierOrderRef: draftSupplierRef.trim(),
        supplierOrderStatus: draftSupplierStatus.trim() || 'Pending Dispatch',
        supplierTrackingNumber: draftTracking.trim(),
        supplierTotalCost: Math.max(0, draftSupplierCost),
        estimatedProfit: profit,
      });

      if (statusChanged) {
        void createAdminNotification({
          type: 'status_change',
          title: `Order ${o.orderNumber} → ${draftStatus}`,
          message: `Updated status from ${o.status} to ${draftStatus} for ${o.customerName}${draftTracking.trim() ? ` (Tracking: ${draftTracking.trim()})` : ''}.`,
          orderNumber: o.orderNumber,
        }).catch(() => {});
      }

      setExpandedOrderId(null);
      onToast(`Order ${o.orderNumber} updated & synced.`, 'success');
    } catch {
      onToast('Failed to update order.', 'error');
    } finally {
      setSavingOrderId(null);
    }
  };

  const quickCancelOrder = async (o: Order) => {
    setSavingOrderId(o.id);
    try {
      await updateOrderAdmin(o.id, o.orderNumber, {
        status: 'Cancelled',
        supplierOrderStatus: 'Cancelled',
      });
      void createAdminNotification({
        type: 'status_change',
        title: `Order ${o.orderNumber} Cancelled`,
        message: `Admin cancelled order ${o.orderNumber} for ${o.customerName}.`,
        orderNumber: o.orderNumber,
      }).catch(() => {});
      setConfirmCancelId(null);
      setExpandedOrderId(null);
      onToast(`Order ${o.orderNumber} cancelled.`, 'neutral');
    } catch {
      onToast('Failed to cancel order.', 'error');
    } finally {
      setSavingOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Order Fulfillment</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Order Management</h2>
        <p className="text-xs text-[#52504C] mt-0.5">
          Search orders, inspect ordered items & payment status, update fulfillment stages, and assign tracking numbers.
        </p>
      </div>

      {/* Search & Multi-Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-[#78746C] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order ID, customer name, email, phone, or tracking..."
            aria-label="Search orders"
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | OrderStatus)}
          aria-label="Filter orders by status"
          className="px-3.5 py-2 bg-white border border-[#E6E2DA] text-xs font-medium"
        >
          <option value="ALL">All Statuses ({orders.length})</option>
          {ADMIN_ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as 'ALL' | PaymentStatus)}
          aria-label="Filter orders by payment status"
          className="px-3.5 py-2 bg-white border border-[#E6E2DA] text-xs font-medium"
        >
          <option value="ALL">All Payments</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6E2DA] p-12 text-center text-sm text-[#52504C]">
          No customer orders match your current search or filter. Real orders placed via checkout appear here immediately.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const isExpanded = expandedOrderId === o.id;
            const liveProfit = Math.round((o.total - draftSupplierCost) * 100) / 100;
            return (
              <div key={o.id} className="bg-white border border-[#E6E2DA] p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="font-mono-num text-sm font-semibold text-[#0B0B0D]">
                        {o.orderNumber}
                      </p>
                      <span
                        className={`px-2 py-0.5 border text-[11px] font-medium ${orderStatusBadge(o.status)}`}
                      >
                        {o.status}
                      </span>
                      <span className="text-[11px] font-mono-num text-[#6B6760]">
                        {new Date(o.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-[#3A3835]">
                      <strong>{o.customerName}</strong> · {o.customerEmail} · {o.customerPhone}
                    </p>
                    <p className="text-xs text-[#6B6760]">
                      {o.shippingAddress.line1}
                      {o.shippingAddress.line2 ? `, ${o.shippingAddress.line2}` : ''},{' '}
                      {o.shippingAddress.city}, {o.shippingAddress.state} {o.shippingAddress.postalCode},{' '}
                      {o.country}
                    </p>
                  </div>

                  <div className="text-left sm:text-right space-y-1">
                    <p className="font-mono-num text-base font-semibold text-[#0B0B0D]">
                      {formatCurrency(o.total, o.currency)}
                    </p>
                    <p className="text-xs text-[#52504C]">
                      {o.paymentMethod} ·{' '}
                      <span
                        className={
                          o.paymentStatus === 'verified'
                            ? 'text-[#245A31] font-medium'
                            : o.paymentStatus === 'failed'
                              ? 'text-[#A33B2E] font-medium'
                              : 'text-[#8A6724] font-medium'
                        }
                      >
                        {o.paymentStatus}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#6B6760] font-mono-num">
                      Supplier: {o.supplierName || 'Unassigned'} · Profit:{' '}
                      {formatCurrency(o.estimatedProfit, o.currency)}
                    </p>
                  </div>
                </div>

                {/* Ordered Products Strip */}
                <div className="pt-3 border-t border-[#F2EFE9] space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {o.items.map((item, idx) => (
                      <div
                        key={`${item.productId}-${idx}`}
                        className="flex items-center gap-3 p-2 bg-[#FAFAF8] border border-[#EFECE5] text-xs"
                      >
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-10 h-10 object-cover border border-[#E6E2DA] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#0B0B0D] truncate">{item.name}</p>
                          <p className="text-[11px] text-[#6B6760]">
                            {item.selectedSize} · {item.selectedColor} · Qty {item.quantity}
                          </p>
                        </div>
                        <span className="font-mono-num font-medium text-[#0B0B0D] shrink-0">
                          {formatCurrency(item.unitPrice * item.quantity, o.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {isExpanded ? (
                  <div className="pt-4 border-t border-[#EFECE5] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Order Status
                        </label>
                        <select
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-[#E6E2DA]"
                        >
                          {ADMIN_ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Payment Status
                        </label>
                        <select
                          value={draftPaymentStatus}
                          onChange={(e) => setDraftPaymentStatus(e.target.value as PaymentStatus)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-[#E6E2DA]"
                        >
                          <option value="pending">Pending</option>
                          <option value="verified">Verified</option>
                          <option value="failed">Failed</option>
                          <option value="refunded">Refunded</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Assign Dropshipping Supplier
                        </label>
                        <select
                          value={draftSupplierId}
                          onChange={(e) => setDraftSupplierId(e.target.value)}
                          className="w-full px-2.5 py-2 text-xs bg-white border border-[#E6E2DA]"
                        >
                          <option value="">Unassigned</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Supplier Order Reference
                        </label>
                        <input
                          type="text"
                          value={draftSupplierRef}
                          onChange={(e) => setDraftSupplierRef(e.target.value)}
                          placeholder="e.g. SUP-PO-8821"
                          className="w-full px-2.5 py-2 text-xs font-mono-num border border-[#E6E2DA]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Courier Tracking Number
                        </label>
                        <input
                          type="text"
                          value={draftTracking}
                          onChange={(e) => setDraftTracking(e.target.value)}
                          placeholder="AWB / DHL / BlueDart ID"
                          className="w-full px-2.5 py-2 text-xs font-mono-num border border-[#E6E2DA]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Supplier Total Cost ({o.currency})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={draftSupplierCost}
                          onChange={(e) => setDraftSupplierCost(Number(e.target.value))}
                          className="w-full px-2.5 py-2 text-xs font-mono-num border border-[#E6E2DA]"
                        />
                      </div>

                      <div className="sm:col-span-2 lg:col-span-3">
                        <label className="block text-[11px] font-medium text-[#3A3835] mb-1">
                          Supplier Fulfillment Status Note
                        </label>
                        <input
                          type="text"
                          value={draftSupplierStatus}
                          onChange={(e) => setDraftSupplierStatus(e.target.value)}
                          placeholder="Packing / Dispatched / Customs Cleared"
                          className="w-full px-2.5 py-2 text-xs border border-[#E6E2DA]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-xs font-mono-num text-[#3A3835]">
                        Calculated Net Profit:{' '}
                        <strong className={liveProfit >= 0 ? 'text-[#245A31]' : 'text-[#A33B2E]'}>
                          {formatCurrency(liveProfit, o.currency)}
                        </strong>
                        {o.paymentReference ? ` · Ref: ${o.paymentReference}` : ''}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={savingOrderId === o.id}
                          onClick={() => commitOrderUpdate(o)}
                          className="px-4 py-2 bg-[#0B0B0D] text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                        >
                          {savingOrderId === o.id ? 'Saving...' : 'Save Order & Sync Tracking'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedOrderId(null)}
                          className="px-4 py-2 border border-[#E6E2DA] text-xs cursor-pointer"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <span className="text-[#6B6760] font-mono-num">
                      {o.supplierOrderRef ? `Supplier Ref: ${o.supplierOrderRef} · ` : ''}
                      {o.supplierTrackingNumber
                        ? `Tracking: ${o.supplierTrackingNumber}`
                        : 'Tracking not assigned yet'}
                    </span>

                    <div className="flex items-center gap-2">
                      {o.status !== 'Cancelled' && o.status !== 'Delivered' && (
                        confirmCancelId === o.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={savingOrderId === o.id}
                              onClick={() => quickCancelOrder(o)}
                              className="px-3 py-1.5 bg-[#A33B2E] text-white font-medium cursor-pointer"
                            >
                              Confirm Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="px-2.5 py-1.5 border border-[#E6E2DA] cursor-pointer"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(o.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#ECC8C4] text-[#A33B2E] hover:bg-[#FDF2F2] cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Cancel Order
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => beginEdit(o)}
                        className="px-3.5 py-1.5 bg-[#0B0B0D] text-white font-medium hover:bg-[#232327] cursor-pointer"
                      >
                        Manage Fulfillment
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const AdminSuppliersPanel: React.FC<{
  suppliers: Supplier[];
  products: Product[];
  productSuppliers: Record<string, ProductSupplierLink>;
  orders: Order[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}> = ({ suppliers, products, productSuppliers, orders, onRefresh, onToast }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [country, setCountry] = useState('India');
  const [website, setWebsite] = useState('');
  const [leadTimeDays, setLeadTimeDays] = useState(5);
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setContactName('');
    setContactEmail('');
    setContactPhone('');
    setCountry('India');
    setWebsite('');
    setLeadTimeDays(5);
    setNotes('');
    setActive(true);
  };

  const beginEdit = (s: Supplier) => {
    setEditingId(s.id);
    setName(s.name);
    setContactName(s.contactName);
    setContactEmail(s.contactEmail);
    setContactPhone(s.contactPhone);
    setCountry(s.country);
    setWebsite(s.website);
    setLeadTimeDays(s.leadTimeDays);
    setNotes(s.notes);
    setActive(s.active);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingId || `sup_${slugify(name)}_${Date.now().toString().slice(-4)}`;
    try {
      await saveSupplierAdmin(
        {
          id,
          name: name.trim(),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          country: country.trim(),
          website: website.trim(),
          leadTimeDays,
          notes: notes.trim(),
          active,
        },
        !editingId
      );
      resetForm();
      await onRefresh();
      onToast(editingId ? 'Supplier details updated.' : 'Dropshipping supplier added.', 'success');
    } catch {
      onToast('Unable to save supplier.', 'error');
    }
  };

  const supplierOrders = useMemo(
    () => orders.filter((o) => Boolean(o.supplierId || o.supplierName || o.supplierOrderRef)),
    [orders]
  );

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Dropshipping Network</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Supplier Management & Profit Ledger</h2>
        <p className="text-xs text-[#52504C] mt-0.5">
          Manage vetted manufacturing partners, wholesale costs, shipping costs, supplier references, and real profit margins.
        </p>
      </div>

      <div className="p-4 bg-[#FDF6E8] border border-[#E5CFA0] flex items-start gap-2.5 text-xs text-[#6B4E16]">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>Fulfillment Transparency:</strong> NEXORA records supplier product IDs, wholesale costs,
          shipping fees, supplier order references, tracking numbers, and net profit margins in Cloud Firestore.
          Automated third-party supplier API dispatch is only active when an external supplier webhook/API is connected.
        </span>
      </div>

      {/* Add / Edit Supplier Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-[#E6E2DA] p-6 space-y-4">
        <h3 className="font-display text-2xl text-[#0B0B0D]">
          {editingId ? 'Edit Supplier Profile' : 'Add Dropshipping Supplier'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            required
            placeholder="Supplier Company Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E6E2DA]"
          />
          <input
            type="text"
            required
            placeholder="Account Manager Name *"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E6E2DA]"
          />
          <input
            type="email"
            required
            placeholder="Supplier Email *"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E6E2DA]"
          />
          <input
            type="tel"
            required
            placeholder="Supplier Phone *"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E6E2DA]"
          />
          <input
            type="text"
            required
            placeholder="Origin Country *"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="px-3 py-2 text-sm border border-[#E6E2DA]"
          />
          <input
            type="number"
            min={1}
            max={90}
            placeholder="Lead Time (Days)"
            value={leadTimeDays}
            onChange={(e) => setLeadTimeDays(Number(e.target.value))}
            className="px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
          />
          <input
            type="url"
            placeholder="Portal / Website URL (optional)"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-[#E6E2DA]"
          />
          <input
            type="text"
            placeholder="Fulfillment notes / MOQ / packaging standards"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-[#E6E2DA]"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-xs text-[#3A3835]">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Active Supplier Partner
          </label>
          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-[#E6E2DA] text-xs cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {editingId ? 'Save Supplier Changes' : 'Add Supplier'}
            </button>
          </div>
        </div>
      </form>

      {/* Supplier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {suppliers.length === 0 ? (
          <div className="md:col-span-2 bg-white border border-[#E6E2DA] p-8 text-center text-sm text-[#52504C]">
            No suppliers added yet. Add your first manufacturing or fulfillment partner above.
          </div>
        ) : (
          suppliers.map((s) => (
            <div key={s.id} className="bg-white border border-[#E6E2DA] p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-[#0B0B0D]">{s.name}</p>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-medium border ${
                      s.active
                        ? 'bg-[#EEF6F0] text-[#245A31] border-[#C9E2CF]'
                        : 'bg-[#F2EFE9] text-[#6B6760] border-[#E6E2DA]'
                    }`}
                  >
                    {s.active ? 'Active' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-[#52504C]">
                  {s.contactName} · {s.contactEmail} · {s.contactPhone}
                </p>
                <p className="text-xs text-[#78746C]">
                  {s.country} · Lead time: {s.leadTimeDays} days
                  {s.website ? ` · ${s.website}` : ''}
                </p>
                {s.notes && <p className="text-xs text-[#52504C] pt-1">{s.notes}</p>}
              </div>
              <div className="flex items-center gap-4 pt-2 border-t border-[#F2EFE9]">
                <button
                  type="button"
                  onClick={() => beginEdit(s)}
                  className="inline-flex items-center gap-1 text-xs text-[#0B0B0D] hover:text-[#9F7C38] cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteSupplierAdmin(s.id);
                    await onRefresh();
                    onToast(`Removed supplier ${s.name}.`);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-[#A33B2E] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Product Unit Profit Matrix */}
      <div className="bg-white border border-[#E6E2DA]">
        <div className="p-5 border-b border-[#EFECE5]">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Product Cost & Profit Calculator</h3>
          <p className="text-xs text-[#6B6760]">
            Private wholesale cost vs. retail price margins across mapped products.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EFECE5] text-[#6B6760] bg-[#FAFAF8]">
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">Supplier</th>
                <th className="py-3 px-4 font-medium">Supplier SKU</th>
                <th className="py-3 px-4 font-medium text-right">Retail (INR)</th>
                <th className="py-3 px-4 font-medium text-right">Product Cost</th>
                <th className="py-3 px-4 font-medium text-right">Shipping Cost</th>
                <th className="py-3 px-4 font-medium text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EFE9]">
              {products.map((p) => {
                const link = productSuppliers[p.id];
                const calc = link
                  ? calculateSupplierProfit(p.priceINR, link.supplierCostINR, link.supplierShippingINR)
                  : null;
                return (
                  <tr key={p.id}>
                    <td className="py-3 px-4 font-medium text-[#0B0B0D]">{p.name}</td>
                    <td className="py-3 px-4 text-[#52504C]">{link?.supplierName || 'Unassigned'}</td>
                    <td className="py-3 px-4 font-mono-num text-[#6B6760]">
                      {link?.supplierProductId || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">
                      {formatCurrency(p.priceINR, 'INR')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">
                      {link ? formatCurrency(link.supplierCostINR, 'INR') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">
                      {link ? formatCurrency(link.supplierShippingINR, 'INR') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">
                      {calc ? (
                        <span className={calc.netProfitINR >= 0 ? 'text-[#245A31] font-semibold' : 'text-[#A33B2E] font-semibold'}>
                          {formatCurrency(calc.netProfitINR, 'INR')} ({calc.marginPercent}%)
                        </span>
                      ) : (
                        <span className="text-[#8A857C]">Set in Products</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supplier Order Fulfillment Ledger */}
      <div className="bg-white border border-[#E6E2DA]">
        <div className="p-5 border-b border-[#EFECE5]">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Assigned Order Fulfillment Ledger</h3>
          <p className="text-xs text-[#6B6760]">
            Orders linked to suppliers with supplier order references, tracking IDs, and net profit.
          </p>
        </div>
        {supplierOrders.length === 0 ? (
          <p className="p-6 text-xs text-[#6B6760]">
            No orders have been assigned to a supplier yet. Assign suppliers inside Order Management.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EFECE5] text-[#6B6760] bg-[#FAFAF8]">
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-4 font-medium">Supplier</th>
                  <th className="py-3 px-4 font-medium">Supplier Ref</th>
                  <th className="py-3 px-4 font-medium">Tracking</th>
                  <th className="py-3 px-4 font-medium text-right">Order Total</th>
                  <th className="py-3 px-4 font-medium text-right">Supplier Cost</th>
                  <th className="py-3 px-4 font-medium text-right">Net Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE9]">
                {supplierOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 px-4 font-mono-num font-medium text-[#0B0B0D]">{o.orderNumber}</td>
                    <td className="py-3 px-4 text-[#52504C]">{o.supplierName || '—'}</td>
                    <td className="py-3 px-4 font-mono-num text-[#52504C]">{o.supplierOrderRef || '—'}</td>
                    <td className="py-3 px-4 font-mono-num text-[#52504C]">{o.supplierTrackingNumber || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono-num">{formatCurrency(o.total, o.currency)}</td>
                    <td className="py-3 px-4 text-right font-mono-num">
                      {formatCurrency(o.supplierTotalCost, o.currency)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#245A31]">
                      {formatCurrency(o.estimatedProfit, o.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminCouponsPanel: React.FC<{
  coupons: Coupon[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, tone?: 'neutral' | 'success' | 'error') => void;
}> = ({ coupons, onRefresh, onToast }) => {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState(10);
  const [minOrderINR, setMinOrderINR] = useState(2000);
  const [maxUses, setMaxUses] = useState(100);
  const [expiresAt, setExpiresAt] = useState('2027-12-31');

  const resetForm = () => {
    setEditingCode(null);
    setCode('');
    setDiscountType('percentage');
    setDiscountValue(10);
    setMinOrderINR(2000);
    setMaxUses(100);
    setExpiresAt('2027-12-31');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = (editingCode || code).trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
    if (clean.length < 2) {
      onToast('Coupon code must be at least 2 alphanumeric characters.', 'error');
      return;
    }
    const existing = coupons.find((c) => c.id === clean);
    try {
      await saveCouponAdmin(
        {
          id: clean,
          code: clean,
          discountType,
          discountValue,
          minOrderINR,
          minOrderUSD: Math.round(minOrderINR / 84.5),
          maxUses,
          usedCount: existing?.usedCount || 0,
          active: existing ? existing.active : true,
          expiresAt,
        },
        !editingCode
      );
      resetForm();
      await onRefresh();
      onToast(editingCode ? `Coupon ${clean} updated.` : `Coupon ${clean} created.`, 'success');
    } catch {
      onToast('Unable to save coupon.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">Promotions</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Coupon Management</h2>
        <p className="text-xs text-[#52504C] mt-0.5">
          Create percentage or fixed promotional codes verified live during checkout.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#E6E2DA] p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label className="block text-[11px] text-[#52504C] mb-1">Coupon Code *</label>
          <input
            type="text"
            required
            disabled={Boolean(editingCode)}
            placeholder="e.g. NEXORA10"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="w-full px-3 py-2 text-sm font-mono-num uppercase border border-[#E6E2DA] disabled:bg-[#F2EFE9]"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#52504C] mb-1">Discount Type</label>
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
            className="w-full px-3 py-2 text-sm bg-white border border-[#E6E2DA]"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount (INR)</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[#52504C] mb-1">
            {discountType === 'percentage' ? 'Discount (%)' : 'Discount Amount (INR)'}
          </label>
          <input
            type="number"
            min={1}
            max={discountType === 'percentage' ? 90 : 100000}
            required
            value={discountValue}
            onChange={(e) => setDiscountValue(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#52504C] mb-1">Minimum Order (INR)</label>
          <input
            type="number"
            min={0}
            value={minOrderINR}
            onChange={(e) => setMinOrderINR(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#52504C] mb-1">Max Redemptions</label>
          <input
            type="number"
            min={1}
            value={maxUses}
            onChange={(e) => setMaxUses(Number(e.target.value))}
            className="w-full px-3 py-2 text-sm font-mono-num border border-[#E6E2DA]"
          />
        </div>
        <div>
          <label className="block text-[11px] text-[#52504C] mb-1">Expiry Date</label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#E6E2DA]"
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
          <button type="submit" className="px-5 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer">
            {editingCode ? 'Update Coupon' : 'Create Coupon'}
          </button>
          {editingCode && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 border border-[#E6E2DA] text-xs cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="bg-white border border-[#E6E2DA] divide-y divide-[#F2EFE9]">
        {coupons.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#52504C]">No coupons created yet.</p>
        ) : (
          coupons.map((c) => {
            const isExpired = Boolean(c.expiresAt && Date.parse(c.expiresAt) < Date.now());
            return (
              <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-mono-num text-sm font-semibold text-[#0B0B0D]">
                      {c.code} ·{' '}
                      {c.discountType === 'percentage'
                        ? `${c.discountValue}% off`
                        : formatCurrency(c.discountValue, 'INR')}
                    </p>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-medium border ${
                        !c.active || isExpired
                          ? 'bg-[#FDF2F2] text-[#A33B2E] border-[#ECC8C4]'
                          : 'bg-[#EEF6F0] text-[#245A31] border-[#C9E2CF]'
                      }`}
                    >
                      {isExpired ? 'Expired' : c.active ? 'Active' : 'Disabled'}
                    </span>
                  </div>
                  <p className="text-xs text-[#52504C] mt-0.5">
                    Used {c.usedCount}/{c.maxUses} · Min {formatCurrency(c.minOrderINR, 'INR')} /{' '}
                    {formatCurrency(c.minOrderUSD, 'USD')} · Expires {c.expiresAt || 'Never'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCode(c.code);
                      setCode(c.code);
                      setDiscountType(c.discountType);
                      setDiscountValue(c.discountValue);
                      setMinOrderINR(c.minOrderINR);
                      setMaxUses(c.maxUses);
                      setExpiresAt(c.expiresAt);
                    }}
                    aria-label={`Edit coupon ${c.code}`}
                    className="p-1.5 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await saveCouponAdmin({ ...c, active: !c.active }, false);
                      await onRefresh();
                      onToast(`Coupon ${c.code} ${c.active ? 'disabled' : 'enabled'}.`);
                    }}
                    className="px-3 py-1.5 border border-[#E6E2DA] text-xs hover:border-[#0B0B0D] cursor-pointer"
                  >
                    {c.active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCouponAdmin(c.id);
                      await onRefresh();
                      onToast(`Deleted coupon ${c.code}.`);
                    }}
                    aria-label={`Delete coupon ${c.code}`}
                    className="p-1.5 text-[#52504C] hover:text-[#A33B2E] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const AdminCustomersPanel: React.FC<{
  customers: UserProfile[];
  orders: Order[];
  usdToInr: number;
  onInspectOrder: (orderId: string) => void;
}> = ({ customers, orders, usdToInr, onInspectOrder }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUid, setExpandedUid] = useState<string | null>(null);

  const summaries = useMemo(
    () => buildCustomerSummaries(customers, orders, usdToInr, searchQuery),
    [customers, orders, usdToInr, searchQuery]
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#9F7C38]">CRM & Retention</p>
        <h2 className="font-display text-3xl text-[#0B0B0D]">Customer Management</h2>
        <p className="text-xs text-[#52504C] mt-0.5">
          Search registered NEXORA accounts, review total lifetime spend, and inspect customer order history.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="w-3.5 h-3.5 text-[#78746C] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search customers by name, email, or phone..."
          aria-label="Search customers"
          className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
        />
      </div>

      <div className="bg-white border border-[#E6E2DA] overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#E6E2DA] text-xs text-[#6B6760] bg-[#FAFAF8]">
              <th className="py-3 px-4 font-medium">Customer</th>
              <th className="py-3 px-4 font-medium">Contact</th>
              <th className="py-3 px-4 font-medium text-right">Orders</th>
              <th className="py-3 px-4 font-medium text-right">Total Purchases</th>
              <th className="py-3 px-4 font-medium text-right">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EFE9]">
            {summaries.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-sm text-[#52504C]">
                  {customers.length === 0
                    ? 'No registered customers in Cloud Firestore yet.'
                    : 'No customers match your search.'}
                </td>
              </tr>
            ) : (
              summaries.map(({ customer, orders: custOrders, orderCount, totalSpentINR, lastOrderDate }) => {
                const isOpen = expandedUid === customer.uid;
                return (
                  <React.Fragment key={customer.uid}>
                    <tr className="hover:bg-[#FAFAF8]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0B0B0D] text-xs sm:text-sm">
                          {customer.displayName}
                        </p>
                        <p className="text-[11px] text-[#78746C]">
                          {customer.addresses.length} saved address(es)
                          {lastOrderDate ? ` · Last order ${new Date(lastOrderDate).toLocaleDateString()}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#52504C]">
                        <p>{customer.email}</p>
                        <p className="font-mono-num text-[#78746C]">{customer.phone || '—'}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-xs sm:text-sm">
                        {orderCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-[#0B0B0D] text-xs sm:text-sm">
                        {formatCurrency(totalSpentINR, 'INR')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setExpandedUid(isOpen ? null : customer.uid)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#9F7C38] hover:text-[#0B0B0D] cursor-pointer"
                        >
                          <span>{isOpen ? 'Hide' : 'Details'}</span>
                          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[#FAFAF8]">
                        <td colSpan={5} className="p-4 border-t border-[#EFECE5] space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div>
                              <p className="font-semibold uppercase tracking-[0.12em] text-[#6B6760] mb-1.5">
                                Saved Addresses
                              </p>
                              {customer.addresses.length === 0 ? (
                                <p className="text-[#78746C]">No saved addresses on file.</p>
                              ) : (
                                <div className="space-y-1.5">
                                  {customer.addresses.map((addr) => (
                                    <div key={addr.id} className="p-2.5 bg-white border border-[#E6E2DA]">
                                      <p className="font-medium text-[#0B0B0D]">
                                        {addr.label} — {addr.fullName}
                                      </p>
                                      <p className="text-[#52504C]">
                                        {addr.line1}, {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="font-semibold uppercase tracking-[0.12em] text-[#6B6760] mb-1.5">
                                Order History ({custOrders.length})
                              </p>
                              {custOrders.length === 0 ? (
                                <p className="text-[#78746C]">No orders placed by this customer yet.</p>
                              ) : (
                                <div className="space-y-1.5">
                                  {custOrders.map((ord) => (
                                    <div
                                      key={ord.id}
                                      className="p-2.5 bg-white border border-[#E6E2DA] flex items-center justify-between gap-2"
                                    >
                                      <div>
                                        <p className="font-mono-num font-semibold text-[#0B0B0D]">
                                          {ord.orderNumber}
                                        </p>
                                        <p className="text-[11px] text-[#6B6760]">
                                          {new Date(ord.createdAt).toLocaleDateString()} · {ord.status}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-3">
                                        <span className="font-mono-num font-medium">
                                          {formatCurrency(ord.total, ord.currency)}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => onInspectOrder(ord.id)}
                                          className="text-[#9F7C38] hover:text-[#0B0B0D] font-medium cursor-pointer"
                                        >
                                          Open
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
