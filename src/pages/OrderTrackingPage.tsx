import React, { useEffect, useState } from 'react';
import { Check, Package, Search, Truck, XCircle } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useCurrency } from '../context/CurrencyContext';
import { lookupOrderTracking } from '../services/firestoreService';
import { ORDER_STATUS_FLOW, type OrderTrackingRecord } from '../types/commerce';

export const OrderTrackingPage: React.FC = () => {
  const { queryParams, setPageMeta } = useRouter();
  const { formatNative } = useCurrency();

  const [orderNumber, setOrderNumber] = useState(queryParams.get('order') || '');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [record, setRecord] = useState<OrderTrackingRecord | null>(null);

  useEffect(() => {
    setPageMeta({
      title: 'Track Your Order — NEXORA',
      description: 'Track your NEXORA order in real time using your Order ID and registered email or mobile number.',
      jsonLd: null,
    });
  }, [setPageMeta]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setRecord(null);

    const cleanOrder = orderNumber.trim().toUpperCase();
    const cleanContact = contact.trim();
    if (cleanOrder.length < 4) {
      setErrorMsg('Please enter a valid NEXORA Order ID (e.g., NXR-2026-XXXXX).');
      return;
    }
    if (cleanContact.length < 5) {
      setErrorMsg('Please enter the email address or mobile number registered with this order.');
      return;
    }

    setLoading(true);
    try {
      const res = await lookupOrderTracking(cleanOrder, cleanContact);
      if (!res.found) {
        setErrorMsg(`No order found matching "${cleanOrder}". Please double-check your Order ID.`);
      } else if (!res.verified) {
        setErrorMsg('The email or mobile number does not match this order.');
      } else if (res.record) {
        setRecord(res.record);
      }
    } catch {
      setErrorMsg('Unable to look up tracking details right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const activeStepIndex = record
    ? record.status === 'Pending'
      ? 0
      : ORDER_STATUS_FLOW.indexOf(record.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-10">
      <div className="text-center space-y-2.5">
        <p className="text-xs tracking-[0.22em] uppercase text-[#9F7C38]">Real-Time Fulfillment</p>
        <h1 className="font-display text-4xl sm:text-5xl text-[#0B0B0D]">Track Your Order</h1>
        <p className="text-sm text-[#52504C] max-w-lg mx-auto">
          Enter your NEXORA Order ID along with your registered email address or mobile number to view
          live dispatch milestones.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white border border-[#E6E2DA] p-7 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-order-id" className="block text-xs font-medium text-[#3A3835] mb-1.5">
              Order ID *
            </label>
            <input
              id="track-order-id"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
              placeholder="NXR-2026-XXXXX"
              className="w-full px-3.5 py-2.5 font-mono-num uppercase text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
            />
          </div>

          <div>
            <label htmlFor="track-contact" className="block text-xs font-medium text-[#3A3835] mb-1.5">
              Registered Email or Mobile *
            </label>
            <input
              id="track-contact"
              type="text"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="name@email.com or +91 9876543210"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-[#FDF2F2] border border-[#E8C5C5] text-xs text-[#8E2A22]">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full sm:w-auto px-7 py-3 bg-[#0B0B0D] text-white text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#232327] transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Search className="w-4 h-4" aria-hidden="true" />
          <span>{loading ? 'Locating Order...' : 'Track Order'}</span>
        </button>
      </form>

      {record && (
        <div className="bg-white border border-[#E6E2DA] p-7 sm:p-8 space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#F2EFE9]">
            <div>
              <p className="text-xs text-[#6B6760]">Order Reference</p>
              <p className="font-mono-num text-xl font-semibold text-[#0B0B0D] mt-0.5">
                {record.orderNumber}
              </p>
              <p className="text-xs text-[#52504C] mt-1">
                Placed {new Date(record.createdAt).toLocaleString()} · {record.itemCount} item(s) ·{' '}
                {record.country}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#6B6760]">Current Status</p>
              <p className="text-base font-semibold text-[#9F7C38] mt-0.5">{record.status}</p>
              <p className="font-mono-num text-sm text-[#0B0B0D] mt-1">
                {formatNative(record.total, record.currency)}
              </p>
            </div>
          </div>

          {record.status === 'Cancelled' ? (
            <div className="p-5 bg-[#FDF2F2] border border-[#E8C5C5] flex items-center gap-3 text-sm text-[#8E2A22]">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>This order has been cancelled. If prepaid, any eligible refund follows our Refund Policy.</span>
            </div>
          ) : (
            <ol className="space-y-4">
              {ORDER_STATUS_FLOW.map((step, idx) => {
                const completed = idx <= activeStepIndex;
                const current = idx === activeStepIndex;
                return (
                  <li key={step} className="flex items-start gap-4">
                    <div
                      className={`w-7 h-7 shrink-0 flex items-center justify-center border text-xs font-mono-num ${
                        completed
                          ? 'bg-[#0B0B0D] border-[#0B0B0D] text-white'
                          : 'bg-[#FAFAF8] border-[#DCD6CA] text-[#8A857C]'
                      }`}
                    >
                      {completed ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <div className="pt-0.5">
                      <p
                        className={`text-sm font-medium ${
                          current
                            ? 'text-[#9F7C38]'
                            : completed
                              ? 'text-[#0B0B0D]'
                              : 'text-[#8A857C]'
                        }`}
                      >
                        {step}
                      </p>
                      {current && (
                        <p className="text-xs text-[#52504C] mt-0.5">
                          Last updated {new Date(record.updatedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          <div className="pt-5 border-t border-[#F2EFE9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#52504C]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#9F7C38]" aria-hidden="true" />
              <span>
                Courier Tracking Number:{' '}
                <strong className="font-mono-num text-[#0B0B0D]">
                  {record.supplierTrackingNumber || 'Will be assigned upon dispatch'}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[#9F7C38]" aria-hidden="true" />
              <span>Destination: {record.country}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
