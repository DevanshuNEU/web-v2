/**
 * Server-rendered summary for crawlers and AI search on the home route.
 *
 * The desktop at / is a client-rendered SPA, so this block is what a no-JS
 * fetch of the home page reads. It is built from data/ (no hand-copied text to
 * drift) and links every plain-HTML page so crawlers can follow them.
 *
 * The links are invisible, so they stay out of the Tab order (tabIndex -1). A
 * crawler ignores tabindex, and a screen reader can still read and follow them.
 */

import Link from 'next/link';
import { identity, quickIntro, contactLinks } from '@/data/aboutMe';
import { RESUME } from '@/data/resume';
import { projectMeta, getAllProjectKeys } from '@/data/projectMeta';
import { getAllPosts } from '@/data/writing';
import { SITE_PAGES, projectDescription, projectPath, writingPath } from '@/lib/seoContent';
import { PERSON_NAME, ROLE_LINE } from '@/lib/site';

export default function HomeSummary() {
  return (
    // A labelled section is a landmark, so screen reader users can reach it
    // from the landmarks list and axe's "region" rule passes.
    <section className="sr-only" aria-label="Summary">
      <h1>{`${PERSON_NAME}, ${ROLE_LINE} (MCP servers, RAG, evals, voice agents)`}</h1>
      <p>{identity.availability}. Based in {identity.location}.</p>
      {quickIntro.map(p => <p key={p}>{p}</p>)}
      <nav aria-label="Pages">
        {SITE_PAGES.map(p => <Link key={p.path} tabIndex={-1} href={p.path}>{p.title}</Link>)}
      </nav>
      <h2>Projects</h2>
      <ul>
        {getAllProjectKeys().map(key => {
          const meta = projectMeta[key];
          return (
            <li key={key}>
              <Link tabIndex={-1} href={projectPath(meta.slug)}>{meta.displayName}</Link>: {projectDescription(meta, 320)}
            </li>
          );
        })}
      </ul>
      <h2>Writing</h2>
      <ul>
        {getAllPosts().map(post => (
          <li key={post.slug}>
            <Link tabIndex={-1} href={writingPath(post.slug)}>{post.title}</Link>: {post.description}
          </li>
        ))}
      </ul>
      <h2>Experience</h2>
      <ul>
        {RESUME.experience.map(e => (
          <li key={e.company + e.period}>{e.role}, {e.company}, {e.period}</li>
        ))}
      </ul>
      <h2>Skills</h2>
      <ul>
        {RESUME.skills.map(g => <li key={g.category}>{g.category}: {g.items.join(', ')}</li>)}
      </ul>
      <h2>Contact</h2>
      <p>Email: {contactLinks.email}</p>
      <p>GitHub: <a tabIndex={-1} href={contactLinks.github}>{contactLinks.github}</a></p>
      <p>LinkedIn: <a tabIndex={-1} href={contactLinks.linkedin}>{contactLinks.linkedin}</a></p>
    </section>
  );
}
