"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { MODE_HOME, type AppMode } from "@/lib/mode/constants";
import {
  MODE_CHANGE_EVENT,
  readMode,
  writeMode,
} from "@/lib/mode/storage";

type ModeContextValue = {
  userId: string;
  mode: AppMode | null;
  ready: boolean;
  setMode: (mode: AppMode) => void;
  homeFor: (mode: AppMode) => string;
};

const ModeContext = createContext<ModeContextValue | null>(null);

/**
 * Choices made this session, so the UI follows them even when localStorage
 * refuses the write (private mode, quota). Cleared when another tab changes
 * storage.
 */
const sessionModes = new Map<string, AppMode | null>();

function subscribeToModeChanges(onChange: () => void): () => void {
  function onStorage() {
    sessionModes.clear();
    onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(MODE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(MODE_CHANGE_EVENT, onChange);
  };
}

function subscribeToNothing(): () => void {
  return () => {};
}

type ModeProviderProps = {
  userId: string;
  children: ReactNode;
};

export function ModeProvider({ userId, children }: ModeProviderProps) {
  // The server cannot read localStorage, so while React hydrates the server
  // HTML both values use their server snapshot (not ready, no mode) and the
  // stored mode is applied right after. Later client-side mounts read the
  // stored mode synchronously, so soft navigations do not flash ModeGate.
  const mode = useSyncExternalStore(
    subscribeToModeChanges,
    () =>
      sessionModes.has(userId)
        ? (sessionModes.get(userId) ?? null)
        : readMode(userId),
    () => null,
  );
  const ready = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  const setMode = useCallback(
    (next: AppMode) => {
      sessionModes.set(userId, next);
      writeMode(userId, next);
      window.dispatchEvent(new Event(MODE_CHANGE_EVENT));
    },
    [userId],
  );

  const value = useMemo(
    () => ({
      userId,
      mode,
      ready,
      setMode,
      homeFor: (m: AppMode) => MODE_HOME[m],
    }),
    [userId, mode, ready, setMode],
  );

  return (
    <ModeContext.Provider value={value}>{children}</ModeContext.Provider>
  );
}

export function useMode(): ModeContextValue {
  const context = useContext(ModeContext);
  if (!context) {
    throw new Error("useMode must be used within ModeProvider");
  }
  return context;
}

/** Test helper */
export function resetModeReadyCache(): void {
  sessionModes.clear();
}
