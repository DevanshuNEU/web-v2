import { NextResponse, type NextRequest } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { buildConciergeSystem, MAX_QUERY_LENGTH, sanitizeVoice, clampMessages } from '@/lib/conciergeContext';
import { buildDevTools, DEVAI_TOOL_RULES, encodeActionFrame, stripMarks, MAX_ACTIONS_PER_REPLY } from '@/lib/devaiActions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Sonnet follows the voice + no-em-dash + anti-recitation instructions far
// better than Haiku; cost stays bounded by max_tokens, prompt caching, and the
// rate limit below. Override via env.
const DEFAULT_MODEL = 'claude-sonnet-4-6';
// Bound the answer (and the cost). Concierge replies are 2-3 sentences.
const MAX_TOKENS = 400;

// Throttle: per-IP sliding window + a global daily ceiling (spend cap).
// Chat is multi-turn, so a single conversation sends several requests a minute.
const RATE_PER_MINUTE = 20;
const DAILY_CEILING = 400;

type Limiter = { limit: (ip: string) => Promise<{ tooMany: boolean } | void> };

// In-memory fallback so the concierge is ALWAYS rate-limited, even without
// Upstash. Per serverless instance (resets on cold start) — fine for a
// portfolio; set Upstash for durable, cross-instance limiting in production.
const ipHits = new Map<string, number[]>();
let dayStamp = '';
let dayCount = 0;

function inMemoryLimit(ip: string): { tooMany: boolean } {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= RATE_PER_MINUTE) return { tooMany: true };
  recent.push(now);
  ipHits.set(ip, recent);

  const today = new Date().toISOString().slice(0, 10);
  if (today !== dayStamp) { dayStamp = today; dayCount = 0; }
  dayCount += 1;
  if (dayCount > DAILY_CEILING) return { tooMany: true };
  return { tooMany: false };
}

let limiterPromise: Promise<Limiter> | null = null;

async function getLimiter(): Promise<Limiter> {
  if (limiterPromise) return limiterPromise;
  limiterPromise = (async () => {
    // Durable path: Upstash (survives cold starts, shared across instances).
    if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
      const { Ratelimit } = await import('@upstash/ratelimit');
      const { Redis } = await import('@upstash/redis');
      const redis = Redis.fromEnv();
      const perIp = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(RATE_PER_MINUTE, '60 s'),
        prefix: 'concierge:ip',
      });
      return {
        async limit(ip: string) {
          const { success } = await perIp.limit(ip);
          if (!success) return { tooMany: true };
          const dayKey = `concierge:day:${new Date().toISOString().slice(0, 10)}`;
          const count = await redis.incr(dayKey);
          if (count === 1) await redis.expire(dayKey, 86400);
          if (count > DAILY_CEILING) return { tooMany: true };
        },
      };
    }
    // Always-on in-memory fallback.
    return { async limit(ip: string) { return inMemoryLimit(ip); } };
  })();
  return limiterPromise;
}

let cachedTools: ReturnType<typeof buildDevTools> | null = null;
let cachedSystem: string | null = null;
function getTools() {
  return (cachedTools ??= buildDevTools());
}
function getSystem() {
  return (cachedSystem ??= `${buildConciergeSystem()}\n\n${DEVAI_TOOL_RULES}`);
}

export async function POST(req: NextRequest) {
  // Hard gate: without a key the concierge is "offline" and the UI falls back.
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'concierge_unconfigured' }, { status: 503 });
  }

  let body: { query?: unknown; messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  // Multi-turn: prefer a messages[] thread; fall back to a single {query}.
  const thread = Array.isArray(body.messages)
    ? clampMessages(body.messages)
    : typeof body.query === 'string'
      ? clampMessages([{ role: 'user', content: body.query }])
      : [];

  if (thread.length === 0) {
    return NextResponse.json({ error: 'empty_query' }, { status: 400 });
  }
  const latestUser = [...thread].reverse().find((m) => m.role === 'user');
  if (latestUser && latestUser.content.length > MAX_QUERY_LENGTH) {
    return NextResponse.json({ error: 'query_too_long' }, { status: 413 });
  }

  // Throttle + daily spend ceiling (always on; Upstash if configured).
  const ip = req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
  let limited: { tooMany: boolean } | void;
  try {
    const limiter = await getLimiter();
    limited = await limiter.limit(ip);
  } catch (err) {
    // A dead or misconfigured Upstash must not take the concierge down with
    // it (an unhandled throw here was an empty 500). Fall back to the
    // in-memory limiter, which still enforces the per-IP and daily caps.
    console.error('Concierge limiter failed, using in-memory fallback:', err);
    limited = inMemoryLimit(ip);
  }
  if (limited?.tooMany) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  // Built once per instance and byte-stable, so tools + system stay one cached
  // prefix: the tool definitions cost ~0.1x after the first request.
  const tools = getTools();

  let stream: ReturnType<Anthropic['messages']['stream']>;
  try {
    const client = new Anthropic();
    stream = client.messages.stream({
      model: process.env.CONCIERGE_MODEL || DEFAULT_MODEL,
      max_tokens: MAX_TOKENS,
      // Grounding lives in a cached system block: stable prefix, so repeat
      // questions read it at ~0.1x input cost instead of re-billing it.
      // Client tools: the browser runs them (open a window, focus a project).
      // There is no tool_result round trip, so a reply is still one request.
      tools,
      tool_choice: { type: 'auto' },
      system: [
        {
          type: 'text',
          text: getSystem(),
          cache_control: { type: 'ephemeral' },
        },
      ],
      // Only role and content go to the API, whatever else the client sent.
      messages: thread.map((m) => ({ role: m.role, content: m.content })),
    });
  } catch (err) {
    console.error('Concierge request setup failed:', err);
    return NextResponse.json({ error: 'concierge_failed' }, { status: 500 });
  }

  // Stream text deltas as plain text; each finished tool call goes out as one
  // action frame (see lib/devaiActions.ts) that the browser validates and runs.
  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      const toolJson = new Map<number, { name: string; json: string }>();
      let sent = 0;
      try {
        for await (const event of stream) {
          if (event.type === 'content_block_start' && event.content_block.type === 'tool_use') {
            toolJson.set(event.index, { name: event.content_block.name, json: '' });
          } else if (event.type === 'content_block_delta') {
            if (event.delta.type === 'text_delta') {
              // Strip em/en dashes server-side too (defense in depth), and the
              // frame marker so text can never pose as an action.
              controller.enqueue(encoder.encode(stripMarks(sanitizeVoice(event.delta.text))));
            } else if (event.delta.type === 'input_json_delta') {
              const call = toolJson.get(event.index);
              if (call) call.json += event.delta.partial_json;
            }
          } else if (event.type === 'content_block_stop') {
            const call = toolJson.get(event.index);
            if (call && sent < MAX_ACTIONS_PER_REPLY) {
              toolJson.delete(event.index);
              let input: unknown = null;
              try { input = JSON.parse(call.json || '{}'); } catch { input = null; }
              if (input) {
                controller.enqueue(encoder.encode(encodeActionFrame(call.name, input)));
                sent += 1;
              }
            }
          }
        }
        controller.close();
      } catch (err) {
        console.error('Concierge stream error:', err);
        controller.error(err);
      }
    },
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
