import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  queryParams: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  setPageMeta: (meta: { title: string; description: string; jsonLd?: Record<string, unknown> | null }) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const nextPath = url.pathname;
    const nextSearch = url.search;
    if (options?.replace) {
      window.history.replaceState({}, '', `${nextPath}${nextSearch}`);
    } else {
      window.history.pushState({}, '', `${nextPath}${nextSearch}`);
    }
    setLocationState({ pathname: nextPath, search: nextSearch });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setPageMeta = useCallback(
    ({ title, description, jsonLd }: { title: string; description: string; jsonLd?: Record<string, unknown> | null }) => {
      document.title = title;
      const setMetaTag = (selector: string, attr: string, content: string) => {
        const el = document.querySelector(selector);
        if (el) el.setAttribute(attr, content);
      };
      setMetaTag('meta[name="description"]', 'content', description);
      setMetaTag('meta[property="og:title"]', 'content', title);
      setMetaTag('meta[property="og:description"]', 'content', description);
      setMetaTag('meta[name="twitter:title"]', 'content', title);
      setMetaTag('meta[name="twitter:description"]', 'content', description);

      let canonical = document.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', `${window.location.origin}${window.location.pathname}`);

      const existingScript = document.getElementById('nexora-dynamic-jsonld');
      if (jsonLd) {
        const script = existingScript || document.createElement('script');
        script.id = 'nexora-dynamic-jsonld';
        script.setAttribute('type', 'application/ld+json');
        script.textContent = JSON.stringify(jsonLd);
        if (!existingScript) document.head.appendChild(script);
      } else if (existingScript) {
        existingScript.remove();
      }
    },
    []
  );

  const queryParams = new URLSearchParams(locationState.search);

  return (
    <RouterContext.Provider
      value={{
        pathname: locationState.pathname,
        search: locationState.search,
        queryParams,
        navigate,
        setPageMeta,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
};

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}
