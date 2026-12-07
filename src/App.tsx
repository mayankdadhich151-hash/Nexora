import React from 'react';
import { X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RouterProvider, useRouter } from './context/RouterContext';
import { CurrencyProvider } from './context/CurrencyContext';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { CollectionPage } from './pages/CollectionPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LegalPage } from './pages/LegalPage';

const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 text-xs font-medium shadow-lg border flex items-center justify-between gap-3 ${
            t.tone === 'error'
              ? 'bg-[#8E2A22] text-white border-[#721F18]'
              : t.tone === 'success'
                ? 'bg-[#0B0B0D] text-white border-[#C6A25A]'
                : 'bg-[#0B0B0D] text-white border-white/15'
          }`}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { pathname } = useRouter();
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return (
      <div className="min-h-screen bg-[#F7F5F0] text-[#0B0B0D]">
        <AdminDashboardPage />
        <AuthModal />
        <ToastStack />
      </div>
    );
  }

  let page: React.ReactNode;
  if (clean === '/') {
    page = <HomePage />;
  } else if (clean === '/collections') {
    page = <CollectionPage />;
  } else if (clean.startsWith('/collections/')) {
    page = <CollectionPage slug={decodeURIComponent(clean.replace('/collections/', ''))} />;
  } else if (clean === '/search') {
    page = <SearchResultsPage />;
  } else if (clean.startsWith('/product/')) {
    page = <ProductDetailPage slug={decodeURIComponent(clean.replace('/product/', ''))} />;
  } else if (clean === '/checkout') {
    page = <CheckoutPage />;
  } else if (clean === '/track') {
    page = <OrderTrackingPage />;
  } else if (clean === '/account') {
    page = <AccountPage />;
  } else if (clean === '/about') {
    page = <LegalPage slug="about" />;
  } else if (clean === '/contact') {
    page = <LegalPage slug="contact" />;
  } else if (clean === '/privacy-policy') {
    page = <LegalPage slug="privacy" />;
  } else if (clean === '/terms') {
    page = <LegalPage slug="terms" />;
  } else if (clean === '/shipping-policy') {
    page = <LegalPage slug="shipping" />;
  } else if (clean === '/refund-policy') {
    page = <LegalPage slug="refund" />;
  } else {
    page = <HomePage />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#0B0B0D]">
      <Navbar />
      <main className="flex-1">{page}</main>
      <Footer />
      <CartDrawer />
      <AuthModal />
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <RouterProvider>
        <CurrencyProvider>
          <AuthProvider>
            <StoreProvider>
              <AppRoutes />
            </StoreProvider>
          </AuthProvider>
        </CurrencyProvider>
      </RouterProvider>
    </ErrorBoundary>
  );
}
