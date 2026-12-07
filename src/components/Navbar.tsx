import React, { useState } from 'react';
import { Menu, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/AuthContext';
import { CurrencySwitcher } from './CurrencySwitcher';
import { PredictiveSearch } from './PredictiveSearch';

export const Navbar: React.FC = () => {
  const { pathname, navigate } = useRouter();
  const { cartCount, setCartOpen } = useStore();
  const { user, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Shop', path: '/collections' },
    { label: 'Search', path: '/search' },
    { label: 'Track Order', path: '/track' },
    { label: 'About', path: '/about' },
  ];

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAF8]/95 backdrop-blur-md border-b border-[#E6E2DA]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-1.5 -ml-1.5 text-[#0B0B0D] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleNav('/');
            }}
            className="font-display text-lg sm:text-[26px] font-semibold tracking-[0.14em] sm:tracking-[0.22em] text-[#0B0B0D] whitespace-nowrap shrink-0"
          >
            NEXORA
          </a>
        </div>

        {/* Zone 2: Clean Single-Line Nav Links + Desktop Predictive Search */}
        <div className="hidden lg:flex items-center gap-7 flex-1 justify-center max-w-2xl">
          <nav aria-label="Primary navigation" className="flex items-center gap-6">
            {navItems.map((item) => {
              const active =
                pathname === item.path ||
                (item.path === '/collections' && pathname.startsWith('/collections'));
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(item.path);
                  }}
                  className={`text-sm whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                    active
                      ? 'text-[#0B0B0D] font-medium border-[#B8934A]'
                      : 'text-[#52504C] border-transparent hover:text-[#0B0B0D] hover:border-[#0B0B0D]/30'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            {isAdmin && (
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/admin');
                }}
                className={`inline-flex items-center gap-1 text-sm whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  pathname.startsWith('/admin')
                    ? 'text-[#B8934A] font-medium border-[#B8934A]'
                    : 'text-[#B8934A] border-transparent hover:border-[#B8934A]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Admin
              </a>
            )}
          </nav>

          <PredictiveSearch className="w-64 xl:w-72 shrink-0" />
        </div>

        {/* Zone 3: Currency Switcher + Account + Primary Bag Action */}
        <div className="flex items-center gap-1.5 sm:gap-3.5 shrink-0">
          <CurrencySwitcher />

          <button
            type="button"
            onClick={() => handleNav('/account')}
            aria-label={user ? 'Customer account' : 'Sign in or create account'}
            className="inline-flex items-center gap-1.5 px-1.5 sm:px-2.5 py-2 text-sm text-[#0B0B0D] hover:text-[#B8934A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline text-xs font-medium">
              {user ? (user.displayName?.split(' ')[0] || 'Account') : 'Account'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label={`Open shopping bag with ${cartCount} items`}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 bg-[#0B0B0D] text-white text-xs font-medium hover:bg-[#232327] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Bag</span>
            <span className="font-mono-num text-[#E5C887]">{cartCount}</span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation & Predictive Search Panel */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E6E2DA] bg-[#FAFAF8] px-4 py-4 space-y-4">
          <PredictiveSearch
            onNavigateComplete={() => setMobileMenuOpen(false)}
            placeholder="Search NEXORA catalog..."
          />
          <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[#E6E2DA]">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className="py-3 text-sm font-medium text-[#0B0B0D] hover:text-[#B8934A]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/account"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/account');
              }}
              className="py-3 text-sm font-medium text-[#0B0B0D] hover:text-[#B8934A]"
            >
              {user ? 'My Account & Orders' : 'Sign In / Create Account'}
            </a>
            {isAdmin && (
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/admin');
                }}
                className="py-3 text-sm font-medium text-[#B8934A]"
              >
                Admin Dashboard
              </a>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};
