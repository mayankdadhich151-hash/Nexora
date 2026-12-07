import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { HERO_IMAGE } from '../data/catalogSeed';
import { useStore } from '../context/StoreContext';
import { useRouter } from '../context/RouterContext';
import { useAuth } from '../context/AuthContext';
import { subscribeNewsletter } from '../services/firestoreService';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';

type ShowcaseTab = 'featured' | 'trending' | 'bestSeller' | 'newArrival' | 'specialDeal';

const SHOWCASE_TABS: Array<{ key: ShowcaseTab; label: string }> = [
  { key: 'featured', label: 'Featured' },
  { key: 'trending', label: 'Trending' },
  { key: 'bestSeller', label: 'Best Sellers' },
  { key: 'newArrival', label: 'New Arrivals' },
  { key: 'specialDeal', label: 'Special Offers' },
];

export const HomePage: React.FC = () => {
  const { products, categories, reviews, pushToast, setAuthModalOpen } = useStore();
  const { navigate, setPageMeta } = useRouter();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<ShowcaseTab>('featured');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'NEXORA — Discover More. Live Better.',
      description:
        'Upgrade your everyday with NEXORA. Curated luxury fashion, acoustic electronics, architectural homeware, and botanical lifestyle essentials across India and worldwide.',
      jsonLd: null,
    });
  }, [setPageMeta]);

  const filteredProducts = useMemo(() => {
    const matched = products.filter((p) => Boolean(p[activeTab]));
    return matched.length > 0 ? matched : products;
  }, [products, activeTab]);

  const primaryCategories = useMemo(
    () => categories.filter((c) => c.featured).slice(0, 4),
    [categories]
  );

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newsletterEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      pushToast('Please enter a valid email address.', 'error');
      return;
    }
    if (!user || !user.emailVerified) {
      setAuthModalOpen(true);
      pushToast('Sign in to confirm your private NEXORA dispatch subscription.');
      return;
    }
    setSubscribing(true);
    try {
      await subscribeNewsletter(user.uid, clean);
      setSubscribed(true);
      setNewsletterEmail('');
      pushToast('Welcome to the NEXORA private list.', 'success');
    } catch {
      pushToast('Unable to save subscription right now. Please try again.', 'error');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <div className="bg-[#FAFAF8]">
      {/* Section 1: Full-Screen Luxury Editorial Hero */}
      <section className="relative min-h-[78vh] lg:min-h-[84vh] bg-[#0B0B0D] flex items-center overflow-hidden">
        <div className="absolute inset-0">
          <ResilientImage
            src={HERO_IMAGE}
            alt="NEXORA curated luxury matte black and brushed gold essentials"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D]/92 via-[#0B0B0D]/62 to-[#0B0B0D]/20" />
        </div>

        <div className="relative z-10 max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-10 py-20 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-xl space-y-6"
          >
            <p className="text-xs tracking-[0.26em] uppercase text-[#D8B979]">
              Discover More. Live Better.
            </p>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-[68px] font-medium text-white leading-[1.05] tracking-tight">
              Upgrade Your Everyday.
            </h1>
            <p className="text-base sm:text-lg text-[#D7D3CB] leading-relaxed max-w-lg">
              Architectural timepieces, studio acoustic hardware, matte-black home instruments, and
              small-batch botanical essentials curated for discerning homes across India and worldwide.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/collections')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-white text-[#0B0B0D] text-sm font-medium hover:bg-[#E8D5AE] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Shop Now</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/search')}
                className="inline-flex items-center gap-2 px-7 py-3.5 border border-white/35 text-white text-sm font-medium hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore Collections
              </button>
            </div>

            <div className="pt-6 border-t border-white/15 flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-2 text-xs text-[#C6C1B8]">
              <span className="whitespace-nowrap">India &amp; Global Delivery</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Live INR &amp; USD Rates</span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Eligible Indian COD</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section 2: Curated Collections Showcase (Featured / Trending / Best Sellers / New Arrivals / Offers) */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#E6E2DA]">
          <div className="space-y-2">
            <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">Curated Catalog</p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[#0B0B0D]">
              Objects of Quiet Precision
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Product showcase filters"
            className="flex items-center gap-1 p-1 bg-[#F2EFE9] border border-[#E6E2DA] overflow-x-auto"
          >
            {SHOWCASE_TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B0B0D] text-white'
                      : 'text-[#52504C] hover:text-[#0B0B0D]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-12 text-center">
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="inline-flex items-center gap-2 px-7 py-3 border border-[#0B0B0D] text-[#0B0B0D] text-sm font-medium hover:bg-[#0B0B0D] hover:text-white transition-colors cursor-pointer"
          >
            <span>View Full Collection</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Section 3: Editorial Category Departments */}
      <section className="bg-[#F2EFE9] border-y border-[#E6E2DA] py-20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">Departments</p>
              <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-medium text-[#0B0B0D]">
                Shop by Category
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/search')}
              className="text-sm font-medium text-[#0B0B0D] hover:text-[#B8934A] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <span>Filter by price & category</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {primaryCategories.map((cat) => (
              <a
                key={cat.id}
                href={`/collections/${cat.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/collections/${cat.slug}`);
                }}
                className="group bg-white border border-[#E6E2DA] overflow-hidden flex flex-col hover:shadow-md transition-shadow"
              >
                <div className="aspect-[4/3] bg-[#E8E4DC] overflow-hidden">
                  <ResilientImage
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-display text-2xl font-medium text-[#0B0B0D] group-hover:text-[#B8934A] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="mt-1.5 text-xs text-[#52504C] leading-relaxed line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#0B0B0D]">
                    Explore
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Verified Customer Reviews & Private Newsletter */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Verified Reviews Column */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#9F7C38]">Verified Voices</p>
              <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-medium text-[#0B0B0D]">
                Customer Reviews
              </h2>
            </div>

            {reviews.length === 0 ? (
              <div className="bg-white border border-[#E6E2DA] p-8 space-y-3">
                <p className="font-display text-2xl text-[#0B0B0D]">
                  Authentic Reviews Only
                </p>
                <p className="text-sm text-[#52504C] leading-relaxed max-w-lg">
                  NEXORA never publishes fabricated testimonials. Verified customers can submit their
                  first-hand impressions directly on any product page once signed in.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/collections')}
                  className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#9F7C38] hover:underline cursor-pointer"
                >
                  <span>Browse products to leave a review</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {reviews.slice(0, 4).map((rev) => (
                  <article key={rev.id} className="bg-white border border-[#E6E2DA] p-6 space-y-3">
                    <div className="flex items-center gap-1 text-[#B8934A]" aria-label={`${rev.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-[#B8934A]' : 'text-[#DCD6CA]'}`}
                        />
                      ))}
                    </div>
                    <h3 className="font-display text-xl text-[#0B0B0D]">{rev.title}</h3>
                    <p className="text-sm text-[#52504C] leading-relaxed line-clamp-3">{rev.comment}</p>
                    <p className="text-xs text-[#78746C] pt-1">
                      {rev.authorName} · {new Date(rev.createdAt).toLocaleDateString()}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Newsletter Column */}
          <div className="lg:col-span-5 bg-[#0B0B0D] text-white p-8 sm:p-10 space-y-5">
            <p className="text-xs tracking-[0.22em] uppercase text-[#D8B979]">Private Dispatch</p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-white leading-tight">
              Early Access to Limited Releases
            </h2>
            <p className="text-sm text-[#B8B4AC] leading-relaxed">
              Receive private invitations to seasonal drops, collector editions, and member-only
              shipping privileges across India and international markets.
            </p>

            {subscribed ? (
              <div className="p-4 border border-[#C6A25A]/40 bg-white/5 flex items-center gap-3 text-sm text-[#E8D5AE]">
                <Check className="w-4 h-4 shrink-0" />
                <span>You are subscribed to NEXORA Private Dispatch.</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="space-y-3 pt-1">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address for newsletter
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full px-4 py-3 bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#C6A25A]"
                />
                <button
                  type="submit"
                  disabled={subscribing}
                  className="w-full py-3 px-5 bg-[#C6A25A] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B979] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {subscribing ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
