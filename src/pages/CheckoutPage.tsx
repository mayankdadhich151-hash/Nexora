import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCurrency } from '../context/CurrencyContext';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import {
  calculateCartTotals,
  convertFromINR,
  evaluateCoupon,
  generateOrderNumber,
  SUPPORTED_COUNTRIES,
  validateCheckoutForm,
  type CheckoutFormInput,
} from '../utils/commerce';
import { createOrderAtomic, lookupCouponByCode } from '../services/firestoreService';
import type { Coupon, PaymentGatewayConfig, PaymentMethod } from '../types/commerce';
import { ResilientImage } from '../components/ResilientImage';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

async function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (window.Razorpay) return true;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export const CheckoutPage: React.FC = () => {
  const { cart, clearCart, pushToast, setAuthModalOpen } = useStore();
  const { currency, usdToInr, formatPrice, formatNative } = useCurrency();
  const { user, profile } = useAuth();
  const { navigate, queryParams, setPageMeta } = useRouter();

  const [form, setForm] = useState<CheckoutFormInput>({
    customerName: profile?.displayName || user?.displayName || '',
    customerEmail: user?.email || '',
    customerPhone: profile?.phone || '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: currency === 'INR' ? 'India' : 'United States',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof CheckoutFormInput, string>>>({});
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    totalFormatted: string;
    paymentMethod: PaymentMethod;
    paymentStatus: string;
  } | null>(null);

  useEffect(() => {
    setPageMeta({
      title: 'Checkout — NEXORA',
      description: 'Complete your NEXORA order with verified Razorpay, Stripe, or eligible Indian Cash on Delivery.',
      jsonLd: null,
    });
  }, [setPageMeta]);

  useEffect(() => {
    if (user || profile) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || profile?.displayName || user?.displayName || '',
        customerEmail: prev.customerEmail || user?.email || '',
        customerPhone: prev.customerPhone || profile?.phone || '',
      }));
    }
  }, [user, profile]);

  useEffect(() => {
    let mounted = true;
    async function loadGatewayConfig() {
      try {
        const res = await fetch('/api/payments/config');
        if (!res.ok) return;
        const data = (await res.json()) as PaymentGatewayConfig;
        if (mounted) setGatewayConfig(data);
      } catch {
        // ignore network hiccup
      }
    }
    void loadGatewayConfig();
    return () => {
      mounted = false;
    };
  }, []);

  // Verify returning Stripe checkout session if present in query params
  useEffect(() => {
    const sessionId = queryParams.get('stripe_session_id');
    if (!sessionId) return;
    let active = true;
    async function verifyStripeReturn() {
      try {
        const res = await fetch(
          `/api/payments/stripe/verify-session?session_id=${encodeURIComponent(sessionId || '')}`
        );
        const data = (await res.json()) as { verified?: boolean; paymentReference?: string; error?: string };
        if (!active) return;
        if (data.verified) {
          pushToast(`Stripe payment verified (${data.paymentReference}).`, 'success');
        } else {
          pushToast(data.error || 'Stripe payment was not completed.', 'error');
        }
      } catch {
        if (active) pushToast('Unable to verify Stripe session.', 'error');
      }
    }
    void verifyStripeReturn();
    return () => {
      active = false;
    };
  }, [queryParams, pushToast]);

  const isIndia = form.country === 'India';
  const totals = calculateCartTotals(cart, currency, usdToInr, form.country, appliedCoupon);

  useEffect(() => {
    if (!isIndia && paymentMethod !== 'STRIPE') {
      setPaymentMethod('STRIPE');
    } else if (isIndia && paymentMethod === 'STRIPE') {
      setPaymentMethod(totals.codEligible ? 'COD' : 'RAZORPAY');
    }
  }, [isIndia, totals.codEligible, paymentMethod]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponMessage('');
    if (!couponInput.trim()) return;
    setCheckingCoupon(true);
    try {
      const found = await lookupCouponByCode(couponInput);
      const evalRes = evaluateCoupon(found, totals.subtotal, currency, usdToInr);
      if (!evalRes.valid || !found) {
        setAppliedCoupon(null);
        setCouponMessage(evalRes.reason || 'Invalid coupon code.');
      } else {
        setAppliedCoupon(found);
        setCouponMessage(
          `Coupon ${found.code} applied — saving ${formatNative(evalRes.discountAmount)}.`
        );
      }
    } catch {
      setCouponMessage('Unable to validate coupon code right now.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const persistVerifiedOrder = async (
    orderNumber: string,
    method: PaymentMethod,
    paymentStatus: 'pending' | 'verified',
    paymentReference: string
  ) => {
    if (!user) return;
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await createOrderAtomic(
      {
        id: orderId,
        orderNumber,
        userId: user.uid,
        customerName: form.customerName.trim(),
        customerEmail: form.customerEmail.trim(),
        customerPhone: form.customerPhone.trim(),
        shippingAddress: {
          line1: form.line1.trim(),
          ...(form.line2?.trim() ? { line2: form.line2.trim() } : {}),
          city: form.city.trim(),
          state: form.state.trim(),
          postalCode: form.postalCode.trim(),
        },
        country: form.country,
        currency,
        items: cart.map((item) => ({
          productId: item.productId,
          name: item.name,
          image: item.image,
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor,
          quantity: item.quantity,
          unitPrice: convertFromINR(item.priceINR, currency, usdToInr),
          unitPriceINR: item.priceINR,
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        couponCode: appliedCoupon?.code || '',
        shippingFee: totals.shippingFee,
        total: totals.total,
        paymentMethod: method,
        paymentStatus,
        paymentReference,
        status: 'Order Placed',
        supplierId: '',
        supplierName: '',
        supplierOrderStatus: 'Pending Assignment',
        supplierTrackingNumber: '',
        supplierTotalCost: 0,
        estimatedProfit: 0,
      },
      appliedCoupon
    );

    clearCart();
    setConfirmedOrder({
      orderNumber,
      totalFormatted: formatNative(totals.total),
      paymentMethod: method,
      paymentStatus,
    });
    pushToast(`Order ${orderNumber} placed successfully.`, 'success');
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGatewayNotice('');

    if (cart.length === 0) {
      pushToast('Your shopping bag is empty.', 'error');
      return;
    }

    const validation = validateCheckoutForm(form);
    setErrors(validation.errors);
    if (!validation.valid) {
      pushToast('Please complete all required shipping fields.', 'error');
      return;
    }

    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      pushToast('Please sign in with a verified account to complete checkout.');
      return;
    }

    const orderNumber = generateOrderNumber();
    setSubmitting(true);

    try {
      if (paymentMethod === 'COD') {
        if (!totals.codEligible) {
          setGatewayNotice('Cash on Delivery is available only for eligible Indian orders up to ₹50,000.');
          setSubmitting(false);
          return;
        }
        await persistVerifiedOrder(orderNumber, 'COD', 'pending', 'COD-ELIGIBLE-INDIA');
        return;
      }

      if (paymentMethod === 'RAZORPAY') {
        const orderRes = await fetch('/api/payments/razorpay/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ amountINR: totals.totalINR, receipt: orderNumber }),
        });
        const orderData = (await orderRes.json()) as {
          orderId?: string;
          amount?: number;
          keyId?: string;
          error?: string;
          requiredEnvVars?: string[];
        };

        if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
          setGatewayNotice(
            `${orderData.error || 'Razorpay gateway is not configured.'}${
              orderData.requiredEnvVars
                ? ` Required server environment variables: ${orderData.requiredEnvVars.join(', ')}.`
                : ''
            }`
          );
          setSubmitting(false);
          return;
        }

        const loaded = await loadRazorpayCheckoutScript();
        if (!loaded || !window.Razorpay) {
          setGatewayNotice('Unable to load Razorpay Checkout script. Please check your network connection.');
          setSubmitting(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amount,
          currency: 'INR',
          name: 'NEXORA',
          description: `Order ${orderNumber}`,
          order_id: orderData.orderId,
          prefill: {
            name: form.customerName,
            email: form.customerEmail,
            contact: form.customerPhone,
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await fetch('/api/payments/razorpay/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(response),
              });
              const verifyData = (await verifyRes.json()) as {
                verified?: boolean;
                paymentReference?: string;
                error?: string;
              };
              if (!verifyRes.ok || !verifyData.verified || !verifyData.paymentReference) {
                setGatewayNotice(verifyData.error || 'Razorpay payment verification failed.');
                return;
              }
              await persistVerifiedOrder(
                orderNumber,
                'RAZORPAY',
                'verified',
                verifyData.paymentReference
              );
            } catch {
              setGatewayNotice('Payment verification encountered an error. No order was confirmed.');
            } finally {
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => setSubmitting(false),
          },
        });
        rzp.open();
        return;
      }

      if (paymentMethod === 'STRIPE') {
        const amountUSD =
          currency === 'USD' ? totals.total : convertFromINR(totals.totalINR, 'USD', usdToInr);
        const stripeRes = await fetch('/api/payments/stripe/create-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountUSD,
            orderNumber,
            customerEmail: form.customerEmail,
            originUrl: window.location.origin,
          }),
        });
        const stripeData = (await stripeRes.json()) as {
          url?: string;
          error?: string;
          requiredEnvVars?: string[];
        };
        if (!stripeRes.ok || !stripeData.url) {
          setGatewayNotice(
            `${stripeData.error || 'Stripe gateway is not configured.'}${
              stripeData.requiredEnvVars
                ? ` Required server environment variables: ${stripeData.requiredEnvVars.join(', ')}.`
                : ''
            }`
          );
          setSubmitting(false);
          return;
        }
        window.location.assign(stripeData.url);
      }
    } catch {
      setGatewayNotice('Checkout could not be completed. Please try again.');
    } finally {
      if (paymentMethod !== 'RAZORPAY') {
        setSubmitting(false);
      }
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-white border border-[#E6E2DA] p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3 text-[#245A31]">
            <CheckCircle2 className="w-7 h-7" />
            <span className="text-xs font-semibold tracking-[0.16em] uppercase">Order Confirmed</span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-4xl text-[#0B0B0D]">Thank You for Your Order</h1>
            <p className="text-sm text-[#52504C] leading-relaxed">
              Your order has been recorded in Cloud Firestore with status <strong>Order Placed</strong>.
              You can track every milestone in real time using your Order ID and registered email or mobile number.
            </p>
          </div>

          <div className="bg-[#FAFAF8] border border-[#E6E2DA] p-5 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#52504C]">Order ID</span>
              <span className="font-mono-num font-semibold text-[#0B0B0D]">{confirmedOrder.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52504C]">Payment Method</span>
              <span className="font-medium text-[#0B0B0D]">
                {confirmedOrder.paymentMethod} ({confirmedOrder.paymentStatus})
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E6E2DA]">
              <span className="text-[#52504C]">Order Total</span>
              <span className="font-mono-num font-semibold text-[#0B0B0D]">{confirmedOrder.totalFormatted}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(`/track?order=${encodeURIComponent(confirmedOrder.orderNumber)}`)}
              className="px-6 py-3 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] cursor-pointer"
            >
              Track This Order
            </button>
            <button
              type="button"
              onClick={() => navigate('/collections')}
              className="px-6 py-3 border border-[#E6E2DA] text-[#0B0B0D] text-sm font-medium hover:border-[#0B0B0D] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="pb-8 border-b border-[#E6E2DA]">
        <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">Secure Checkout</p>
        <h1 className="mt-1 font-display text-4xl sm:text-5xl text-[#0B0B0D]">Complete Your Order</h1>
      </div>

      {cart.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E6E2DA] p-12 text-center space-y-4">
          <p className="font-display text-2xl text-[#0B0B0D]">Your bag is currently empty</p>
          <p className="text-sm text-[#52504C]">Add products to your shopping bag before proceeding to checkout.</p>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="px-6 py-3 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
          >
            Explore Collections
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Checkout Form */}
          <form onSubmit={handleCheckoutSubmit} className="lg:col-span-7 space-y-8" noValidate>
            {!user && (
              <div className="p-5 bg-[#F2EFE9] border border-[#E6E2DA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-sm text-[#3A3835]">
                  Sign in to place your verified order, save addresses, and sync order history.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-5 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sign In Now
                </button>
              </div>
            )}

            {/* Saved Addresses Quick Fill */}
            {profile && profile.addresses.length > 0 && (
              <div className="bg-white border border-[#E6E2DA] p-6 space-y-3">
                <h2 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#0B0B0D]">
                  Saved Addresses
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {profile.addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() =>
                        setForm({
                          customerName: addr.fullName,
                          customerEmail: user?.email || form.customerEmail,
                          customerPhone: addr.phone,
                          line1: addr.line1,
                          line2: addr.line2 || '',
                          city: addr.city,
                          state: addr.state,
                          postalCode: addr.postalCode,
                          country: addr.country,
                        })
                      }
                      className="text-left p-3.5 border border-[#E6E2DA] hover:border-[#0B0B0D] transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#0B0B0D]">{addr.label}</p>
                      <p className="text-xs text-[#52504C] mt-1">
                        {addr.line1}, {addr.city}, {addr.country}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Contact & Shipping */}
            <div className="bg-white border border-[#E6E2DA] p-7 space-y-5">
              <h2 className="font-display text-2xl text-[#0B0B0D]">1. Contact & Shipping Details</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="chk-name" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="chk-name"
                    type="text"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.customerName && <p className="mt-1 text-xs text-[#A33B2E]">{errors.customerName}</p>}
                </div>

                <div>
                  <label htmlFor="chk-email" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    value={form.customerEmail}
                    onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.customerEmail && <p className="mt-1 text-xs text-[#A33B2E]">{errors.customerEmail}</p>}
                </div>

                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.customerPhone && <p className="mt-1 text-xs text-[#A33B2E]">{errors.customerPhone}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="chk-country" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Country / Region *
                  </label>
                  <select
                    id="chk-country"
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  >
                    {SUPPORTED_COUNTRIES.map((country) => (
                      <option key={country} value={country}>
                        {country}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="chk-line1" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Street Address *
                  </label>
                  <input
                    id="chk-line1"
                    type="text"
                    placeholder="Building, street, locality"
                    value={form.line1}
                    onChange={(e) => setForm({ ...form, line1: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.line1 && <p className="mt-1 text-xs text-[#A33B2E]">{errors.line1}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="chk-line2" className="block text-xs font-medium text-[#3A3835] mb-1">
                    Apartment, Suite, Landmark (Optional)
                  </label>
                  <input
                    id="chk-line2"
                    type="text"
                    value={form.line2 || ''}
                    onChange={(e) => setForm({ ...form, line2: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                </div>

                <div>
                  <label htmlFor="chk-city" className="block text-xs font-medium text-[#3A3835] mb-1">
                    City *
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.city && <p className="mt-1 text-xs text-[#A33B2E]">{errors.city}</p>}
                </div>

                <div>
                  <label htmlFor="chk-state" className="block text-xs font-medium text-[#3A3835] mb-1">
                    State / Province *
                  </label>
                  <input
                    id="chk-state"
                    type="text"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.state && <p className="mt-1 text-xs text-[#A33B2E]">{errors.state}</p>}
                </div>

                <div>
                  <label htmlFor="chk-postal" className="block text-xs font-medium text-[#3A3835] mb-1">
                    PIN / Postal Code *
                  </label>
                  <input
                    id="chk-postal"
                    type="text"
                    value={form.postalCode}
                    onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                  {errors.postalCode && <p className="mt-1 text-xs text-[#A33B2E]">{errors.postalCode}</p>}
                </div>
              </div>
            </div>

            {/* Payment Selection */}
            <div className="bg-white border border-[#E6E2DA] p-7 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl text-[#0B0B0D]">2. Payment Method</h2>
                <span className="inline-flex items-center gap-1 text-xs text-[#52504C]">
                  <Lock className="w-3.5 h-3.5 text-[#9F7C38]" aria-hidden="true" />
                  Server-verified payments
                </span>
              </div>

              <div className="space-y-3">
                {isIndia ? (
                  <>
                    <label
                      className={`flex items-start gap-3 p-4 border cursor-pointer ${
                        paymentMethod === 'RAZORPAY' ? 'border-[#0B0B0D] bg-[#FAFAF8]' : 'border-[#E6E2DA]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'RAZORPAY'}
                        onChange={() => setPaymentMethod('RAZORPAY')}
                        className="mt-1 accent-[#0B0B0D]"
                      />
                      <div className="flex-1 text-sm">
                        <p className="font-medium text-[#0B0B0D]">Razorpay (UPI, Cards, NetBanking — India)</p>
                        <p className="text-xs text-[#52504C] mt-0.5">
                          {gatewayConfig?.razorpay.configured
                            ? 'Gateway active — verified via server HMAC-SHA256 signature.'
                            : 'Requires server environment variables: RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'}
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-3 p-4 border ${
                        totals.codEligible ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                      } ${
                        paymentMethod === 'COD' ? 'border-[#0B0B0D] bg-[#FAFAF8]' : 'border-[#E6E2DA]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        disabled={!totals.codEligible}
                        checked={paymentMethod === 'COD'}
                        onChange={() => setPaymentMethod('COD')}
                        className="mt-1 accent-[#0B0B0D]"
                      />
                      <div className="flex-1 text-sm">
                        <p className="font-medium text-[#0B0B0D]">Cash on Delivery (Eligible Indian Orders)</p>
                        <p className="text-xs text-[#52504C] mt-0.5">
                          {totals.codEligible
                            ? 'Pay in cash or UPI upon delivery. Eligible on Indian orders up to ₹50,000.'
                            : 'Order exceeds the ₹50,000 COD threshold.'}
                        </p>
                      </div>
                    </label>
                  </>
                ) : (
                  <label className="flex items-start gap-3 p-4 border border-[#0B0B0D] bg-[#FAFAF8] cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'STRIPE'}
                      onChange={() => setPaymentMethod('STRIPE')}
                      className="mt-1 accent-[#0B0B0D]"
                    />
                    <div className="flex-1 text-sm">
                      <p className="font-medium text-[#0B0B0D]">Stripe International Checkout (Cards, Apple Pay)</p>
                      <p className="text-xs text-[#52504C] mt-0.5">
                        {gatewayConfig?.stripe.configured
                          ? 'Gateway active — verified via Stripe server-side session retrieval.'
                          : 'Requires server environment variable: STRIPE_SECRET_KEY (and STRIPE_WEBHOOK_SECRET).'}
                      </p>
                    </div>
                  </label>
                )}
              </div>

              {gatewayNotice && (
                <div className="p-4 bg-[#FDF6E8] border border-[#E5CFA0] flex items-start gap-2.5 text-xs text-[#6B4E16]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{gatewayNotice}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Processing...'
                  : paymentMethod === 'COD'
                    ? `Place COD Order · ${formatNative(totals.total)}`
                    : paymentMethod === 'RAZORPAY'
                      ? `Pay with Razorpay · ${formatNative(totals.total)}`
                      : `Continue to Stripe · ${formatNative(totals.total)}`}
              </button>
            </div>
          </form>

          {/* Right Order Summary */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E6E2DA] p-7 space-y-6">
            <h2 className="font-display text-2xl text-[#0B0B0D]">Order Summary</h2>

            <div className="divide-y divide-[#F2EFE9] max-h-80 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div
                  key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                  className="py-3.5 flex items-center gap-3.5"
                >
                  <div className="w-14 h-14 bg-[#F2EFE9] shrink-0 overflow-hidden">
                    <ResilientImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#0B0B0D] truncate">{item.name}</p>
                    <p className="text-xs text-[#6B6760]">
                      {item.selectedSize} · {item.selectedColor} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-mono-num text-sm text-[#0B0B0D] shrink-0">
                    {formatPrice(item.priceINR * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon Application */}
            <form onSubmit={handleApplyCoupon} className="pt-4 border-t border-[#F2EFE9] space-y-2">
              <label htmlFor="coupon-code" className="block text-xs font-medium text-[#3A3835]">
                Discount Coupon
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#78746C] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    id="coupon-code"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="w-full pl-9 pr-3 py-2 text-sm font-mono-num uppercase border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={checkingCoupon}
                  className="px-4 py-2 border border-[#0B0B0D] text-xs font-medium text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white transition-colors cursor-pointer"
                >
                  {checkingCoupon ? 'Checking...' : 'Apply'}
                </button>
              </div>
              {couponMessage && (
                <p className={`text-xs ${appliedCoupon ? 'text-[#245A31]' : 'text-[#A33B2E]'}`}>
                  {couponMessage}
                </p>
              )}
            </form>

            {/* Totals Breakdown */}
            <div className="pt-4 border-t border-[#E6E2DA] space-y-2 text-sm">
              <div className="flex justify-between text-[#52504C]">
                <span>Subtotal</span>
                <span className="font-mono-num text-[#0B0B0D]">{formatNative(totals.subtotal)}</span>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#245A31]">
                  <span>Coupon Discount ({appliedCoupon?.code})</span>
                  <span className="font-mono-num">−{formatNative(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#52504C]">
                <span>Shipping ({form.country})</span>
                <span className="font-mono-num text-[#0B0B0D]">
                  {totals.shippingFee === 0 ? 'Complimentary' : formatNative(totals.shippingFee)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E6E2DA] text-base font-semibold text-[#0B0B0D]">
                <span>Total ({currency})</span>
                <span className="font-mono-num">{formatNative(totals.total)}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
