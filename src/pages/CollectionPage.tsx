import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useRouter } from '../context/RouterContext';
import { useCurrency } from '../context/CurrencyContext';
import { searchAndFilterProducts } from '../utils/commerce';
import { ProductCard } from '../components/ProductCard';

interface CollectionPageProps {
  slug?: string;
}

export const CollectionPage: React.FC<CollectionPageProps> = ({ slug }) => {
  const { products, categories } = useStore();
  const { navigate, setPageMeta } = useRouter();
  const { currency, usdToInr } = useCurrency();

  const activeCategorySlug = slug || 'all';
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'newest'>('relevance');

  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === activeCategorySlug || c.id === activeCategorySlug),
    [categories, activeCategorySlug]
  );

  useEffect(() => {
    const title = activeCategory
      ? `${activeCategory.name} — NEXORA`
      : 'All Collections — NEXORA';
    const description =
      activeCategory?.description ||
      'Explore all NEXORA luxury collections across fashion, electronics, homeware, and lifestyle.';
    setPageMeta({ title, description, jsonLd: null });
  }, [activeCategory, setPageMeta]);

  const displayedProducts = useMemo(
    () =>
      searchAndFilterProducts(products, '', {
        categorySlugOrId: activeCategorySlug,
        sortBy,
        currency,
        usdToInr,
      }),
    [products, activeCategorySlug, sortBy, currency, usdToInr]
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E6E2DA]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">NEXORA Collection</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#0B0B0D]">
            {activeCategory ? activeCategory.name : 'All Collections'}
          </h1>
          <p className="text-sm text-[#52504C] leading-relaxed">
            {activeCategory
              ? activeCategory.description
              : 'Every NEXORA piece is crafted around enduring materials, restrained silhouette, and global usability.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              navigate(
                activeCategorySlug === 'all'
                  ? '/search'
                  : `/search?category=${encodeURIComponent(activeCategorySlug)}`
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E6E2DA] bg-white text-xs font-medium text-[#0B0B0D] hover:border-[#0B0B0D] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            Price & Advanced Filters
          </button>

          <label htmlFor="collection-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="collection-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3.5 py-2.5 bg-white border border-[#E6E2DA] text-xs font-medium text-[#0B0B0D] focus:outline-none focus:border-[#0B0B0D]"
          >
            <option value="relevance">Sort: Curated</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest Releases</option>
          </select>
        </div>
      </div>

      {/* Category Switcher Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            activeCategorySlug === 'all'
              ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
              : 'bg-white text-[#52504C] border-[#E6E2DA] hover:border-[#0B0B0D] hover:text-[#0B0B0D]'
          }`}
        >
          All Products
        </button>
        {categories.map((cat) => {
          const active = activeCategorySlug === cat.slug || activeCategorySlug === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/collections/${cat.slug}`)}
              className={`px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                  : 'bg-white text-[#52504C] border-[#E6E2DA] hover:border-[#0B0B0D] hover:text-[#0B0B0D]'
              }`}
            >
              {cat.name}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-[#6B6760] tabular-nums">
        Showing {displayedProducts.length} product{displayedProducts.length === 1 ? '' : 's'} · Priced in {currency}
      </p>

      {displayedProducts.length === 0 ? (
        <div className="bg-white border border-[#E6E2DA] p-12 text-center space-y-4">
          <p className="font-display text-2xl text-[#0B0B0D]">No pieces in this category yet</p>
          <p className="text-sm text-[#52504C]">
            Browse all available NEXORA collections or search the full catalog.
          </p>
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="px-6 py-2.5 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
          >
            View All Products
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {displayedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};
