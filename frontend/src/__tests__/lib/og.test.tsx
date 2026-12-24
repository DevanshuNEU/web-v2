import { describe, it, expect } from 'vitest';
import { renderOgCard, OG_SIZE } from '@/lib/og';

/** Width and height from a PNG's IHDR chunk. */
function pngSize(buf: Buffer) {
  expect(buf.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

async function render(card: Parameters<typeof renderOgCard>[0]) {
  const res = await renderOgCard(card);
  expect(res.headers.get('content-type')).toBe('image/png');
  return Buffer.from(await res.arrayBuffer());
}

describe('renderOgCard', () => {
  it('draws a 1200x630 PNG with results in the window', async () => {
    const png = await render({
      title: 'Devanshu Chicholikar',
      subtitle: 'Software + AI Engineer, Boston, MA',
      stats: [{ metric: '94%', label: 'OpenCodeIntel', note: 'Average Hit@1, 665 queries' }],
    });
    expect(pngSize(png)).toEqual(OG_SIZE);
  }, 30_000);

  it('draws list rows and the byline fallback at the same size', async () => {
    const list = await render({ kicker: 'writing', title: 'Writing', subtitle: 'Posts', items: [{ title: 'A post', detail: 'Its subtitle' }] });
    const byline = await render({ kicker: 'about', title: 'About', subtitle: 'How I got here' });
    expect(pngSize(list)).toEqual(OG_SIZE);
    expect(pngSize(byline)).toEqual(OG_SIZE);
  }, 30_000);
});
