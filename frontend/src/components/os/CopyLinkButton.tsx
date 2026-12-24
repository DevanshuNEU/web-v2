'use client';

import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Check, Link as LinkIcon } from 'lucide-react';
import { buildDeepLink } from '@/lib/deepLink';
import { useDeepLinkStore } from '@/store/deepLinkStore';
import type { AppType } from '../../../../shared/types';

type Status = 'idle' | 'copied' | 'failed';

/** How long the check mark (or the failure note) stays before the link icon returns. */
const COPIED_MS = 1500;
const FAILED_MS = 3000;

/**
 * Copy text to the clipboard. The async API needs a secure context, so older
 * browsers and plain-http previews fall back to copying from a selected field.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* denied or unavailable: try the field below */
  }
  const before = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  try {
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    return typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    before?.focus({ preventScroll: true });
  }
}

/** The full URL for an app's window, item included. */
export function windowLinkUrl(app: AppType): string {
  const item = useDeepLinkStore.getState().items[app];
  return window.location.origin + buildDeepLink(item ? { app, item } : { app });
}

/**
 * Copy link, at the right end of a window's title bar. It takes the 60px the
 * symmetry spacer used to, so the title stays centred against the lights.
 */
export default function CopyLinkButton({
  app,
  title,
  active,
}: {
  app: AppType;
  title: string;
  active: boolean;
}) {
  const [status, setStatus] = useState<Status>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const ok = await copyText(windowLinkUrl(app));
    setStatus(ok ? 'copied' : 'failed');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus('idle'), ok ? COPIED_MS : FAILED_MS);
  };

  // A press here must not start a window drag (the title bar listens for it).
  const stop = (e: SyntheticEvent) => e.stopPropagation();

  return (
    <div className="relative -mr-1 ml-auto flex w-[60px] justify-end">
      <button
        type="button"
        onPointerDown={stop}
        onMouseDown={stop}
        onClick={copy}
        title="Copy link"
        aria-label={`Copy link to ${title}`}
        data-copy-link
        className={`grid h-6 w-6 touch:h-11 touch:w-11 place-items-center rounded-md text-text-secondary transition-[color,opacity] duration-150 hover:text-text ${
          active ? '' : 'opacity-60'
        }`}
      >
        {status === 'copied' ? <Check size={14} aria-hidden /> : <LinkIcon size={14} aria-hidden />}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {status === 'copied' ? 'Link copied' : status === 'failed' ? 'Copy failed' : ''}
      </span>
      {status === 'failed' && (
        <span
          aria-hidden
          className="absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded-md bg-window px-2 py-1 text-caption text-text shadow-window"
        >
          Copy failed
        </span>
      )}
    </div>
  );
}
