import React from 'react';
import { useRouter } from '../context/RouterContext';
import { useCurrency } from '../context/CurrencyContext';

export const Footer: React.FC = () => {
  const { navigate } = useRouter();
  const { currency, rateMeta } = useCurrency();

  const link = (to: string, label: string) => (
    <a
      href={to}
      onClick={(e) => {
        e.preventDefault();
        navigate(to);
      }}
      className="text-sm text-[#B8B4AC] hover:text-white transition-colors"
    >
      {label}
    </a>
  );

  return (
    <footer className="bg-[#0B0B0D] text-[#FAFAF8] border-t border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="font-display text-2xl tracking-[0.22em] text-white"
            >
              NEXORA
            </a>
            <p className="text-sm text-[#C6A25A] tracking-wide">Discover More. Live Better.</p>
            <p className="text-sm text-[#A5A199] leading-relaxed max-w-xs">
              Curated luxury everyday essentials designed for modern living across India and international destinations.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-[0.14em] uppercase text-white/90">
              Collections
            </h3>
            <ul className="space-y-2.5">
              <li>{link('/collections/fashion-accessories', 'Fashion & Accessories')}</li>
              <li>{link('/collections/electronics-gadgets', 'Electronics & Gadgets')}</li>
              <li>{link('/collections/home-kitchen', 'Home & Kitchen')}</li>
              <li>{link('/collections/beauty-lifestyle', 'Beauty & Lifestyle')}</li>
              <li>{link('/search', 'Search Catalog')}</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-[0.14em] uppercase text-white/90">
              Client Services
            </h3>
            <ul className="space-y-2.5">
              <li>{link('/track', 'Track Your Order')}</li>
              <li>{link('/account', 'Customer Account')}</li>
              <li>{link('/about', 'About Us')}</li>
              <li>{link('/contact', 'Contact Us')}</li>
              <li>{link('/admin', 'Merchant Portal')}</li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-[0.14em] uppercase text-white/90">
              Policies & Legal
            </h3>
            <ul className="space-y-2.5">
              <li>{link('/shipping-policy', 'Shipping Policy')}</li>
              <li>{link('/refund-policy', 'Refund & Return Policy')}</li>
              <li>{link('/privacy-policy', 'Privacy Policy')}</li>
              <li>{link('/terms', 'Terms & Conditions')}</li>
            </ul>
          </div>
        </div>

        <div className="mt-14 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#8E8A82]">
          <p>© {new Date().getFullYear()} NEXORA Commerce. All rights reserved.</p>
          <p className="font-mono-num">
            Active Currency: {currency} · 1 USD = ₹{rateMeta.usdToInr.toFixed(2)} · India & Global Shipping
          </p>
        </div>
      </div>
    </footer>
  );
};
