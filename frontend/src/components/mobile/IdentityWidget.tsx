'use client';

/**
 * IdentityWidget: an iOS-style widget at the top of home page 1.
 *
 * Home used to show six secondary icons and empty wallpaper, with nothing
 * saying whose phone this is. The widget names the person, the role and the
 * availability, and offers the two things a recruiter came for in one tap:
 * the resume and an email.
 *
 * On a phone held sideways it sits in a left column beside the icons
 * (HomePage), with tighter padding so the whole page fits above the dock.
 * The buttons keep their 44px height.
 */

import { FileText, Mail } from 'lucide-react';
import { identity, contactLinks } from '@/data/aboutMe';
import { ROLE_LINE } from '@/lib/site';
import { useIsMono } from '@/hooks/usePalette';
import { useHaptics } from '@/hooks/useHaptics';
import type { AppType } from '../../../../shared/types';

export default function IdentityWidget({ onOpen }: { onOpen: (appType: AppType) => void }) {
  const mono = useIsMono();
  const haptics = useHaptics();

  return (
    <section
      aria-label={`${identity.name}, ${identity.availabilityShort}`}
      className={`rounded-[24px] p-5 [@media(orientation:landscape)_and_(max-height:500px)]:p-4 text-text ${
        mono ? 'border border-border bg-surface/80 backdrop-blur' : 'phone-glass'
      }`}
    >
      <p className="font-display text-title">{identity.name}</p>
      <p className="mt-1 text-body text-text-secondary">
        {ROLE_LINE}, {identity.location}
      </p>
      <p className="mt-2 flex items-center gap-2 text-ui font-medium text-text">
        <span aria-hidden className={`h-2 w-2 rounded-full ${mono ? 'bg-text' : 'bg-success'}`} />
        {identity.availabilityShort}
      </p>

      <div className="mt-4 [@media(orientation:landscape)_and_(max-height:500px)]:mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            haptics('light');
            onOpen('resume');
          }}
          className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-body font-medium active:opacity-80 transition-opacity ${
            mono ? 'bg-text text-bg' : 'bg-accent-fill text-on-accent'
          }`}
        >
          <FileText size={16} strokeWidth={2} aria-hidden />
          Resume
        </button>
        <a
          href={`mailto:${contactLinks.email}`}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border text-body font-medium text-text active:opacity-60 transition-opacity"
        >
          <Mail size={16} strokeWidth={2} aria-hidden />
          Email
        </a>
      </div>

      {/* The plain HTML pages, for anyone who wants text over an OS. Quiet,
          below the two actions; the -mb takes back padding the 44px target adds. */}
      <a
        href="/about"
        className="mt-1 -mb-3 flex min-h-[44px] items-center justify-center text-ui text-text-secondary underline decoration-1 underline-offset-4 active:opacity-60 transition-opacity"
      >
        Plain version
      </a>
    </section>
  );
}
