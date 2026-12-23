import type { Metadata } from 'next';
import Section from '@/components/site/Section';
import { RESUME } from '@/data/resume';
import { PERSON_NAME, ROLE_LINE, absoluteUrl } from '@/lib/site';
import JsonLd from '@/components/seo/JsonLd';
import { graph, breadcrumbNode, personRef } from '@/lib/structuredData';

const DESCRIPTION =
  `Resume of ${PERSON_NAME}, ${ROLE_LINE} in Boston, MA: projects (OpenCodeIntel, Overhear, CallBudget, Saar), skills, experience and education.`;

export const metadata: Metadata = {
  title: 'Resume',
  description: DESCRIPTION,
  alternates: { canonical: '/resume' },
  openGraph: { url: '/resume', title: `Resume | ${PERSON_NAME}`, description: DESCRIPTION },
};

export default function ResumePage() {
  const { contact } = RESUME;

  return (
    <article>
      <JsonLd
        data={graph(
          { '@type': 'WebPage', url: absoluteUrl('/resume'), name: `Resume | ${PERSON_NAME}`, about: personRef },
          breadcrumbNode([{ name: 'Home', path: '/' }, { name: 'Resume', path: '/resume' }]),
        )}
      />
      <h1 className="font-display text-name text-text [overflow-wrap:normal] text-balance">
        {RESUME.name}
      </h1>
      <p className="mt-4 text-lead text-text-secondary">{RESUME.tagline.split(' · ').join(', ')}</p>
      <p className="mt-5">
        <a
          href="/resume.pdf"
          download="Devanshu_Chicholikar_Resume.pdf"
          className="inline-flex items-center rounded-lg px-3 py-1.5 bg-accent-fill text-on-accent text-body font-medium"
        >
          Download PDF
        </a>
      </p>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-body">
        <a href={`mailto:${contact.email}`} className="underline underline-offset-4">{contact.email}</a>
        <a href={`https://${contact.github}`} className="underline underline-offset-4">{contact.github}</a>
        <a href={`https://${contact.linkedin}`} className="underline underline-offset-4">{contact.linkedin}</a>
      </p>

      <Section label="Summary">
        <p className="text-body leading-relaxed">{RESUME.summary}</p>
      </Section>

      <Section label="Projects">
        <div className="flex flex-col gap-8">
          {RESUME.projects.map(p => (
            <div key={p.name} className="flex flex-col gap-2">
              <h3 className="font-medium text-lead">
                {p.link ? (
                  <a href={`https://${p.link}`} className="underline underline-offset-4">{p.name}</a>
                ) : (
                  p.name
                )}
                <span className="font-normal text-text-secondary">, {p.period}</span>
              </h3>
              {p.role && <p className="text-body">{p.role}</p>}
              <p className="text-ui text-text-secondary">{p.tech.split(' · ').join(', ')}</p>
              <p className="text-body leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section label="Skills">
        <dl className="flex flex-col gap-3 text-body">
          {RESUME.skills.map(g => (
            <div key={g.category}>
              <dt className="font-medium">{g.category}</dt>
              <dd className="text-text-secondary">{g.items.join(', ')}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section label="Experience">
        <div className="flex flex-col gap-8">
          {RESUME.experience.map(e => (
            <div key={e.company + e.period} className="flex flex-col gap-2">
              <h3 className="font-medium text-lead">{e.role}</h3>
              <p className="text-ui text-text-secondary">{e.company}, {e.period}, {e.location}</p>
              <ul className="list-disc pl-5 flex flex-col gap-1.5 text-body leading-relaxed">
                {e.bullets.map(b => <li key={b}>{b}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section label="Education">
        <div className="flex flex-col gap-6">
          {RESUME.education.map(e => (
            <div key={e.institution} className="flex flex-col gap-1">
              <h3 className="font-medium text-lead">{e.degree}</h3>
              <p className="text-ui text-text-secondary">{e.institution}, {e.period}, {e.location}</p>
              <p className="text-body">{e.detail.split(' · ').join(', ')}</p>
            </div>
          ))}
        </div>
      </Section>
    </article>
  );
}
