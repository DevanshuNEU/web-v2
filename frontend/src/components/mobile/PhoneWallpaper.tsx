'use client';

import { useTheme } from '@/store/themeStore';
import { useIsMono } from '@/hooks/usePalette';
import { phoneWallpaperUrl, wallpaperBase, wallpaperSwatch } from '@/data/wallpapers';

/** An animated wallpaper's own gradient (its still is too small for a phone screen). */
function imageless(wallpaper: ReturnType<typeof useTheme>['wallpaper']): string {
  const thumb = wallpaper?.thumbnail;
  return thumb && !thumb.startsWith('/') ? thumb : wallpaperSwatch(wallpaper);
}

/**
 * The phone wallpaper: the phone crop of the active wallpaper (1170x2532),
 * covering the screen from its center. Shared by the home screen and the lock
 * screen so both show the same picture. The picture's flat tones sit under it
 * while it decodes; wallpapers with no image (the old animated ones, which the
 * phone does not run) paint their gradient instead. Mono renders it in gray.
 */
export default function PhoneWallpaper({ className = '' }: { className?: string }) {
  const { wallpaper } = useTheme();
  const mono = useIsMono();
  const url = phoneWallpaperUrl(wallpaper);

  return (
    <div
      aria-hidden
      data-phone-wallpaper
      className={`absolute inset-0 pointer-events-none bg-bg ${className}`}
      style={{
        background: url ? wallpaperBase(wallpaper, 'phone') : imageless(wallpaper),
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
