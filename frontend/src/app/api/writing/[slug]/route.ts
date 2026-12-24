/**
 * A post body as parsed blocks, for the Writing app.
 *
 * The bodies are markdown files read with node:fs (data/writing.ts), so the
 * client cannot import them. This route renders each one to JSON at build
 * time (force-static, one file per post), so a window fetches a static asset
 * and the bundle carries no post text. Unknown slugs are a 404.
 *
 *   GET /api/writing/rerankers-code-search  ->  { blocks, minutes }
 */

import { NextResponse } from 'next/server';
import { posts, getPostBySlug, readPostBody } from '@/data/writing';
import { parseMarkdown, readingMinutes, type Block } from '@/lib/markdown';

type Params = { slug: string };

export interface PostBodyResponse {
  blocks: Block[];
  minutes: number;
}

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return posts.map(p => ({ slug: p.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<Params> }) {
  const { slug } = await params;
  if (!getPostBySlug(slug)) {
    return NextResponse.json({ error: `No post named "${slug}"` }, { status: 404 });
  }
  const body = readPostBody(slug);
  const payload: PostBodyResponse = { blocks: parseMarkdown(body), minutes: readingMinutes(body) };
  return NextResponse.json(payload);
}
