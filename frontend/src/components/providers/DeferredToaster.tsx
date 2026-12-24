'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { usePageLoaded } from '@/hooks/useHydrated';

// sonner is about 9 KB gzipped and nothing shows a toast in the first seconds,
// so it loads once the page has settled instead of with the first download.
// Sonner holds no toast for a Toaster that mounts late, so the first touch or
// key press also starts the load, a beat before whatever it triggers.
const Toaster = dynamic(() => import('@/components/ui/sonner').then((mod) => mod.Toaster), { ssr: false });

export function DeferredToaster() {
  const settled = usePageLoaded();
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (settled || touched) return;
    const start = () => setTouched(true);
    window.addEventListener('pointerdown', start, { once: true, capture: true, passive: true });
    window.addEventListener('keydown', start, { once: true, capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', start, { capture: true });
      window.removeEventListener('keydown', start, { capture: true });
    };
  }, [settled, touched]);

  return settled || touched ? <Toaster /> : null;
}
