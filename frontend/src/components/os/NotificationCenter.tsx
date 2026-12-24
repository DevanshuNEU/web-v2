'use client';

import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useNotificationStore, type Notification } from '@/store/notificationStore';
import { Z } from '@/lib/zLayers';
import { tween, INSTANT } from '@/lib/motion';

/**
 * Shell toasts, pushed through store/notificationStore.ts by something the
 * visitor did (the quick tour ending, for example). Nothing here greets or
 * nudges: the only unprompted guide on a first visit is FirstVisitHint.
 */

function Toast({ notif }: { notif: Notification }) {
  const dismiss = useNotificationStore(state => state.dismiss);
  const reduced = useReducedMotion();

  // Slides in a short way from the right edge it lives on, leaves on the
  // fast token, and the stack closes up on the base tween. No spring.
  return (
    <motion.div
      layout
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced
        ? { opacity: 0, transition: tween.fast }
        : { opacity: 0, x: 16, transition: tween.fast }}
      transition={reduced ? { ...tween.fast, layout: INSTANT } : tween.base}
      className="relative cursor-default rounded-[12px] bg-window p-4 pr-10 shadow-window"
    >
      <button
        type="button"
        onClick={() => dismiss(notif.id)}
        aria-label="Dismiss notification"
        className="absolute top-3 right-3 text-text-secondary hover:text-text
                   transition-colors p-0.5 rounded-md hover:bg-text/10"
      >
        <X size={14} aria-hidden />
      </button>
      <p className="mb-1 text-ui font-semibold text-text">{notif.title}</p>
      <p className="text-ui text-text-secondary">{notif.body}</p>
    </motion.div>
  );
}

export default function NotificationCenter() {
  const notifications = useNotificationStore(state => state.notifications);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-9 right-4 flex flex-col gap-3 w-[min(24rem,calc(100vw-2rem))]"
      style={{ zIndex: Z.notifications }}
    >
      <AnimatePresence mode="popLayout">
        {notifications.map((notif) => (
          <Toast key={notif.id} notif={notif} />
        ))}
      </AnimatePresence>
    </div>
  );
}
