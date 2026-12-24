import { create } from 'zustand';
import type { AppType } from '../../../shared/types';

/**
 * What each open app is showing, as the public slug that goes in a deep link
 * (lib/deepLink.ts). Apps with items report here whenever their selection
 * changes; the URL sync hooks and the window's Copy link button read it.
 *
 * Reporting is the app's only job. It never touches history itself.
 */
interface DeepLinkStore {
  items: Partial<Record<AppType, string | null>>;
  /** An app reports the item it shows (null when it shows its list or nothing). */
  setItem: (app: AppType, item: string | null) => void;
  /** Forget an app's item, when its window closes. */
  clearItem: (app: AppType) => void;
}

export const useDeepLinkStore = create<DeepLinkStore>((set) => ({
  items: {},
  setItem: (app, item) =>
    set((s) => (s.items[app] === item ? s : { items: { ...s.items, [app]: item } })),
  clearItem: (app) =>
    set((s) => {
      if (!(app in s.items)) return s;
      const items = { ...s.items };
      delete items[app];
      return { items };
    }),
}));
