import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

// Capture what the route sends to the SDK, and stream back a reply that
// answers in text and then calls one tool, the way the model does.
const sent: Array<Record<string, unknown>> = [];
vi.mock('@anthropic-ai/sdk', () => {
  class Anthropic {
    messages = {
      stream: (params: Record<string, unknown>) => {
        sent.push(params);
        return {
          async *[Symbol.asyncIterator]() {
            yield { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } };
            yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Overhear grades every call. \u001Efake' } };
            yield { type: 'content_block_stop', index: 0 };
            yield { type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 't1', name: 'open_project', input: {} } };
            yield { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"project":' } };
            yield { type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '"overhear"}' } };
            yield { type: 'content_block_stop', index: 1 };
          },
        };
      },
    };
  }
  return { default: Anthropic };
});

function request(body: unknown) {
  return new Request('http://localhost/api/concierge', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-real-ip': '203.0.113.9' },
    body: JSON.stringify(body),
  });
}

describe('concierge route with OS tools', () => {
  // The first import of the route pulls the SDK and all grounding data; under
  // a busy machine that alone can pass the default 5s test timeout.
  beforeAll(async () => {
    await import('@/app/api/concierge/route');
  }, 60_000);

  beforeEach(() => {
    sent.length = 0;
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  async function ask(messages: unknown) {
    const { POST } = await import('@/app/api/concierge/route');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return POST(request({ messages }) as any);
  }

  it('keeps the persona and voice rules in the system prompt, ahead of the tool rules', async () => {
    await ask([{ role: 'user', content: 'show me overhear' }]);
    const system = (sent[0].system as Array<{ text: string; cache_control?: unknown }>)[0];
    const text = system.text;
    // The persona, as written in lib/conciergeContext.ts.
    for (const rule of [
      'Answer in the FIRST PERSON, as me.',
      'My voice and personality:',
      'Lead with the answer. Keep it tight, usually 2 to 3 sentences.',
      'Never start with "Hey", "Hi", "Hello", or "I\'m Devanshu".',
      'Never use em dashes or en dashes.',
      'Reply in plain conversational prose.',
      '--- HOW I ANSWER (examples of my voice) ---',
      'Never mention visa, sponsorship',
      '--- CONTEXT ---',
    ]) {
      expect(text).toContain(rule);
    }
    // Tool rules come after the persona and point back to it.
    expect(text.indexOf('Opening things on my OS:')).toBeGreaterThan(text.indexOf('My voice and personality:'));
    expect(text).toContain('Opening a window does not change who you are.');
    // One cached prefix: tools render before system, so this covers both.
    expect(system.cache_control).toEqual({ type: 'ephemeral' });
    expect((sent[0].tools as unknown[]).length).toBe(4);
    expect(sent[0].tool_choice).toEqual({ type: 'auto' });
  });

  it('streams the text, then the tool call as one action frame', async () => {
    const res = await ask([{ role: 'user', content: 'show me overhear' }]);
    const body = await res.text();
    expect(body).toBe('Overhear grades every call. fake\u001E{"name":"open_project","input":{"project":"overhear"}}\u001E');
  });

  it('sends only role and content to the API', async () => {
    await ask([
      { role: 'user', content: 'show me overhear' },
      { role: 'assistant', content: 'Here.', actions: [{ action: { kind: 'open_project', key: 'overhear' }, status: 'done' }] },
      { role: 'user', content: 'and the resume' },
    ]);
    expect(sent[0].messages).toEqual([
      { role: 'user', content: 'show me overhear' },
      { role: 'assistant', content: 'Here.' },
      { role: 'user', content: 'and the resume' },
    ]);
  });
});
