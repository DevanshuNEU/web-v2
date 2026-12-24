/**
 * Renders a parsed /writing post body (lib/markdown.ts). No hooks and no
 * motion, so it works as a server component on the plain page and inside the
 * Writing app's window alike.
 *
 * Type scale: lead-size body at 1.7 line height in a column capped near 66
 * characters, h2 section heads with room above them, h3 sub-heads, and code
 * blocks in Geist Mono that scroll sideways inside their own box instead of
 * widening the page.
 *
 * `variant`:
 *   page    the plain page. h2 at head size under a hero title; links open
 *           in place, like every other link on the plain pages.
 *   window  the Writing app. The post title is the head size there, so h2
 *           steps down to title and h3 to lead; links open in a new tab so
 *           the desktop stays put.
 */

import type { Block, Inline } from '@/lib/markdown';

export type ProseVariant = 'page' | 'window';

function InlineNodes({ nodes, variant }: { nodes: Inline[]; variant: ProseVariant }) {
  return (
    <>
      {nodes.map((n, i) => {
        if (n.type === 'code') {
          return <code key={i} className="font-mono text-body px-1 py-px rounded border border-border break-words">{n.text}</code>;
        }
        if (n.type === 'strong') {
          return <strong key={i} className="font-semibold text-text">{n.text}</strong>;
        }
        if (n.type === 'link') {
          const newTab = variant === 'window' ? { target: '_blank', rel: 'noopener noreferrer' } : {};
          return <a key={i} href={n.href} {...newTab} className="text-text underline underline-offset-4 decoration-text-secondary hover:decoration-text">{n.text}</a>;
        }
        return <span key={i}>{n.text}</span>;
      })}
    </>
  );
}

export default function Prose({ blocks, variant = 'page' }: { blocks: Block[]; variant?: ProseVariant }) {
  const h2Size = variant === 'window' ? 'mt-8 text-title' : 'mt-9 text-head';
  const h3Size = variant === 'window' ? 'mt-3 text-lead font-medium' : 'mt-4 text-title';
  return (
    <div className="flex flex-col gap-5 text-lead leading-[1.7] text-text">
      {blocks.map((b, i) => {
        if (b.type === 'heading') {
          return b.level === 2 ? (
            <h2
              key={i}
              id={b.id}
              className={`${h2Size} font-display text-text text-balance scroll-mt-8`}
            >
              {b.text}
            </h2>
          ) : (
            <h3 key={i} id={b.id} className={`${h3Size} font-display text-text text-balance scroll-mt-8`}>
              {b.text}
            </h3>
          );
        }
        if (b.type === 'code') {
          return (
            <pre
              key={i}
              tabIndex={0}
              aria-label={b.lang ? `${b.lang} code` : 'Code'}
              className="overflow-x-auto rounded-lg border border-border bg-surface/60 p-4 font-mono text-ui leading-[1.6]"
            >
              <code>{b.text}</code>
            </pre>
          );
        }
        if (b.type === 'list') {
          const ListTag = b.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={i}
              className={`flex flex-col gap-2 pl-6 marker:text-text-secondary ${b.ordered ? 'list-decimal' : 'list-disc'}`}
            >
              {b.items.map((item, j) => <li key={j} className="pl-1"><InlineNodes nodes={item} variant={variant} /></li>)}
            </ListTag>
          );
        }
        return <p key={i}><InlineNodes nodes={b.content} variant={variant} /></p>;
      })}
    </div>
  );
}
