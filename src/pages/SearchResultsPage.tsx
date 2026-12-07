import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useRouter } from '../context/RouterContext';
import { useCurrency } from '../context/CurrencyContext';
import { searchAndFilterProducts } from '../utils/commerce';
import { ProductCard } from '../components/ProductCard';

export const SearchResultsPage: React.FC = () => {
  const { products, categories } = useStore();
  const { queryParams, navigate, setPageMeta } = useRouter();
  const { currency, usdToInr, formatNative } = useCurrency();

  const initialQuery = queryParams.get('q') || '';
  const initialCategory = queryParams.get('category') || 'all';

  const [searchText, setSearchText] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'newest'>('relevance');

  useEffect(() => {
    setSearchText(queryParams.get('q') || '');
    const catParam = queryParams.get('category');
    if (catParam) setSelectedCategory(catParam);
  }, [queryParams]);

  // Clear price inputs when currency switches so INR thresholds don't linger in USD mode
  useEffect(() => {
    setMinPrice('');
    setMaxPrice('');
  }, [currency]);

  useEffect(() => {
    const label = searchText.trim()
      ? `Search "${searchText.trim()}" — NEXORA`
      : 'Search Catalog — NEXORA';
    setPageMeta({
      title: label,
      description: 'Search NEXORA luxury products and filter by category and live price range.',
      jsonLd: null,
    });
  }, [searchText, setPageMeta]);

  const parsedMin = minPrice.trim() !== '' && !Number.isNaN(Number(minPrice)) ? Number(minPrice) : null;
  const parsedMax = maxPrice.trim() !== '' && !Number.isNaN(Number(maxPrice)) ? Number(maxPrice) : null;

  const results = useMemo(
    () =>
      searchAndFilterProducts(products, searchText, {
        categorySlugOrId: selectedCategory,
        minPrice: parsedMin,
        maxPrice: parsedMax,
        currency,
        usdToInr,
        sortBy,
        inStockOnly,
      }),
    [products, searchText, selectedCategory, parsedMin, parsedMax, currency, usdToInr, sortBy, inStockOnly]
  );

  const pricePresets =
    currency === 'INR'
      ? [
          { label: 'Under ₹10,000', min: '', max: '10000' },
          { label: '₹10,000 – ₹25,000', min: '10000', max: '25000' },
          { label: 'Over ₹25,000', min: '25000', max: '' },
        ]
      : [
          { label: 'Under $120', min: '', max: '120' },
          { label: '$120 – $300', min: '120', max: '300' },
          { label: 'Over $300', min: '300', max: '' },
        ];

  const handleReset = () => {
    setSearchText('');
    setSelectedCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setSortBy('relevance');
    navigate('/search', { replace: true });
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <div className="pb-8 border-b border-[#E6E2DA] space-y-5">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">Intelligent Search</p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl font-medium text-[#0B0B0D]">
            {searchText.trim() ? `Results for "${searchText.trim()}"` : 'Search Results'}
          </h1>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(
              searchText.trim() ? `/search?q=${encodeURIComponent(searchText.trim())}` : '/search',
              { replace: true }
            );
          }}
          className="flex flex-col sm:flex-row gap-3 max-w-2xl"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#52504C] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              role="searchbox"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search by product name, material, category, or SKU..."
              aria-label="Search results query"
              className="w-full pl-10 pr-4 py-3 bg-white border border-[#E6E2DA] text-sm text-[#0B0B0D] focus:outline-none focus:border-[#0B0B0D]"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </form>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Filters Sidebar */}
        <aside
          aria-label="Search filters"
          className="lg:col-span-3 bg-white border border-[#E6E2DA] p-6 space-y-6"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#F2EFE9]">
            <h2 className="font-sans text-xs font-semibold tracking-[0.14em] uppercase text-[#0B0B0D]">
              Refine Results
            </h2>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs text-[#9F7C38] hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>
          </div>

          {/* Category Filter */}
          <div className="space-y-2.5">
            <label htmlFor="filter-category" className="block text-xs font-medium text-[#3A3835]">
              Category
            </label>
            <select
              id="filter-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2.5 bg-[#FAFAF8] border border-[#E6E2DA] text-sm text-[#0B0B0D] focus:outline-none focus:border-[#0B0B0D]"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range Filter */}
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#3A3835]">Price Range ({currency})</p>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="filter-min-price" className="block text-[11px] text-[#6B6760] mb-1">
                  Min ({currency === 'INR' ? '₹' : '$'})
                </label>
                <input
                  id="filter-min-price"
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E6E2DA] font-mono-num text-sm text-[#0B0B0D] focus:outline-none focus:border-[#0B0B0D]"
                />
              </div>
              <div>
                <label htmlFor="filter-max-price" className="block text-[11px] text-[#6B6760] mb-1">
                  Max ({currency === 'INR' ? '₹' : '$'})
                </label>
                <input
                  id="filter-max-price"
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  className="w-full px-3 py-2 bg-[#FAFAF8] border border-[#E6E2DA] font-mono-num text-sm text-[#0B0B0D] focus:outline-none focus:border-[#0B0B0D]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {pricePresets.map((preset) => {
                const active = minPrice === preset.min && maxPrice === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setMinPrice(preset.min);
                      setMaxPrice(preset.max);
                    }}
                    className={`px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                        : 'bg-[#FAFAF8] text-[#52504C] border-[#E6E2DA] hover:border-[#0B0B0D]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Stock Availability */}
          <label className="flex items-center gap-2.5 text-sm text-[#3A3835] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="w-4 h-4 accent-[#0B0B0D]"
            />
            <span>In stock only</span>
          </label>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#52504C] tabular-nums">
              {results.length} matching product{results.length === 1 ? '' : 's'}
              {parsedMin !== null ? ` · Min ${formatNative(parsedMin)}` : ''}
              {parsedMax !== null ? ` · Max ${formatNative(parsedMax)}` : ''}
            </p>

            <div className="flex items-center gap-2">
              <label htmlFor="search-sort" className="text-xs text-[#52504C]">
                Sort:
              </label>
              <select
                id="search-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="px-3 py-2 bg-white border border-[#E6E2DA] text-xs font-medium text-[#0B0B0D] focus:outline-none focus:border-[#0B0B0D]"
              >
                <option value="relevance">Best Match</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Newest</option>
              </select>
            </div>
          </div>

          {results.length === 0 ? (
            <div className="bg-white border border-[#E6E2DA] p-12 text-center space-y-4">
              <p className="font-display text-2xl text-[#0B0B0D]">No products match your filters</p>
              <p className="text-sm text-[#52504C]">
                Try broadening your price range, switching categories, or clearing the search term.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {results.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
