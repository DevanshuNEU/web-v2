// @vitest-environment jsdom

import '../setup/dom';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import Spotlight from '@/components/os/Spotlight';
import SpotlightResults from '@/components/mobile/SpotlightResults';
import { useSpotlightStore } from '@/store/spotlightStore';
import { useOSStore } from '@/store/osStore';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { useHandoffStore } from '@/store/handoffStore';

function search(query: string) {
  render(<Spotlight />);
  act(() => useSpotlightStore.getState().open());
  fireEvent.change(screen.getByRole('combobox'), { target: { value: query } });
  return screen.getAllByRole('option');
}

beforeEach(() => {
  useSpotlightStore.getState().close();
  useAssistantUiStore.setState({ open: false });
  useHandoffStore.setState({ pendingProject: null, pendingPath: null });
  useOSStore.setState({ windows: [], activeWindowId: null, nextZIndex: 1000, windowCounter: 1 });
});

describe('Spotlight', () => {
  it('selects the matching app and keeps Ask last', () => {
    const rows = search('terminal');
    expect(rows[0]).toHaveTextContent('Terminal');
    expect(rows[0]).toHaveAttribute('aria-selected', 'true');
    expect(rows.at(-1)).toHaveTextContent('Ask Devanshu');
  });

  it('Enter on "terminal" opens Terminal and never the assistant', () => {
    search('terminal');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(useOSStore.getState().windows.map((w) => w.appType)).toEqual(['terminal']);
    expect(useAssistantUiStore.getState().open).toBe(false);
  });

  it('leads with Ask when nothing matches', () => {
    const rows = search('what is your visa status');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Ask Devanshu');
  });

  it('Cmd+Enter asks even when something matches', () => {
    search('terminal');
    fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
    // Asking opens the DevAI window, not the Terminal match.
    expect(useOSStore.getState().windows.map((w) => w.appType)).toEqual(['dev-ai']);
  });

  it('leads a row with the tile of the app it opens', () => {
    const [terminal] = search('terminal');
    expect(terminal.querySelector('[data-row-lead] [data-app-tile="terminal"]')).not.toBeNull();
  });

  it('gives a post a document glyph instead of an app tile', () => {
    const rows = search('rerankers');
    const lead = rows[0].querySelector('[data-row-lead]')!;
    expect(lead.querySelector('[data-app-tile]')).toBeNull();
    expect(lead.querySelector('svg')).not.toBeNull();
  });

  it('a post opens in the Browser at its own page', () => {
    search('rerankers');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(useOSStore.getState().windows.map((w) => w.appType)).toEqual(['browser']);
    expect(useHandoffStore.getState().pendingPath).toBe('/writing/rerankers-code-search');
  });
});

describe('phone search', () => {
  it('lists matches before Ask too', () => {
    render(<SpotlightResults query="rag" />);
    const rows = screen.getAllByRole('button');
    expect(rows[0]).toHaveTextContent('RAG Pipelines');
    expect(rows.at(-1)).toHaveTextContent('Ask AI');
  });
});
