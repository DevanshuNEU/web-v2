import { create } from 'zustand';
import type { ChatMessage } from '@/lib/conciergeContext';
import type { DevAction } from '@/lib/devaiActions';

/** An OS action DevAI proposed in a reply: run, or waiting for a tap (phone). */
export interface ChatAction {
  action: DevAction;
  status: 'done' | 'pending';
}

/** A turn as the panel shows it. Only role and content go to the API. */
export interface ChatTurn extends ChatMessage {
  actions?: ChatAction[];
}

/**
 * Conversation state for the Chat app. Session-only (not persisted to
 * localStorage): the thread survives closing/reopening the window within a
 * session, but a page reload starts fresh.
 */
export type ChatStatus = 'idle' | 'thinking' | 'streaming';

interface ChatStore {
  messages: ChatTurn[];
  status: ChatStatus;
  /** A question handed off from Spotlight / Terminal, consumed on mount. */
  seed: string | null;

  setStatus: (status: ChatStatus) => void;
  addUser: (content: string) => void;
  /** Push an empty assistant turn to stream deltas into. */
  startAssistant: () => void;
  appendAssistant: (delta: string) => void;
  /** Attach an action to the latest assistant turn. */
  addAction: (action: DevAction, status: ChatAction['status']) => void;
  /** Mark an action as run (the phone runs them on a tap). */
  markActionDone: (messageIndex: number, actionIndex: number) => void;
  /** Drop the trailing assistant turn (used to undo a placeholder on error). */
  dropLastAssistant: () => void;
  setSeed: (q: string | null) => void;
  reset: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  status: 'idle',
  seed: null,

  setStatus: (status) => set({ status }),

  addUser: (content) =>
    set((s) => ({ messages: [...s.messages, { role: 'user', content }] })),

  startAssistant: () =>
    set((s) => ({
      messages: [...s.messages, { role: 'assistant', content: '' }],
      status: 'streaming',
    })),

  appendAssistant: (delta) =>
    set((s) => {
      const messages = s.messages.slice();
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        if (messages[i].role === 'assistant') {
          messages[i] = { ...messages[i], content: messages[i].content + delta };
          break;
        }
      }
      return { messages };
    }),

  addAction: (action, status) =>
    set((s) => {
      const messages = s.messages.slice();
      for (let i = messages.length - 1; i >= 0; i -= 1) {
        if (messages[i].role === 'assistant') {
          messages[i] = { ...messages[i], actions: [...(messages[i].actions ?? []), { action, status }] };
          break;
        }
      }
      return { messages };
    }),

  markActionDone: (messageIndex, actionIndex) =>
    set((s) => {
      const turn = s.messages[messageIndex];
      if (!turn?.actions?.[actionIndex]) return {};
      const messages = s.messages.slice();
      const actions = turn.actions.slice();
      actions[actionIndex] = { ...actions[actionIndex], status: 'done' };
      messages[messageIndex] = { ...turn, actions };
      return { messages };
    }),

  dropLastAssistant: () =>
    set((s) => {
      const messages = s.messages.slice();
      if (messages.length && messages[messages.length - 1].role === 'assistant') {
        messages.pop();
      }
      return { messages };
    }),

  setSeed: (seed) => set({ seed }),

  reset: () => set({ messages: [], status: 'idle', seed: null }),
}));
