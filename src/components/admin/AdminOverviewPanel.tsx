import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AdminOverviewMetrics } from '../../utils/adminAnalytics';
import type { Order, PaymentGatewayConfig } from '../../types/commerce';
import { formatCurrency } from '../../utils/commerce';

interface AdminOverviewPanelProps {
  metrics: AdminOverviewMetrics;
  recentOrders: Order[];
  gatewayConfig: PaymentGatewayConfig | null;
  catalogSource: 'firestore' | 'baseline';
  onNavigateTab: (tab: string) => void;
  onInspectOrder: (orderId: string) => void;
}

function statusBadgeClass(status: string): string {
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

export const AdminOverviewPanel: React.FC<AdminOverviewPanelProps> = ({
  metrics,
  recentOrders,
  gatewayConfig,
  catalogSource,
  onNavigateTab,
  onInspectOrder,
}) => {
  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(metrics.totalRevenueINR, 'INR'),
      sub: `${formatCurrency(metrics.totalRevenueUSD, 'USD')} eq. · Est. profit ${formatCurrency(metrics.estimatedProfitINR, 'INR')}`,
      icon: <IndianRupee className="w-4 h-4 text-[#B8934A]" />,
      actionTab: 'orders',
    },
    {
      label: 'Total Orders',
      value: String(metrics.totalOrders),
      sub:
        metrics.averageOrderValueINR > 0
          ? `Avg. order ${formatCurrency(metrics.averageOrderValueINR, 'INR')}`
          : 'Awaiting verified orders',
      icon: <Package className="w-4 h-4 text-[#B8934A]" />,
      actionTab: 'orders',
    },
    {
      label: 'Pending Orders',
      value: String(metrics.pendingOrders),
      sub: `${metrics.cancelledOrders} cancelled`,
      icon: <Clock className="w-4 h-4 text-[#B8934A]" />,
      actionTab: 'orders',
    },
    {
      label: 'Delivered Orders',
      value: String(metrics.deliveredOrders),
      sub:
        metrics.totalOrders > 0
          ? `${Math.round((metrics.deliveredOrders / metrics.totalOrders) * 100)}% completion rate`
          : 'Live Firestore count',
      icon: <CheckCircle2 className="w-4 h-4 text-[#245A31]" />,
      actionTab: 'orders',
    },
    {
      label: 'Total Customers',
      value: String(metrics.totalCustomers),
      sub: 'Registered Firebase accounts',
      icon: <Users className="w-4 h-4 text-[#B8934A]" />,
      actionTab: 'customers',
    },
    {
      label: 'Total Products',
      value: String(metrics.totalProducts),
      sub:
        metrics.lowStockCount + metrics.outOfStockCount > 0
          ? `${metrics.lowStockCount} low stock · ${metrics.outOfStockCount} out of stock`
          : catalogSource === 'firestore'
            ? 'Synced with Cloud Firestore'
            : 'Launch baseline active',
      icon: <Boxes className="w-4 h-4 text-[#B8934A]" />,
      actionTab: 'inventory',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9F7C38]">Executive Overview</p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#0B0B0D] mt-0.5">
            Store Performance & Analytics
          </h1>
          <p className="text-xs text-[#52504C] mt-1">
            All revenue, order, customer, and product figures are computed directly from Cloud Firestore.
          </p>
        </div>

        {(metrics.lowStockCount > 0 || metrics.outOfStockCount > 0) && (
          <button
            type="button"
            onClick={() => onNavigateTab('inventory')}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#FDF6E8] border border-[#E5CFA0] text-xs font-medium text-[#7A5919] hover:bg-[#FAF0D7] transition-colors cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>
              {metrics.lowStockCount} Low Stock · {metrics.outOfStockCount} Out of Stock
            </span>
          </button>
        )}
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigateTab(card.actionTab)}
            className="text-left bg-white border border-[#E6E2DA] p-5 hover:border-[#C6A25A] transition-colors group cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#6B6760]">
                {card.label}
              </span>
              <span className="p-2 bg-[#FAFAF8] border border-[#EFECE5] group-hover:border-[#C6A25A]/50 transition-colors">
                {card.icon}
              </span>
            </div>
            <p className="mt-3 font-mono-num text-2xl sm:text-3xl font-semibold text-[#0B0B0D]">
              {card.value}
            </p>
            <p className="mt-1.5 text-xs text-[#6B6760] truncate">{card.sub}</p>
          </button>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Daily Revenue Area Chart */}
        <div className="xl:col-span-7 bg-white border border-[#E6E2DA] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl text-[#0B0B0D]">Sales Revenue Trend</h2>
              <p className="text-xs text-[#6B6760]">Daily non-cancelled revenue (INR equivalent)</p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#B8934A]" />
          </div>

          {metrics.salesSeries.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-6 border border-dashed border-[#E6E2DA] bg-[#FAFAF8]">
              <p className="text-sm font-medium text-[#0B0B0D]">No Order Revenue Recorded Yet</p>
              <p className="text-xs text-[#6B6760] mt-1 max-w-sm">
                Real daily sales curves will render automatically as customers complete verified orders.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.salesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6B6760' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#6B6760' }} />
                  <Tooltip
                    formatter={(val) => [formatCurrency(Number(val ?? 0), 'INR'), 'Revenue']}
                    contentStyle={{
                      backgroundColor: '#0B0B0D',
                      border: '1px solid #C6A25A',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenueINR"
                    stroke="#0B0B0D"
                    strokeWidth={2}
                    fill="#C6A25A"
                    fillOpacity={0.25}
                    name="Revenue (INR)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Order Status Breakdown Chart */}
        <div className="xl:col-span-5 bg-white border border-[#E6E2DA] p-6 space-y-4">
          <div>
            <h2 className="font-display text-2xl text-[#0B0B0D]">Order Pipeline</h2>
            <p className="text-xs text-[#6B6760]">Live distribution across fulfillment stages</p>
          </div>

          {metrics.totalOrders === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center px-6 border border-dashed border-[#E6E2DA] bg-[#FAFAF8]">
              <p className="text-sm font-medium text-[#0B0B0D]">Pipeline Empty</p>
              <p className="text-xs text-[#6B6760] mt-1">
                Order stage counts update in real time once orders are placed.
              </p>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.statusBreakdown} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#6B6760' }} />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={96}
                    tick={{ fontSize: 11, fill: '#3A3835' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0B0D',
                      border: '1px solid #C6A25A',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#0B0B0D" radius={[0, 2, 2, 0]} name="Orders" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders & Best-Selling Products */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Orders Table */}
        <div className="xl:col-span-7 bg-white border border-[#E6E2DA]">
          <div className="p-5 border-b border-[#EFECE5] flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl text-[#0B0B0D]">Recent Orders</h2>
              <p className="text-xs text-[#6B6760]">Latest transactions from Cloud Firestore</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B0B0D] hover:text-[#9F7C38] cursor-pointer"
            >
              View All
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B6760]">
              No customer orders have been placed yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EFECE5] text-[#6B6760] bg-[#FAFAF8]">
                    <th className="py-3 px-4 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EFE9]">
                  {recentOrders.slice(0, 6).map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3 px-4">
                        <p className="font-mono-num font-semibold text-[#0B0B0D]">{o.orderNumber}</p>
                        <p className="text-[11px] text-[#78746C]">
                          {new Date(o.createdAt).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#0B0B0D]">{o.customerName}</p>
                        <p className="text-[11px] text-[#78746C]">{o.country}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 border text-[11px] font-medium ${statusBadgeClass(o.status)}`}
                        >
                          {o.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-medium text-[#0B0B0D]">
                        {formatCurrency(o.total, o.currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectOrder(o.id)}
                          className="text-[#9F7C38] hover:text-[#0B0B0D] font-medium cursor-pointer"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Best-Selling Products */}
        <div className="xl:col-span-5 bg-white border border-[#E6E2DA]">
          <div className="p-5 border-b border-[#EFECE5] flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl text-[#0B0B0D]">Best-Selling Products</h2>
              <p className="text-xs text-[#6B6760]">Ranked by real units sold</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('products')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B0B0D] hover:text-[#9F7C38] cursor-pointer"
            >
              Catalog
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {metrics.bestSellingProducts.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B6760]">
              Best-selling rankings will appear automatically from completed order items.
            </div>
          ) : (
            <div className="divide-y divide-[#F2EFE9]">
              {metrics.bestSellingProducts.slice(0, 6).map((item, idx) => (
                <div key={item.productId} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num text-xs text-[#9F7C38] w-4 shrink-0">
                      {idx + 1}.
                    </span>
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-10 h-10 object-cover border border-[#E6E2DA] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-[#F2EFE9] border border-[#E6E2DA] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#0B0B0D] truncate">{item.name}</p>
                      <p className="text-[11px] text-[#6B6760]">
                        {item.unitsSold} unit(s) · {item.ordersCount} order(s)
                      </p>
                    </div>
                  </div>
                  <p className="font-mono-num text-xs font-semibold text-[#0B0B0D] shrink-0">
                    {formatCurrency(item.revenueINR, 'INR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Payment Gateway & Platform Readiness */}
      <div className="bg-white border border-[#E6E2DA] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-[#0B0B0D]">
            Payment Gateways & Fulfillment Readiness
          </h2>
          <span className="text-[11px] uppercase tracking-[0.14em] text-[#6B6760]">
            Server-Verified Only · Zero Simulated Payments
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-[#FAFAF8] border border-[#E6E2DA] space-y-1">
            <p className="font-semibold text-[#0B0B0D]">Razorpay (India)</p>
            <p className={gatewayConfig?.razorpay.configured ? 'text-[#245A31] font-medium' : 'text-[#9F7C38]'}>
              {gatewayConfig?.razorpay.configured ? 'Configured & Live' : 'Server Env Vars Required'}
            </p>
            <p className="font-mono-num text-[11px] text-[#6B6760] pt-1">
              RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET
            </p>
          </div>

          <div className="p-4 bg-[#FAFAF8] border border-[#E6E2DA] space-y-1">
            <p className="font-semibold text-[#0B0B0D]">Stripe (International)</p>
            <p className={gatewayConfig?.stripe.configured ? 'text-[#245A31] font-medium' : 'text-[#9F7C38]'}>
              {gatewayConfig?.stripe.configured ? 'Configured & Live' : 'Server Env Vars Required'}
            </p>
            <p className="font-mono-num text-[11px] text-[#6B6760] pt-1">
              STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
            </p>
          </div>

          <div className="p-4 bg-[#FAFAF8] border border-[#E6E2DA] space-y-1">
            <p className="font-semibold text-[#0B0B0D]">Cash on Delivery (India)</p>
            <p className="text-[#245A31] font-medium">
              Active (Orders ≤ ₹{(gatewayConfig?.cod.maxOrderINR || 50000).toLocaleString('en-IN')})
            </p>
            <p className="text-[11px] text-[#6B6760] pt-1">
              Enforced atomically in Cloud Firestore security rules
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
