import React from 'react';
import { Heart, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import type { Product } from '../types/commerce';
import { useCurrency } from '../context/CurrencyContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';
import { calculateDiscountPercent } from '../utils/commerce';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { formatPrice } = useCurrency();
  const { addToCart, setAuthModalOpen, pushToast } = useStore();
  const { user, profile, toggleWishlistItem } = useAuth();
  const { navigate } = useRouter();

  const discountPct = calculateDiscountPercent(product.originalPriceINR, product.priceINR);
  const inWishlist = Boolean(profile?.wishlist?.includes(product.id));

  const handleWishlist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      setAuthModalOpen(true);
      pushToast('Sign in to save items to your wishlist.');
      return;
    }
    const added = await toggleWishlistItem(product.id);
    pushToast(added ? `Saved ${product.name} to wishlist.` : `Removed ${product.name} from wishlist.`);
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, { openDrawer: true });
  };

  return (
    <motion.article
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="group bg-white border border-[#E6E2DA] flex flex-col overflow-hidden transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-[4/3] bg-[#F2EFE9] overflow-hidden">
        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          aria-label={`View ${product.name}`}
          className="block w-full h-full"
        >
          <ResilientImage
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
        </a>

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={inWishlist ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-3 right-3 w-9 h-9 bg-white/90 backdrop-blur-sm border border-[#E6E2DA] flex items-center justify-center text-[#0B0B0D] hover:text-[#B8934A] transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${inWishlist ? 'fill-[#B8934A] text-[#B8934A]' : ''}`} />
        </button>

        {product.stock > 0 && (
          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Quick add ${product.name} to bag`}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-2 bg-[#0B0B0D]/92 text-white text-xs font-medium opacity-95 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-[#B8934A] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Quick Add
          </button>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#6B6760]">
            <span className="truncate">{product.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span className={product.stock > 0 ? 'text-[#52504C]' : 'text-[#A33B2E]'}>
              {product.stock > 0 ? (product.stock <= 10 ? `Only ${product.stock} left` : 'In stock') : 'Sold out'}
            </span>
          </div>

          <h3 className="mt-1.5 font-display text-xl font-medium text-[#0B0B0D] leading-snug">
            <a
              href={`/product/${product.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/product/${product.slug}`);
              }}
              className="hover:text-[#B8934A] transition-colors"
            >
              {product.name}
            </a>
          </h3>

          <p className="mt-1 text-xs text-[#52504C] line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-2 border-t border-[#F2EFE9] flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-mono-num text-[15px] font-medium text-[#0B0B0D]">
              {formatPrice(product.priceINR)}
            </span>
            {discountPct > 0 && (
              <span className="font-mono-num text-xs text-[#8A857C] line-through">
                {formatPrice(product.originalPriceINR)}
              </span>
            )}
          </div>
          {discountPct > 0 && (
            <span className="text-xs font-medium text-[#9F7C38] whitespace-nowrap">
              Save {discountPct}%
            </span>
          )}
        </div>
      </div>
    </motion.article>
  );
};
