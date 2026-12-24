'use client';

/**
 * ResumeApp - the resume as a readable document, plus the PDF.
 *
 * Two modes:
 *   (a) "Text" - the document: display-face section heads, one scrolled column, a
 *       scroll-spy index rail when the window is wide enough for it.
 *   (b) "PDF" - the file itself in an iframe.
 *
 * The toolbar carries the only copy of the name (the one h1), the role line,
 * the contacts and a filled "Download PDF" button, so the document opens on
 * content, not on a second masthead. It sits over the document column only
 * (the rail runs the full height beside both), and its content shares the
 * document's gutter and max width, so the name and the body start on the
 * same left edge.
 *
 * Window-dynamic: layout keys off the WINDOW through container queries in the
 * scoped <style> below, never the viewport (the root is the `rsroot` query
 * container, as wide as the window). The rail shows from a 720px window. The
 * column right of the rail is `rscol`, which sets the shared gutter; the
 * document scroller is its own query container (`rsdoc`), so date columns sit
 * beside their rows only when the column has room.
 *
 * Phone: no PDF mode (iOS cannot embed PDFs). One "Open PDF" button in a
 * slim sticky row; everything else scrolls away.
 *
 * Animation contract (shared with AboutMeApp): sections reveal ONCE on mount
 * via a staggered container, never on scroll. The rail uses scroll position
 * only for highlighting, never to reveal content.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, DownloadSimple } from '@phosphor-icons/react';
import { EditorialSection } from '@/components/editorial';
import { reveal, withReduced, tween } from '@/lib/motion';
import { RESUME } from '@/data/resume';

// ---------------------------------------------------------------------------
// Section registry - single source for the rail and the document. Order
// follows the PDF (Projects, Skills, Experience, Education), summary first.
// ---------------------------------------------------------------------------

const SECTIONS = [
  { id: 'summary',    label: 'Summary'    },
  { id: 'projects',   label: 'Projects'   },
  { id: 'skills',     label: 'Skills'     },
  { id: 'experience', label: 'Experience' },
  { id: 'education',  label: 'Education'  },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];
type ViewMode = 'read' | 'pdf';

const SECTION_DOM_ID = (id: SectionId) => `resume-section-${id}`;

/** The resume data separates items with middle dots; on screen they read as commas. */
const commas = (s: string) => s.split(' · ').join(', ');

const PDF_HREF = '/resume.pdf';
const PDF_DOWNLOAD = 'Devanshu_Chicholikar_Resume.pdf';

const SCOPED_CSS = `
/* Narrow window: the toolbar keeps only the name and the controls; the role
   line and contacts open the document instead, so they scroll away. */
[data-resume-root] { container: rsroot / inline-size; }
[data-resume-rail], [data-resume-intro="toolbar"] { display: none; }
[data-resume-intro="doc"] { display: flex; }
@container rsroot (min-width: 640px) {
  [data-resume-intro="toolbar"] { display: flex; }
  [data-resume-intro="doc"] { display: none; }
}
@container rsroot (min-width: 720px) {
  [data-resume-rail] { display: flex; }
}

/* One gutter for the toolbar and the document, so both start on the same
   left edge: 20px in a narrow column, 40px once it has room. */
[data-resume-col] { container: rscol / inline-size; }
[data-resume-gutter] { padding-inline: 1.25rem; }
@container rscol (min-width: 520px) {
  [data-resume-gutter] { padding-inline: 2.5rem; }
}

[data-resume-doc] { container: rsdoc / inline-size; }
[data-resume-page] { padding-block: 1.75rem 3rem; }
[data-resume-compact] [data-resume-page] { padding-top: 1.25rem; }
[data-resume-root] h2.editorial-head {
  overflow-wrap: normal;
  text-wrap: balance;
}
[data-resume-row] { display: flex; flex-direction: column; gap: 0.25rem; }
[data-resume-skill] { display: flex; flex-direction: column; gap: 0.25rem; }

@container rsdoc (min-width: 520px) {
  [data-resume-page] { padding-block: 2.5rem 4rem; }
  [data-resume-row] {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 1.5rem;
  }
  [data-resume-row] > :last-child { text-align: right; flex-shrink: 0; }
  [data-resume-skill] {
    display: grid;
    grid-template-columns: 11rem minmax(0, 1fr);
    gap: 1.5rem;
  }
}
`;

