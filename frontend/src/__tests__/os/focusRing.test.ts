import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// WCAG 2.2 SC 1.4.11: a focus indicator needs 3:1 against what is around it.
// Blurple at full strength is about 4.7:1 on white and 4.6:1 on the dark
// surface; at 60% alpha it fell to about 2.4:1, so the ring stays opaque.
const css = readFileSync(path.resolve(__dirname, '../../app/globals.css'), 'utf8');
const ruleFor = (selector: string) => {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(^|\\n)${esc}\\s*\\{([^}]*)\\}`))![2];
};

describe('focus ring', () => {
  it('draws a 3px opaque accent outline on controls', () => {
    expect(ruleFor(':focus-visible')).toMatch(/outline:\s*3px solid rgb\(var\(--color-accent\)\);/);
  });

  // A whole window is a big target: it shows focus with its active shadow
  // and a 1px opaque accent line instead of a thick outline.
  it('marks a focused window with the active shadow and a 1px accent line', () => {
    const rule = ruleFor('[data-window]:focus-visible');
    expect(rule).toMatch(/outline:\s*none;/);
    expect(rule).toMatch(/box-shadow:\s*0 0 0 1px rgb\(var\(--color-accent\)\),\s*var\(--shadow-window\);/);
  });

  it('draws the line inside the edge of a maximized window', () => {
    const rule = ruleFor('[data-window][data-maximized]:focus-visible');
    expect(rule).toMatch(/outline:\s*1px solid rgb\(var\(--color-accent\)\);/);
    expect(rule).toMatch(/outline-offset:\s*-1px;/);
  });
});
