'use client';

import { Search } from 'lucide-react';

interface PageDotsProps {
  /** Number of real home pages (dots). */
  count: number;
  /** Currently visible page index. The App Library is index === count. */
  active: number;
  /**
   * When set, a trailing search glyph after the dots stands for the App
   * Library page: it reads as active there, and a tap goes to it.
   */
  onLibrary?: () => void;
}

/**
 * Page indicator. The dots are decorative (the home scroller announces
 * "page N of M"); the search glyph is a real button with a 44px target, laid
 * over the row with negative margins so the dots keep their spacing.
 */
export default function PageDots({ count, active, onLibrary }: PageDotsProps) {
  const libraryActive = active >= count;

  return (
    <div className="flex h-4 items-center justify-center gap-1.5 text-on-wall">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          aria-hidden
          className={`h-1.5 w-1.5 rounded-full bg-on-wall transition-opacity ${i === active ? '' : 'opacity-40'}`}
        />
      ))}

      {onLibrary && (
        <button
          type="button"
          onClick={onLibrary}
          aria-label="Search apps"
          aria-current={libraryActive ? 'page' : undefined}
          data-library-dot
          className={`-my-3.5 -mr-3.5 ml-0 grid h-11 w-11 place-items-center rounded-full transition-opacity ${
            libraryActive ? '' : 'opacity-50'
          }`}
        >
          <Search size={13} strokeWidth={2.25} aria-hidden />
        </button>
      )}
    </div>
  );
}
