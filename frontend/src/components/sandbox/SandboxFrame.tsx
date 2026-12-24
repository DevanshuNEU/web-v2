'use client';

/**
 * SandboxFrame - the shared shell for a project's live sandbox.
 *
 * Every sandbox replays real, pre-computed results shipped as static JSON, so
 * nothing calls a model or an API at runtime. The frame says so in one line
 * and links the public source of the data, so each number on screen can be
 * traced back to the export it came from.
 *
 * Layout: a heading and one-sentence lede, the interactive body, then the
 * provenance line. Tool register: no shadows, no decorative motion, one accent
 * (used by the bodies only for the current answer). `id` lets the Projects
 * window and DevAI scroll straight to it.
 */

import { createContext, useContext, type ReactNode } from 'react';

/** Heading level for frames below: 3 in the Projects window, 2 on a project page. */
export const SandboxHeadingLevel = createContext<2 | 3>(3);

export interface SandboxSource {
  /** Visible link text, e.g. "retrieval-research on GitHub". */
  label: string;
  href: string;
}

export interface SandboxFrameProps {
  /** Project slug; becomes the section id `sandbox-<slug>`. */
  slug: string;
  /** 5 to 8 words, sentence case, states what the visitor can do. */
  title: string;
  /** One or two sentences: what this replays and the honest framing. */
  lede: ReactNode;
  /** Where the replayed data comes from. */
  source: SandboxSource;
  /** Optional extra provenance (sample size, "simulated", dates). */
  note?: ReactNode;
  /** 3 inside the Projects window (under the project's h2), 2 on a page. */
  headingLevel?: 2 | 3;
  children: ReactNode;
}

export function sandboxId(slug: string): string {
  return `sandbox-${slug}`;
}

export default function SandboxFrame({ slug, title, lede, source, note, headingLevel, children }: SandboxFrameProps) {
  const contextLevel = useContext(SandboxHeadingLevel);
  const level = headingLevel ?? contextLevel;
  const headingId = `${sandboxId(slug)}-title`;
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section
      id={sandboxId(slug)}
      data-sandbox={slug}
      aria-labelledby={headingId}
      className="flex flex-col gap-5 scroll-mt-6"
    >
      <div className="flex flex-col gap-2">
        <Heading id={headingId} tabIndex={-1} className="text-title font-medium text-text text-balance outline-none">
          {title}
        </Heading>
        <div className="text-body text-text-secondary text-pretty max-w-[62ch]">{lede}</div>
      </div>

      <div className="rounded-xl border border-border p-4 sm:p-5">{children}</div>

      <p className="text-ui text-text-secondary text-pretty max-w-[68ch]">
        No model runs here. This replays results I already computed.{' '}
        {note ? <>{note} </> : null}
        Data:{' '}
        <a
          href={source.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-text underline underline-offset-4 decoration-border hover:decoration-text"
        >
          {source.label}
        </a>
        .
      </p>
    </section>
  );
}
