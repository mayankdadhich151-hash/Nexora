import React from 'react';
import { Globe } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';

export const CurrencySwitcher: React.FC<{ variant?: 'light' | 'dark' }> = ({ variant = 'light' }) => {
  const { currency, setCurrency, rateMeta } = useCurrency();

  const isDark = variant === 'dark';
  const rateTitle = `Live FX: 1 USD = ₹${rateMeta.usdToInr.toFixed(2)} (${rateMeta.live ? rateMeta.provider : 'standard rate'})`;

  return (
    <div
      className={`inline-flex items-center gap-0.5 sm:gap-1 p-0.5 border shrink-0 ${
        isDark ? 'border-white/20 bg-white/5' : 'border-[#E6E2DA] bg-[#F2EFE9]/70'
      }`}
      role="group"
      aria-label="Currency selector"
      title={rateTitle}
    >
      <Globe
        className={`hidden sm:block w-3.5 h-3.5 ml-1.5 mr-0.5 shrink-0 ${isDark ? 'text-white/70' : 'text-[#52504C]'}`}
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => setCurrency('INR')}
        aria-pressed={currency === 'INR'}
        aria-label="Switch currency to Indian Rupee (INR)"
        className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          currency === 'INR'
            ? isDark
              ? 'bg-white text-[#0B0B0D]'
              : 'bg-[#0B0B0D] text-white'
            : isDark
              ? 'text-white/75 hover:text-white'
              : 'text-[#52504C] hover:text-[#0B0B0D]'
        }`}
      >
        INR ₹
      </button>
      <button
        type="button"
        onClick={() => setCurrency('USD')}
        aria-pressed={currency === 'USD'}
        aria-label="Switch currency to US Dollar (USD)"
        className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          currency === 'USD'
            ? isDark
              ? 'bg-white text-[#0B0B0D]'
              : 'bg-[#0B0B0D] text-white'
            : isDark
              ? 'text-white/75 hover:text-white'
              : 'text-[#52504C] hover:text-[#0B0B0D]'
        }`}
      >
        USD $
      </button>
    </div>
  );
};
