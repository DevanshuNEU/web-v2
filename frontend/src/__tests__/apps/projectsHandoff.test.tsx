// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, act, waitFor } from '@testing-library/react';
import ProjectsApp from '@/components/apps/ProjectsApp';
import { useHandoffStore } from '@/store/handoffStore';
import { projectMeta } from '@/data/projectMeta';

const stage = () => document.querySelector('[data-projects-stage] h2')?.textContent;
const keys = Object.keys(projectMeta);
const featured = keys.filter((k) => projectMeta[k].featured)[1];
const unfeatured = keys.find((k) => !projectMeta[k].featured)!;

beforeEach(() => {
  vi.stubGlobal('matchMedia', vi.fn((media: string) => ({
    matches: false, media, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
  })));
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  useHandoffStore.setState({ pendingProject: null, pendingPath: null });
});

describe('Projects opened from search', () => {
  it.each([featured, unfeatured])('starts on %s, with no flash of the default project', (key) => {
    useHandoffStore.getState().setPendingProject(key);
    render(<ProjectsApp />);
    expect(stage()).toBe(projectMeta[key].displayName);
    expect(useHandoffStore.getState().pendingProject).toBeNull();
  });

  it('switches a window that is already open', async () => {
    render(<ProjectsApp />);
    act(() => useHandoffStore.getState().setPendingProject(unfeatured));
    await waitFor(() => expect(stage()).toBe(projectMeta[unfeatured].displayName));
  });
});
