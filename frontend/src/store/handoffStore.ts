import { create } from 'zustand';

/**
 * Where an app should land when another surface opens it. Same pattern as
 * terminalStore's pendingCommand: Spotlight stashes the target, opens the app,
 * and the app goes there once and clears it. It works for a new window, an open
 * one and the phone's full-screen view alike.
 */
interface HandoffStore {
  /** projectMeta key for the Projects app to show. */
  pendingProject: string | null;
  setPendingProject: (key: string | null) => void;
  /** Path on this site ("/writing/...") for the Browser app to load. */
  pendingPath: string | null;
  setPendingPath: (path: string | null) => void;
  /** Post slug for the Writing app to show. */
  pendingPost: string | null;
  setPendingPost: (slug: string | null) => void;
  /** projectMeta key whose live sandbox the Projects app should scroll to. */
  pendingSandbox: string | null;
  setPendingSandbox: (key: string | null) => void;
  /** Game slug for the Arcade to open, or 'launcher' for its game list. */
  pendingGame: string | null;
  setPendingGame: (slug: string | null) => void;
}

export const useHandoffStore = create<HandoffStore>((set) => ({
  pendingProject: null,
  setPendingProject: (pendingProject) => set({ pendingProject }),
  pendingPath: null,
  setPendingPath: (pendingPath) => set({ pendingPath }),
  pendingPost: null,
  setPendingPost: (pendingPost) => set({ pendingPost }),
  pendingSandbox: null,
  setPendingSandbox: (pendingSandbox) => set({ pendingSandbox }),
  pendingGame: null,
  setPendingGame: (pendingGame) => set({ pendingGame }),
}));

/**
 * A game request dies with the Arcade it was for: closed while still loading,
 * it must not steer the next ordinary open.
 */
export const forgetGameRequest = () => useHandoffStore.setState({ pendingGame: null });
