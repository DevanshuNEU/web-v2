import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/components/os/DesktopHome', () => ({ default: () => null }));

import Home from '@/app/page';

describe('home page markup', () => {
  // PostHog inserts its script before the first `body > script`. If that is
  // our JSON-LD, it lands inside React's tree before hydration (error #418).
  it('has no script at the top level, where PostHog would insert next to it', () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain('application/ld+json');
    expect(html.startsWith('<div data-os-root')).toBe(true);
    const root = html.slice(0, html.indexOf('</div>'));
    expect(root).toContain('application/ld+json');
  });
});