// ---------------------------------------------------------------------------
// Contacts - plain words in one run, no separators to dangle when they wrap.
// ---------------------------------------------------------------------------

function ContactRow() {
  const { email, github, linkedin } = RESUME.contact;
  const contacts = [
    { label: email, href: `mailto:${email}` },
    { label: 'GitHub', href: `https://${github}` },
    { label: 'LinkedIn', href: `https://${linkedin}` },
  ];
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ui">
      {contacts.map(c => (
        <a
          key={c.label}
          href={c.href}
          target={c.href.startsWith('http') ? '_blank' : undefined}
          rel="noopener noreferrer"
          className="inline-flex items-center text-text underline decoration-text/25 underline-offset-4 transition-colors duration-fast ease-out hover:decoration-text [@media(pointer:coarse)]:min-h-11"
        >
          {c.label}
        </a>
      ))}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Section bodies.
// ---------------------------------------------------------------------------

function SummaryBody() {
  return (
    <p className="max-w-[68ch] text-lead text-text">
      {RESUME.summary}
    </p>
  );
}

function Dates({ period, location }: { period: string; location?: string }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-ui text-text tabular-nums">{period}</span>
      {location && <span className="text-ui text-text-secondary">{location}</span>}
    </span>
  );
}

function ProjectsBody() {
  return (
    <div className="flex flex-col">
      {RESUME.projects.map((proj, i) => {
        const inner = (
          <>
            <div data-resume-row>
              <h3 className="text-lead font-medium text-text">{proj.name}</h3>
              <Dates period={proj.period} />
            </div>
            {proj.role && <p className="text-ui font-medium text-text">{proj.role}</p>}
            <p className="text-ui text-text-secondary">{commas(proj.tech)}</p>
            <p className="max-w-[66ch] text-body text-text">{proj.desc}</p>
            {proj.link && (
              <span className="inline-flex items-center gap-1.5 text-ui text-text underline decoration-text/30 underline-offset-4">
                {proj.link} <ArrowUpRight size={14} aria-hidden />
              </span>
            )}
          </>
        );
        const cls = `flex flex-col gap-2 py-5 ${i > 0 ? 'border-t border-border' : ''}`;
        return proj.link ? (
          <a
            key={proj.name}
            href={`https://${proj.link}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`${cls} -mx-3 px-3 transition-colors duration-fast ease-out focus-visible:-outline-offset-2 rounded-lg [@media(hover:hover)and(pointer:fine)]:hover:bg-text/[0.04]`}
          >
            {inner}
          </a>
        ) : (
          <div key={proj.name} className={cls}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

function ExperienceBody() {
  return (
    <ol className="flex flex-col">
      {RESUME.experience.map((job, i) => (
        <li
          key={`${job.company}-${job.role}`}
          className={`flex flex-col gap-3 py-5 ${i > 0 ? 'border-t border-border' : ''}`}
        >
          <div data-resume-row>
            <div className="flex flex-col gap-1">
              <h3 className="text-lead font-medium text-text">{job.company}</h3>
              <p className="text-ui text-text">{job.role}</p>
            </div>
            <Dates period={job.period} location={job.location} />
          </div>
          <ul className="flex flex-col gap-2">
            {job.bullets.map((b, j) => (
              <li key={j} className="flex gap-3 text-body text-text">
                <span aria-hidden className="mt-[0.75em] h-px w-3 shrink-0 bg-text/40" />
                <span className="min-w-0">{b}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function SkillsBody() {
  return (
    <dl className="flex flex-col">
      {RESUME.skills.map((group, i) => (
        <div
          key={group.category}
          data-resume-skill
          className={`py-3.5 ${i > 0 ? 'border-t border-border' : ''}`}
        >
          <dt className="text-ui font-medium text-text">{group.category}</dt>
          <dd className="text-body text-text">{group.items.join(', ')}</dd>
        </div>
      ))}
    </dl>
  );
}

function EducationBody() {
  return (
    <ol className="flex flex-col">
      {RESUME.education.map((edu, i) => (
        <li
          key={edu.institution}
          className={`flex flex-col gap-2 py-5 ${i > 0 ? 'border-t border-border' : ''}`}
        >
          <div data-resume-row>
            <div className="flex flex-col gap-1">
              <h3 className="text-lead font-medium text-text">{edu.institution}</h3>
              <p className="text-ui text-text">{edu.degree}</p>
            </div>
            <Dates period={edu.period} location={edu.location} />
          </div>
          <p className="max-w-[66ch] text-body text-text">{commas(edu.detail)}</p>
        </li>
      ))}
    </ol>
  );
}

function SectionBody({ id }: { id: SectionId }) {
  switch (id) {
    case 'summary':    return <SummaryBody />;
    case 'experience': return <ExperienceBody />;
    case 'projects':   return <ProjectsBody />;
    case 'skills':     return <SkillsBody />;
    case 'education':  return <EducationBody />;
  }
}

// ---------------------------------------------------------------------------
// Controls - view toggle and the filled Download button.
// ---------------------------------------------------------------------------

function ModeToggle({
  mode,
  onMode,
}: {
  mode: ViewMode;
  onMode: (m: ViewMode) => void;
}) {
  const items: { id: ViewMode; label: string }[] = [
    { id: 'read', label: 'Text' },
    { id: 'pdf', label: 'PDF' },
  ];
  return (
    <div role="group" aria-label="View" className="flex items-center gap-1">
      {items.map(({ id, label }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onMode(id)}
            aria-pressed={active}
            className={`inline-flex h-8 items-center rounded-lg px-3 text-ui font-medium transition-[color,background-color,transform] duration-fast ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${
              active ? 'bg-text/[0.08] text-text' : 'text-text-secondary hover:bg-text/[0.04] hover:text-text'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function DownloadButton({ label = 'Download PDF', open = false }: { label?: string; open?: boolean }) {
  return (
    <a
      href={PDF_HREF}
      {...(open ? { target: '_blank', rel: 'noopener noreferrer' } : { download: PDF_DOWNLOAD })}
      className={`inline-flex shrink-0 items-center gap-2 rounded-lg bg-accent-fill px-3 text-ui font-medium text-on-accent transition-transform duration-fast ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 ${
        open ? 'h-11' : 'h-8'
      }`}
    >
      {open ? <ArrowUpRight size={14} aria-hidden /> : <DownloadSimple size={14} aria-hidden />}
      {label}
    </a>
  );
}

// ---------------------------------------------------------------------------
// PDF surface - iframe embed with an iOS fallback (iPad in desktop mode).
// ---------------------------------------------------------------------------

function usePdfEmbedSupported(): boolean {
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    // All browsers on iOS (iPhone/iPad) use WebKit and cannot embed PDFs.
    // iPad Pro in desktop mode reports MacIntel but has maxTouchPoints > 1.
    const ua = navigator.userAgent;
    const isIOS =
      /iPhone|iPad|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) setSupported(false);
  }, []);
  return supported;
}

const FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: tween.base },
  exit: { opacity: 0, transition: tween.fast },
};

function PdfSurface() {
  const canEmbed = usePdfEmbedSupported();

  if (!canEmbed) {
    return (
      <motion.div
        key="pdf-fallback"
        {...FADE}
        className="flex flex-1 flex-col items-center justify-center gap-4 px-8"
      >
        <p className="max-w-[36ch] text-center text-body text-text">
          This browser can&apos;t show a PDF inside the page. Open it in a new tab instead.
        </p>
        <DownloadButton label="Open PDF" open />
      </motion.div>
    );
  }

  return (
    <motion.div key="pdf" {...FADE} className="flex-1 overflow-hidden">
      <iframe src={PDF_HREF} className="h-full w-full border-0" title="Resume PDF" />
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Index rail - scroll-spy navigation.
// ---------------------------------------------------------------------------

const RAIL_MARKER_ID = 'resume-rail-active';

function RailRow({
  label,
  active,
  reduced,
  onClick,
}: {
  label: string;
  active: boolean;
  reduced: boolean | null;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid="rail-row"
      aria-current={active ? 'true' : undefined}
      className="group relative isolate flex w-full origin-left items-center rounded-lg px-3 py-2 text-left transition-transform duration-fast ease-out focus-visible:-outline-offset-2 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
    >
      {active && (
        <motion.span
          layoutId={RAIL_MARKER_ID}
          aria-hidden
          data-resume-active-fill
          className="absolute inset-0 -z-10 rounded-lg bg-text/[0.08]"
          transition={withReduced(tween.base, reduced)}
        />
      )}
      <span
        className={`min-w-0 flex-1 truncate text-ui font-medium transition-transform duration-fast ease-out ${
          active
            ? 'text-text'
            : 'text-text-secondary [@media(hover:hover)and(pointer:fine)]:group-hover:text-text'
        } ${reduced ? '' : '[@media(hover:hover)and(pointer:fine)]:group-hover:translate-x-0.5'}`}
      >
        {label}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Scroll-spy - highlights the rail row in view (never reveals content).
// `mode` is a dependency because the document remounts when the view flips
// between Text and PDF; the listener must move to the new scroller.
// ---------------------------------------------------------------------------

function useScrollSpy(scrollRef: React.RefObject<HTMLDivElement | null>, mode: ViewMode) {
  const [active, setActive] = useState<SectionId>('summary');

  useEffect(() => {
    if (mode !== 'read') return;
    let raf = 0;
    let root: HTMLDivElement | null = null;

    const compute = () => {
      raf = 0;
      if (!root) return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-section-id]'));
      if (nodes.length === 0) return;

      // Bottom of scroll: a short last section can never cross the trigger
      // line, so force it active once we reach the end.
      if (root.scrollTop + root.clientHeight >= root.scrollHeight - 4) {
        const last = nodes[nodes.length - 1].getAttribute('data-section-id');
        if (last) setActive(last as SectionId);
        return;
      }

      // Otherwise: the last section whose top passed a line ~32% down.
      const line = root.getBoundingClientRect().top + root.clientHeight * 0.32;
      let current = nodes[0].getAttribute('data-section-id');
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= line) current = node.getAttribute('data-section-id');
        else break;
      }
      if (current) setActive(current as SectionId);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };

    // The Text view fades in under AnimatePresence (mode="wait"), so the new
    // scroller may mount a frame after this effect runs. Wait for it.
    let tries = 0;
    let attach = 0;
    const tryAttach = () => {
      root = scrollRef.current;
      if (!root) {
        if (tries++ < 60) attach = requestAnimationFrame(tryAttach);
        return;
      }
      compute();
      root.addEventListener('scroll', onScroll, { passive: true });
    };
    tryAttach();

    return () => {
      if (attach) cancelAnimationFrame(attach);
      if (raf) cancelAnimationFrame(raf);
      root?.removeEventListener('scroll', onScroll);
    };
  }, [scrollRef, mode]);

  return active;
}

// ---------------------------------------------------------------------------
// Document - the sections, shared by desktop (own scroller) and phone.
// ---------------------------------------------------------------------------

function Intro({ where, compact = false }: { where?: 'toolbar' | 'doc'; compact?: boolean }) {
  return (
    <div data-resume-intro={where} className={`flex flex-col ${compact ? 'gap-1' : 'gap-1.5'}`}>
      <p className="text-ui text-text">{commas(RESUME.tagline)}</p>
      <ContactRow />
    </div>
  );
}

function DocumentSections({ reduced, intro = false }: { reduced: boolean | null; intro?: boolean }) {
  return (
    <motion.div
      data-resume-page
      data-resume-gutter
      className="mx-auto flex max-w-3xl flex-col gap-12"
      variants={reveal.container(reduced)}
      initial="hidden"
      animate="show"
    >
      {intro && <Intro where="doc" />}
      {SECTIONS.map(({ id, label }) => (
        <motion.div key={id} id={SECTION_DOM_ID(id)} data-section-id={id} variants={reveal.item(reduced)}>
          <EditorialSection title={label}>
            <SectionBody id={id} />
          </EditorialSection>
        </motion.div>
      ))}
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Phone - one scroll, a slim sticky row with Open PDF.
// ---------------------------------------------------------------------------

function ResumeMobile() {
  const reduced = useReducedMotion();
  return (
    <div data-resume-root data-resume-compact className="flex h-full flex-col overflow-hidden">
      <style>{SCOPED_CSS}</style>
      <div data-resume-col className="flex min-h-0 flex-1 flex-col">
        <div data-resume-doc className="flex-1 overflow-y-auto">
          {/* Compact header: the nav bar already says Resume, so one slim
              sticky row (name + Open PDF) and a two-line intro, then content.
              All three share the document's gutter. */}
          <div data-resume-gutter className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-border bg-bg">
            <h1 className="min-w-0 truncate text-body font-medium text-text">{RESUME.name}</h1>
            <DownloadButton label="Open PDF" open />
          </div>
          <div data-resume-gutter className="pt-3">
            <Intro compact />
          </div>
          <DocumentSections reduced={reduced} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main app - desktop default, phone branch.
// ---------------------------------------------------------------------------

export default function ResumeApp({
  variant,
}: { variant?: 'desktop' | 'mobile' } = {}) {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<ViewMode>('read');
  const scrollRef = useRef<HTMLDivElement>(null);

  const active = useScrollSpy(scrollRef, mode);

  const scrollTo = useCallback(
    (id: SectionId) => {
      const root = scrollRef.current;
      if (!root) return;
      const target = root.querySelector<HTMLElement>(`#${SECTION_DOM_ID(id)}`);
      if (!target) return;
      root.scrollTo({ top: target.offsetTop - 16, behavior: reduced ? 'auto' : 'smooth' });
    },
    [reduced],
  );

  if (variant === 'mobile') {
    return <ResumeMobile />;
  }

  return (
    <div data-resume-root className="flex h-full overflow-hidden">
      <style>{SCOPED_CSS}</style>

      {/* Index rail: full height, beside the toolbar and the document. Text
          view only; the PDF has its own navigation. */}
      {mode === 'read' && (
        <nav
          data-resume-rail
          aria-label="Resume sections"
          className="w-44 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border bg-surface p-2"
        >
          {SECTIONS.map(({ id, label }) => (
            <RailRow
              key={id}
              label={label}
              active={active === id}
              reduced={reduced}
              onClick={() => scrollTo(id)}
            />
          ))}
        </nav>
      )}

      <div data-resume-col className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar: the one copy of the name, role line, contacts, controls.
            Same gutter and max width as the document below it. */}
        <div className="shrink-0 border-b border-border">
          <div
            data-resume-gutter
            className="mx-auto flex max-w-3xl flex-wrap items-end justify-between gap-x-6 gap-y-3 py-4"
          >
            <div className="flex min-w-0 flex-col gap-1.5">
              <h1 className="font-display text-title text-text">{RESUME.name}</h1>
              <Intro where="toolbar" />
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <ModeToggle mode={mode} onMode={setMode} />
              <DownloadButton />
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {mode === 'pdf' ? (
            <PdfSurface key="pdf" />
          ) : (
            <motion.div
              key="read"
              {...FADE}
              ref={scrollRef}
              data-resume-doc
              className="min-h-0 flex-1 overflow-y-auto"
            >
              <DocumentSections reduced={reduced} intro />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
