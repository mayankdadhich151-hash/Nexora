import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CurrencyCode } from '../types/commerce';
import {
  convertFromINR,
  DEFAULT_USD_TO_INR,
  detectDefaultCurrency,
  formatCurrency,
  formatPriceFromINR,
} from '../utils/commerce';

const STORAGE_KEY = 'nexora_currency_preference';

interface CurrencyRateMeta {
  usdToInr: number;
  provider: string;
  live: boolean;
  updatedAt: string;
  detectedCountryCode: string | null;
}

interface CurrencyContextValue {
  currency: CurrencyCode;
  usdToInr: number;
  rateMeta: CurrencyRateMeta;
  setCurrency: (next: CurrencyCode) => void;
  toggleCurrency: () => void;
  convertPrice: (amountINR: number) => number;
  formatPrice: (amountINR: number) => string;
  formatNative: (amount: number, overrideCurrency?: CurrencyCode) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'INR' || saved === 'USD') return saved;
    } catch {
      // ignore storage errors
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return detectDefaultCurrency(null, tz);
  });

  const [rateMeta, setRateMeta] = useState<CurrencyRateMeta>({
    usdToInr: DEFAULT_USD_TO_INR,
    provider: 'fallback',
    live: false,
    updatedAt: new Date().toISOString(),
    detectedCountryCode: null,
  });

  useEffect(() => {
    let active = true;
    async function loadRateAndLocation() {
      try {
        const res = await fetch('/api/currency');
        if (!res.ok) return;
        const data = (await res.json()) as {
          usdToInr?: number;
          provider?: string;
          live?: boolean;
          updatedAt?: string;
          detectedCountryCode?: string | null;
          suggestedCurrency?: CurrencyCode | null;
        };
        if (!active) return;
        if (typeof data.usdToInr === 'number' && data.usdToInr > 10) {
          setRateMeta({
            usdToInr: data.usdToInr,
            provider: data.provider || 'live',
            live: Boolean(data.live),
            updatedAt: data.updatedAt || new Date().toISOString(),
            detectedCountryCode: data.detectedCountryCode || null,
          });
        }
        // Only apply geo-detected default if the shopper has NOT manually toggled currency
        let hasManualPreference = false;
        try {
          const saved = localStorage.getItem(STORAGE_KEY);
          hasManualPreference = saved === 'INR' || saved === 'USD';
        } catch {
          hasManualPreference = false;
        }
        if (!hasManualPreference && data.suggestedCurrency) {
          setCurrencyState(data.suggestedCurrency);
        }
      } catch {
        // Retain fallback rate quietly
      }
    }
    void loadRateAndLocation();
    return () => {
      active = false;
    };
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'INR' ? 'USD' : 'INR');
  }, [currency, setCurrency]);

  const convertPrice = useCallback(
    (amountINR: number) => convertFromINR(amountINR, currency, rateMeta.usdToInr),
    [currency, rateMeta.usdToInr]
  );

  const formatPrice = useCallback(
    (amountINR: number) => formatPriceFromINR(amountINR, currency, rateMeta.usdToInr),
    [currency, rateMeta.usdToInr]
  );

  const formatNative = useCallback(
    (amount: number, overrideCurrency?: CurrencyCode) =>
      formatCurrency(amount, overrideCurrency || currency),
    [currency]
  );

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        usdToInr: rateMeta.usdToInr,
        rateMeta,
        setCurrency,
        toggleCurrency,
        convertPrice,
        formatPrice,
        formatNative,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used inside CurrencyProvider');
  return ctx;
}
