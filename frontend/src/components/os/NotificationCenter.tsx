'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useNotificationStore, type Notification } from '@/store/notificationStore';
import { Z } from '@/lib/zLayers';

/**
 * Shell toasts, pushed through store/notificationStore.ts by something the
 * visitor did (the quick tour ending, for example). Nothing here greets or
 * nudges: the only unprompted guide on a first visit is FirstVisitHint.
 */

function Toast({ notif }: { notif: Notification }) {
  const dismiss = useNotificationStore(state => state.dismiss);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 60, scale: 0.95 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 60, scale: 0.95 }}
      transition={{ type: 'spring', damping: 20, stiffness: 300 }}
      className="glass-medium bg-surface/90 backdrop-blur-xl border border-border
                 rounded-xl shadow-lg p-4 pr-10 relative cursor-default"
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
      <p className="text-sm font-semibold text-text mb-1">{notif.title}</p>
      <p className="text-[13px] text-text-secondary leading-relaxed">{notif.body}</p>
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
