'use client';

import { useEffect, useState } from 'react';

/** An app that loads faster than this shows no loading state at all. */
const QUIET_MS = 400;

/**
 * What a window or phone app shows while its code loads. It stays blank for
 * the first QUIET_MS, so a normal open never flashes a spinner.
 */
export default function AppLoader() {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), QUIET_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="flex h-full items-center justify-center text-sm text-text-secondary">
      {slow ? 'Loading' : null}
    </div>
  );
}
