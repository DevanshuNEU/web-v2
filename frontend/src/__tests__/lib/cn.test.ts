import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn', () => {
  it('keeps a named size next to a text color', () => {
    expect(cn('text-ui', 'text-text')).toBe('text-ui text-text');
    expect(cn('text-head text-accent')).toBe('text-head text-accent');
  });

  it('lets a later size replace an earlier one', () => {
    expect(cn('text-sm', 'text-caption')).toBe('text-caption');
    expect(cn('text-body', 'text-lead')).toBe('text-lead');
  });
});
