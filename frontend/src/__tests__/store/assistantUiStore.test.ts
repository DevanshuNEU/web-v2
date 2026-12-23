// @vitest-environment jsdom

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useAssistantUiStore } from '@/store/assistantUiStore';
import { useChatStore } from '@/store/chatStore';
import { useMobileStore } from '@/store/mobileStore';
import { useOSStore } from '@/store/osStore';

function setWidth(px: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: px });
}

beforeEach(() => {
  useChatStore.getState().reset();
  useAssistantUiStore.setState({ open: false });
  useMobileStore.setState({ openApps: [], openAppType: null, locked: false });
  useOSStore.setState({ windows: [], activeWindowId: null });
  // Desktop width by default so the window path is exercised unless a test opts into mobile.
  setWidth(1280);
});

afterEach(() => {
  setWidth(1024);
});

describe('assistantUiStore: desktop routing (opens the DevAI window)', () => {
  const devAiWindows = () => useOSStore.getState().windows.filter((w) => w.appType === 'dev-ai');

  it('openAssistant(seed) seeds chatStore and opens the DevAI window', () => {
    useAssistantUiStore.getState().openAssistant('What do you build?');
    expect(useChatStore.getState().seed).toBe('What do you build?');
    expect(devAiWindows()).toHaveLength(1);
    expect(useMobileStore.getState().openAppType).toBeNull();
  });

  it('openAssistant() with no seed leaves the seed null', () => {
    useAssistantUiStore.getState().openAssistant();
    expect(useChatStore.getState().seed).toBeNull();
    expect(devAiWindows()).toHaveLength(1);
  });

  it('a second ask focuses the open DevAI window instead of opening another', () => {
    useAssistantUiStore.getState().openAssistant('one');
    useAssistantUiStore.getState().openAssistant('two');
    expect(devAiWindows()).toHaveLength(1);
    expect(useChatStore.getState().seed).toBe('two');
  });
});

describe('assistantUiStore: mobile routing (opens the DevAI app)', () => {
  it('openAssistant(seed) seeds chatStore and opens the dev-ai app', () => {
    setWidth(390);
    useAssistantUiStore.getState().openAssistant('How is your RAG different?');
    expect(useChatStore.getState().seed).toBe('How is your RAG different?');
    expect(useMobileStore.getState().openAppType).toBe('dev-ai');
    expect(useOSStore.getState().windows).toHaveLength(0);
  });

  it('openAssistant() with no seed still opens the dev-ai app', () => {
    setWidth(390);
    useAssistantUiStore.getState().openAssistant();
    expect(useChatStore.getState().seed).toBeNull();
    expect(useMobileStore.getState().openAppType).toBe('dev-ai');
  });
});
