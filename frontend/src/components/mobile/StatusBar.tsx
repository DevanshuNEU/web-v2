'use client';

import { useEffect, useState } from 'react';
import { Signal, Wifi, BatteryFull } from 'lucide-react';
import { toast } from 'sonner';
import { useAnalyticsStore } from '@/store/analyticsStore';
import { WIFI_MOBILE_TOAST, BATTERY_MOBILE_TOAST } from '@/lib/easterEggs';

/**
 * iOS-style status bar. Time on the left, signal/wifi/battery on the right.
 * Sits in the safe-area-top region of the phone shell.
 */
export default function StatusBar({ onWall = true }: { onWall?: boolean }) {
  const [time, setTime] = useState<string>(() => formatTime(new Date()));

  useEffect(() => {
    const tick = () => setTime(formatTime(new Date()));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  // On the wallpaper (the lock screen) the bar takes the on-wall ink and its
  // halo: light on the dusk wallpaper, dark on the morning one. On an app
  // surface it takes the text token.
  const color = onWall ? 'text-on-wall on-wall-shadow' : 'text-text';

  const trackEvent = useAnalyticsStore(st => st.trackEvent);
  // stopPropagation in the handlers keeps a tap on the lock screen from unlocking it.
  const egg = (name: string, message: string) => {
    trackEvent('interaction', `Easter egg: ${name}`, { egg: name, platform: 'mobile' });
    toast(message, { id: `egg-${name}` });
  };

  return (
    <div className={`flex items-center justify-between px-6 h-11 text-body font-semibold ${color} select-none`}>
      <span className="tabular-nums">{time}</span>
      <div className="flex items-center gap-1.5">
        <Signal size={14} strokeWidth={2.5} />
        {/* Easter eggs: tap Wi-Fi or battery for a toast (copy in lib/easterEggs.ts).
            Each button is a 44px touch target; the negative margin keeps the
            icons where they were. */}
        <button type="button" aria-label="Wi-Fi" onClick={(e) => { e.stopPropagation(); egg('wifi', WIFI_MOBILE_TOAST); }} className="grid h-11 w-11 -mx-3.5 place-items-center">
          <Wifi size={14} strokeWidth={2.5} />
        </button>
        <button type="button" aria-label="Battery" onClick={(e) => { e.stopPropagation(); egg('battery', BATTERY_MOBILE_TOAST); }} className="grid h-11 w-11 -mx-2.5 place-items-center">
          <BatteryFull size={20} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

function formatTime(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const hh = ((h + 11) % 12) + 1;
  return `${hh}:${m.toString().padStart(2, '0')}`;
}
