import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCurrency } from '../context/CurrencyContext';
import { useRouter } from '../context/RouterContext';
import { searchAndFilterProducts } from '../utils/commerce';
import { ResilientImage } from './ResilientImage';

interface PredictiveSearchProps {
  onNavigateComplete?: () => void;
  placeholder?: string;
  className?: string;
}

export const PredictiveSearch: React.FC<PredictiveSearchProps> = ({
  onNavigateComplete,
  placeholder = 'Search NEXORA...',
  className = '',
}) => {
  const { products } = useStore();
  const { formatPrice, currency, usdToInr } = useCurrency();
  const { navigate } = useRouter();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => {
    if (!query.trim()) return [];
    return searchAndFilterProducts(products, query, { currency, usdToInr }).slice(0, 5);
  }, [products, query, currency, usdToInr]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const submitSearch = (targetQuery: string) => {
    const clean = targetQuery.trim();
    setOpen(false);
    setActiveIndex(-1);
    navigate(clean ? `/search?q=${encodeURIComponent(clean)}` : '/search');
    onNavigateComplete?.();
  };

  const handleSelectProduct = (slug: string) => {
    setOpen(false);
    setActiveIndex(-1);
    setQuery('');
    navigate(`/product/${slug}`);
    onNavigateComplete?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && e.key === 'ArrowDown' && suggestions.length > 0) {
      setOpen(true);
      setActiveIndex(0);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelectProduct(suggestions[activeIndex].slug);
      } else {
        submitSearch(query);
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitSearch(query);
        }}
        role="search"
        aria-label="Predictive product search"
        className="relative flex items-center"
      >
        <Search
          className="w-4 h-4 text-[#52504C] absolute left-3 pointer-events-none"
          aria-hidden="true"
        />
        <input
          type="text"
          role="searchbox"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => {
            if (query.trim()) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Search NEXORA products"
          aria-expanded={open && query.trim().length > 0}
          aria-autocomplete="list"
          className="w-full pl-9 pr-8 py-2 text-sm bg-[#F2EFE9]/75 border border-[#E6E2DA] text-[#0B0B0D] placeholder:text-[#78746C] focus:outline-none focus:border-[#0B0B0D] focus:bg-white transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setOpen(false);
            }}
            aria-label="Clear search query"
            className="absolute right-2.5 p-1 text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {open && query.trim().length > 0 && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-[#E6E2DA] shadow-xl z-50 overflow-hidden min-w-[290px]"
        >
          {suggestions.length > 0 ? (
            <>
              <div className="divide-y divide-[#F2EFE9]">
                {suggestions.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={idx === activeIndex}
                    onClick={() => handleSelectProduct(item.slug)}
                    className={`w-full flex items-center gap-3.5 p-3 text-left transition-colors cursor-pointer ${
                      idx === activeIndex ? 'bg-[#F2EFE9]' : 'hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <div className="w-12 h-12 shrink-0 bg-[#F2EFE9] overflow-hidden border border-[#E6E2DA]">
                      <ResilientImage
                        src={item.images[0]}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#0B0B0D] truncate">{item.name}</p>
                      <p className="text-xs text-[#52504C] truncate mt-0.5">
                        {item.categoryName} · {item.stock > 0 ? 'In stock' : 'Sold out'}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-medium text-[#0B0B0D] whitespace-nowrap shrink-0">
                      {formatPrice(item.priceINR)}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => submitSearch(query)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] transition-colors cursor-pointer"
              >
                <span className="truncate">View all results for &ldquo;{query.trim()}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-2" />
              </button>
            </>
          ) : (
            <div className="p-4 text-center space-y-2">
              <p className="text-sm text-[#52504C]">No immediate matches for &ldquo;{query.trim()}&rdquo;</p>
              <button
                type="button"
                onClick={() => submitSearch(query)}
                className="text-xs font-medium text-[#B8934A] hover:underline cursor-pointer"
              >
                Browse full catalog with filters
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
