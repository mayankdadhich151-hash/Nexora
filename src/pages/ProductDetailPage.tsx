import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Heart, Minus, Plus, ShieldCheck, Star, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useCurrency } from '../context/CurrencyContext';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { createReview } from '../services/firestoreService';
import { calculateDiscountPercent } from '../utils/commerce';
import { ResilientImage } from '../components/ResilientImage';
import { ProductCard } from '../components/ProductCard';

interface ProductDetailPageProps {
  slug: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ slug }) => {
  const { products, reviews, addToCart, reloadCatalog, pushToast, setAuthModalOpen } = useStore();
  const { currency, convertPrice, formatPrice } = useCurrency();
  const { navigate, setPageMeta } = useRouter();
  const { user, profile, toggleWishlistItem } = useAuth();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (product) {
      setActiveImageIdx(0);
      setSelectedSize(product.sizes[0] || 'One Size');
      setSelectedColor(product.colors[0] || 'Obsidian');
      setQuantity(1);
    }
  }, [product]);

  const productReviews = useMemo(
    () => (product ? reviews.filter((r) => r.productId === product.id) : []),
    [reviews, product]
  );

  const averageRating = useMemo(() => {
    if (productReviews.length === 0) return 0;
    return (
      Math.round(
        (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length) * 10
      ) / 10
    );
  }, [productReviews]);

  useEffect(() => {
    if (!product) return;
    setPageMeta({
      title: `${product.name} — NEXORA`,
      description: product.shortDescription,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        description: product.description,
        image: product.images,
        brand: { '@type': 'Brand', name: 'NEXORA' },
        offers: {
          '@type': 'Offer',
          priceCurrency: currency,
          price: convertPrice(product.priceINR),
          availability:
            product.stock > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
        },
        ...(productReviews.length > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: averageRating,
                reviewCount: productReviews.length,
              },
            }
          : {}),
      },
    });
  }, [product, currency, convertPrice, productReviews.length, averageRating, setPageMeta]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter(
      (p) => p.id !== product.id && p.categoryId === product.categoryId
    );
    const others = products.filter(
      (p) => p.id !== product.id && p.categoryId !== product.categoryId
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [products, product]);

  if (!product) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-24 text-center space-y-4">
        <h1 className="font-display text-4xl text-[#0B0B0D]">Product Not Found</h1>
        <p className="text-sm text-[#52504C]">
          The piece you are looking for may have been retired or moved.
        </p>
        <button
          type="button"
          onClick={() => navigate('/collections')}
          className="px-6 py-3 bg-[#0B0B0D] text-white text-xs font-medium cursor-pointer"
        >
          Return to Collections
        </button>
      </div>
    );
  }

  const discountPct = calculateDiscountPercent(product.originalPriceINR, product.priceINR);
  const inWishlist = Boolean(profile?.wishlist?.includes(product.id));

  const handleAddToCart = () => {
    addToCart(product, {
      size: selectedSize,
      color: selectedColor,
      quantity,
      openDrawer: true,
    });
  };

  const handleBuyNow = () => {
    addToCart(product, {
      size: selectedSize,
      color: selectedColor,
      quantity,
      openDrawer: false,
    });
    navigate('/checkout');
  };

  const handleWishlist = async () => {
    if (!user) {
      setAuthModalOpen(true);
      pushToast('Sign in to save items to your wishlist.');
      return;
    }
    const added = await toggleWishlistItem(product.id);
    pushToast(added ? 'Saved to your wishlist.' : 'Removed from your wishlist.');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      pushToast('Please sign in with a verified account to submit a review.');
      return;
    }
    if (reviewTitle.trim().length < 2 || reviewComment.trim().length < 5) {
      pushToast('Please enter a title and at least 5 characters for your review.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await createReview({
        id: `rev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        productId: product.id,
        userId: user.uid,
        authorName: profile?.displayName || user.displayName || 'Verified Customer',
        rating: reviewRating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
      });
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      await reloadCatalog();
      pushToast('Thank you. Your review has been published.', 'success');
    } catch {
      pushToast(
        'Reviews require this product to be synced in Cloud Firestore. Admin can sync the launch catalog from the Admin Dashboard.',
        'error'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-20">
      <button
        type="button"
        onClick={() => navigate('/collections')}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#52504C] hover:text-[#0B0B0D] cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Collections
      </button>

      {/* Main Contiguous Product Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] bg-[#F2EFE9] border border-[#E6E2DA] overflow-hidden">
            <ResilientImage
              src={product.images[activeImageIdx] || product.images[0]}
              alt={`${product.name} view ${activeImageIdx + 1}`}
              className="w-full h-full object-cover"
            />
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  aria-label={`View image ${idx + 1} of ${product.name}`}
                  className={`w-24 aspect-[4/3] border overflow-hidden shrink-0 cursor-pointer transition-opacity ${
                    idx === activeImageIdx
                      ? 'border-[#0B0B0D] opacity-100'
                      : 'border-[#E6E2DA] opacity-65 hover:opacity-100'
                  }`}
                >
                  <ResilientImage
                    src={img}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E6E2DA] p-7 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#6B6760]">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">SKU {product.sku}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0B0B0D] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-2 text-xs text-[#52504C]">
              {productReviews.length > 0 ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[#B8934A] font-medium">
                    <Star className="w-3.5 h-3.5 fill-[#B8934A]" />
                    <span className="font-mono-num">{averageRating.toFixed(1)}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {productReviews.length} verified review{productReviews.length === 1 ? '' : 's'}
                  </span>
                </>
              ) : (
                <span>No customer reviews yet</span>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#F2EFE9] flex items-baseline gap-3">
            <span className="font-mono-num text-2xl font-semibold text-[#0B0B0D]">
              {formatPrice(product.priceINR)}
            </span>
            {discountPct > 0 && (
              <>
                <span className="font-mono-num text-sm text-[#8A857C] line-through">
                  {formatPrice(product.originalPriceINR)}
                </span>
                <span className="text-xs font-medium text-[#9F7C38]">Save {discountPct}%</span>
              </>
            )}
          </div>

          <p className="text-sm text-[#52504C] leading-relaxed">{product.description}</p>

          {/* Size Selection */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3A3835]">
              Size / Edition: <strong className="text-[#0B0B0D]">{selectedSize}</strong>
            </span>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSelectedSize(size)}
                  className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    selectedSize === size
                      ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                      : 'bg-[#FAFAF8] text-[#3A3835] border-[#E6E2DA] hover:border-[#0B0B0D]'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          {/* Color Selection */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#3A3835]">
              Finish / Color: <strong className="text-[#0B0B0D]">{selectedColor}</strong>
            </span>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`px-3.5 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    selectedColor === color
                      ? 'bg-[#0B0B0D] text-white border-[#0B0B0D]'
                      : 'bg-[#FAFAF8] text-[#3A3835] border-[#E6E2DA] hover:border-[#0B0B0D]'
                  }`}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          {/* Stock & Quantity */}
          <div className="flex items-center justify-between pt-2">
            <div className="inline-flex items-center border border-[#E6E2DA]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-9 h-9 flex items-center justify-center hover:bg-[#F2EFE9] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center font-mono-num text-sm">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                aria-label="Increase quantity"
                className="w-9 h-9 flex items-center justify-center hover:bg-[#F2EFE9] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <span
              className={`text-xs font-medium ${
                product.stock > 0 ? 'text-[#245A31]' : 'text-[#A33B2E]'
              }`}
            >
              {product.stock > 0
                ? `${product.stock} unit${product.stock === 1 ? '' : 's'} available`
                : 'Currently out of stock'}
            </span>
          </div>

          {/* Primary Actions */}
          <div className="space-y-2.5 pt-2">
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={handleAddToCart}
                className="flex-1 py-3.5 px-5 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] transition-colors disabled:opacity-40 cursor-pointer"
              >
                Add to Cart
              </button>
              <button
                type="button"
                onClick={handleWishlist}
                aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                className="px-4 border border-[#E6E2DA] flex items-center justify-center text-[#0B0B0D] hover:border-[#0B0B0D] cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${inWishlist ? 'fill-[#B8934A] text-[#B8934A]' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={handleBuyNow}
              className="w-full py-3.5 px-5 bg-[#B8934A] text-white text-sm font-medium hover:bg-[#9F7C38] transition-colors disabled:opacity-40 cursor-pointer"
            >
              Buy Now
            </button>
          </div>

          <div className="pt-4 border-t border-[#F2EFE9] space-y-2 text-xs text-[#52504C]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#9F7C38] shrink-0" aria-hidden="true" />
              <span>Complimentary India shipping over ₹4,999 · Worldwide courier available</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#9F7C38] shrink-0" aria-hidden="true" />
              <span>Verified Razorpay, Stripe & eligible Indian COD checkout</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-[#9F7C38] shrink-0" aria-hidden="true" />
              <span>14-day hassle-free inspection & return window</span>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="pt-12 border-t border-[#E6E2DA] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-display text-3xl text-[#0B0B0D]">Customer Reviews</h2>
          {productReviews.length === 0 ? (
            <div className="bg-white border border-[#E6E2DA] p-7 text-sm text-[#52504C]">
              No reviews have been submitted for {product.name} yet. Be the first verified client to
              share your impression.
            </div>
          ) : (
            <div className="space-y-4">
              {productReviews.map((rev) => (
                <article key={rev.id} className="bg-white border border-[#E6E2DA] p-6 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-[#B8934A]">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-[#B8934A]' : 'text-[#DCD6CA]'}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#78746C]">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="font-display text-xl text-[#0B0B0D]">{rev.title}</h3>
                  <p className="text-sm text-[#52504C] leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-[#78746C]">— {rev.authorName}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E6E2DA] p-7 space-y-4">
          <h3 className="font-display text-2xl text-[#0B0B0D]">Write a Review</h3>
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-[#3A3835] mb-1.5">Rating</span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setReviewRating(num)}
                    aria-label={`Rate ${num} stars`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        num <= reviewRating ? 'fill-[#B8934A] text-[#B8934A]' : 'text-[#DCD6CA]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="review-title" className="block text-xs font-medium text-[#3A3835] mb-1">
                Review Headline
              </label>
              <input
                id="review-title"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Summarize your impression"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <div>
              <label htmlFor="review-comment" className="block text-xs font-medium text-[#3A3835] mb-1">
                Your Review
              </label>
              <textarea
                id="review-comment"
                required
                minLength={5}
                maxLength={1500}
                rows={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share details on build quality, finish, and delivery experience..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2DA] focus:outline-none focus:border-[#0B0B0D]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-3 bg-[#0B0B0D] text-white text-sm font-medium hover:bg-[#232327] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {submittingReview ? 'Submitting...' : 'Publish Verified Review'}
            </button>
          </form>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-12 border-t border-[#E6E2DA] space-y-8">
          <h2 className="font-display text-3xl text-[#0B0B0D]">Complementary Pieces</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
