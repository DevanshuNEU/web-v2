'use client';

import dynamic from 'next/dynamic';
import { usePageLoaded } from '@/hooks/useHydrated';

// sonner is about 9 KB gzipped and nothing shows a toast in the first seconds,
// so it loads once the page has settled instead of with the first download.
const Toaster = dynamic(() => import('@/components/ui/sonner').then((mod) => mod.Toaster), { ssr: false });

export function DeferredToaster() {
  return usePageLoaded() ? <Toaster /> : null;
}
