import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import { isNonEmptyString } from "@/utils/isNonEmptyString";

export interface TabChange {
  kind: "task" | "canvas" | "settings";
  label?: string | undefined;
  dirty: boolean;
  busy: boolean;
  canSave: boolean;
  save: () => Promise<boolean>;
  discard?: () => void;
}

type TabChanges = Record<string, TabChange>;
const emptyChanges: TabChanges = {};

export function createTabChangeStore() {
  return createStore<Record<string, TabChanges>>(() => ({}));
}

type TabChangeStore = ReturnType<typeof createTabChangeStore>;
const emptyStore = createTabChangeStore();
export const StudioTabContext = createContext<{ store: TabChangeStore; key: string } | null>(null);

export function useTabChanges(store: TabChangeStore, key?: string) {
  return useStore(store, (state) => (isNonEmptyString(key) ? (state[key] ?? emptyChanges) : emptyChanges));
}

export function useCurrentTabChanges() {
  const context = useContext(StudioTabContext);
  return useTabChanges(context?.store ?? emptyStore, context?.key);
}

export function useTrackTabChange(id: string, change: TabChange) {
  const context = useContext(StudioTabContext);
  const current = useRef(change);
  const { kind, label, dirty, busy, canSave } = change;

  useLayoutEffect(() => {
    current.current = change;
  });

  useLayoutEffect(() => {
    if (!context || (!dirty && !busy)) return;
    const { store, key } = context;
    const entry: TabChange = {
      kind,
      label,
      dirty,
      busy,
      canSave,
      save: () => current.current.save(),
      discard: () => current.current.discard?.(),
    };
    store.setState((tabs) => ({ [key]: { ...tabs[key], [id]: entry } }));
    return () => {
      store.setState((tabs) => {
        const { [id]: _removed, ...remaining } = tabs[key] ?? emptyChanges;
        return { [key]: remaining };
      });
    };
  }, [context, id, kind, label, dirty, busy, canSave]);
}

export function nodeChangeId(vertexId: string) {
  return `node:${vertexId}`;
}
