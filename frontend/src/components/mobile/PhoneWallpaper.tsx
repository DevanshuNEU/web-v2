'use client';

import { useTheme } from '@/store/themeStore';
import { useIsMono } from '@/hooks/usePalette';
import { useHydrated, usePageLoaded } from '@/hooks/useHydrated';
import { phoneWallpaperUrl, wallpaperBase } from '@/data/wallpapers';

/**
 * The phone wallpaper: the phone crop of the active wallpaper (1170x2532),
 * covering the screen from its center. Shared by the home screen and the lock
 * screen so both show the same picture. The picture's flat tones sit under it
 * while it decodes. Mono renders it in gray.
 *
 * The home screen is server-rendered, and the server cannot know which
 * wallpaper this visitor saved. Until hydration it paints --boot-wallpaper,
 * the URL the pre-paint script (lib/themeBoot.ts) read from storage and
 * preloaded, so the first frame already shows the right picture. The <img>
 * that follows is the same file from cache, at the same size.
 */
export default function PhoneWallpaper({ className = '' }: { className?: string }) {
  const { wallpaper } = useTheme();
  const mono = useIsMono();
  const hydrated = useHydrated();
  // The picture is decoration: it is requested once the page has loaded, so the
  // first frame (name, Resume, Email) never shares the connection with it.
  const loaded = usePageLoaded();
  const picture = phoneWallpaperUrl(wallpaper);
  const url = loaded ? picture : null;

  if (!hydrated) {
    return (
      <div
        aria-hidden
        data-phone-wallpaper
        className={`absolute inset-0 pointer-events-none bg-bg bg-cover bg-center ${className}`}
        style={{ backgroundImage: 'var(--boot-wallpaper)' }}
      />
    );
  }

  return (
    <div
      aria-hidden
      data-phone-wallpaper
      className={`absolute inset-0 pointer-events-none bg-bg ${className}`}
      style={{
        // The picture is also a background layer, so the hand-over from
        // --boot-wallpaper never shows a frame of flat color while the <img>
        // decodes.
        // Image-free until the page has loaded: the flat tones alone.
        background: [url && `url("${url}") center / cover no-repeat`, wallpaperBase(wallpaper, 'phone')].filter(Boolean).join(', ') || undefined,
        filter: mono ? 'grayscale(1)' : undefined,
      }}
    >
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          decoding="async"
          fetchPriority="high"
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover object-center"
        />
      )}
    </div>
  );
}
