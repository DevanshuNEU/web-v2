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
import { useMobileStore } from '@/store/mobileStore';

function search(query: string) {
  render(<Spotlight />);
  act(() => useSpotlightStore.getState().open());
  fireEvent.change(screen.getByRole('combobox'), { target: { value: query } });
  return screen.getAllByRole('option');
}

beforeEach(() => {
  useSpotlightStore.getState().close();
  useAssistantUiStore.setState({ open: false });
  useHandoffStore.setState({ pendingProject: null, pendingPath: null, pendingPost: null });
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

  it('leads a post with the Writing tile, the app it opens in', () => {
    const rows = search('rerankers');
    expect(rows[0].querySelector('[data-row-lead] [data-app-tile="writing"]')).not.toBeNull();
  });

  it('a post opens in the Writing app on that post', () => {
    search('rerankers');
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(useOSStore.getState().windows.map((w) => w.appType)).toEqual(['writing']);
    expect(useHandoffStore.getState().pendingPost).toBe('rerankers-code-search');
    expect(useHandoffStore.getState().pendingPath).toBeNull();
  });
});

describe('phone search', () => {
  it('lists matches before Ask too', () => {
    render(<SpotlightResults query="rag" />);
    const rows = screen.getAllByRole('button');
    expect(rows[0]).toHaveTextContent('RAG Pipelines');
    expect(rows.at(-1)).toHaveTextContent('Ask AI');
  });

  it('opens a post in the Writing app on that post', () => {
    useMobileStore.setState({ openAppType: null });
    render(<SpotlightResults query="rerankers" />);
    fireEvent.click(screen.getAllByRole('button')[0]);
    expect(useMobileStore.getState().openAppType).toBe('writing');
    expect(useHandoffStore.getState().pendingPost).toBe('rerankers-code-search');
  });
});
