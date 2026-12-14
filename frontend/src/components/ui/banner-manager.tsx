"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  AlertBanner,
  type AlertVariant,
} from "@/components/ui/alert-banner";

type BannerOptions = {
  message: string;
  title?: string;
  type?: AlertVariant;
};

type Banner = BannerOptions & { id: number };
type BannerManager = { show: (options: BannerOptions) => number };

const BannerContext = createContext<BannerManager | null>(null);

export function BannerProvider({ children }: { children: ReactNode }) {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [nextId, setNextId] = useState(0);

  const show = useCallback((options: BannerOptions) => {
    const id = nextId + 1;
    setNextId(id);
    setBanners((current) => [...current, { ...options, id }]);
    return id;
  }, [nextId]);

  const dismiss = useCallback((id: number) => {
    setBanners((current) => current.filter((banner) => banner.id !== id));
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <BannerContext.Provider value={value}>
      {children}
      {banners.length ? (
        <div className="banner-region" aria-label="Alerts">
          {banners.map((banner) => (
            <AlertBanner
              key={banner.id}
              message={banner.message}
              title={banner.title}
              type={banner.type}
              onDismiss={() => dismiss(banner.id)}
            />
          ))}
        </div>
      ) : null}
    </BannerContext.Provider>
  );
}

export function useBanners(): BannerManager {
  const context = useContext(BannerContext);
  if (!context) {
    throw new Error("useBanners must be used within BannerProvider.");
  }
  return context;
}
