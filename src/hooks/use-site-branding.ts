'use client';

import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/browser-client';

export interface SiteBrandingConfig {
  storeName?: string;
  tagline?: string;
  logo?: string;
  favicon?: string;
}

export const SITE_BRANDING_QUERY_KEY = ['public', 'site-config'] as const;

async function fetchPublicSiteBranding(signal?: AbortSignal): Promise<SiteBrandingConfig> {
  const res = await api.get<SiteBrandingConfig>('/public/site-config', { signal });
  return res.data ?? {};
}

export function useSiteBranding(syncFavicon = false) {
  const query = useQuery({
    queryKey: SITE_BRANDING_QUERY_KEY,
    queryFn: ({ signal }) => fetchPublicSiteBranding(signal),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const storeName = query.data?.storeName?.trim() || 'DIANO';
  const logoUrl = query.data?.logo?.trim() || '';
  const faviconUrl = query.data?.favicon?.trim() || '';

  useEffect(() => {
    if (!syncFavicon || !faviconUrl || typeof document === 'undefined') return;

    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = faviconUrl;
  }, [syncFavicon, faviconUrl]);

  return {
    storeName,
    logoUrl,
    faviconUrl,
    isLoading: query.isLoading,
  };
}

