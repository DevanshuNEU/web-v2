'use client';

/**
 * ProjectSandbox - mounts a project's live sandbox, if it has one.
 *
 * Each sandbox (and the JSON it replays) is its own lazy chunk, so a visitor
 * pays for it only when they open that project. When DevAI asked to "start"
 * the sandbox (handoffStore.pendingSandbox), the frame scrolls into view and
 * its heading takes focus once it has rendered.
 */

import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { useHandoffStore } from '@/store/handoffStore';
import { SandboxHeadingLevel } from './SandboxFrame';

function Placeholder() {
  // Holds the space so the page below doesn't jump when the chunk lands.
  return (
    <div className="min-h-[20rem]">
      <noscript>
        <p className="text-body text-text-secondary">This sandbox needs JavaScript. The numbers above are the same ones it replays.</p>
      </noscript>
    </div>
  );
}

const SANDBOXES: Record<string, React.ComponentType> = {
  opencodeintel: dynamic(() => import('./OpenCodeIntelSandbox'), { ssr: false, loading: Placeholder }),
  overhear: dynamic(() => import('./OverhearSandbox'), { ssr: false, loading: Placeholder }),
  callbudget: dynamic(() => import('./CallBudgetSandbox'), { ssr: false, loading: Placeholder }),
};

export function hasSandbox(projectKey: string): boolean {
  return projectKey in SANDBOXES;
}

export default function ProjectSandbox({
  projectKey,
  headingLevel = 3,
}: {
  projectKey: string;
  headingLevel?: 2 | 3;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pending = useHandoffStore((s) => s.pendingSandbox);

  useEffect(() => {
    if (pending !== projectKey) return;
    let tries = 0;
    // The sandbox chunk may still be loading: look for its frame for up to 3s.
    const timer = window.setInterval(() => {
      const frame = ref.current?.querySelector<HTMLElement>('[data-sandbox]');
      tries += 1;
      if (!frame && tries < 60) return;
      window.clearInterval(timer);
      useHandoffStore.getState().setPendingSandbox(null);
      if (!frame) return;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      frame.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      frame.querySelector<HTMLElement>('h2, h3')?.focus({ preventScroll: true });
    }, 50);
    return () => window.clearInterval(timer);
  }, [pending, projectKey]);

  const Sandbox = SANDBOXES[projectKey];
  if (!Sandbox) return null;
  return (
    <SandboxHeadingLevel.Provider value={headingLevel}>
      <div ref={ref}>
        <Sandbox />
      </div>
    </SandboxHeadingLevel.Provider>
  );
}
