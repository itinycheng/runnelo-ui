import { create } from "zustand";

import { queryKeys } from "@/api/queryKeys";
import { getAllWorkspaces } from "@/api/workspace";
import { queryClient } from "@/app/queryClient";
import { STORAGE_KEYS } from "@/constants/storage";
import { useJobStore } from "@/stores/jobStore";
import { useTaskDraftStore } from "@/stores/taskDraftStore";
import type { Workspace } from "@/types/workspace";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

interface WorkspaceState {
  workspaces: Workspace[];
  currentId: number | null;
  loading: boolean;
  loaded: boolean;
  loadWorkspaces: () => Promise<void>;
  applyWorkspaces: (list: Workspace[], preferredId: number | null) => void;
  reset: () => void;
  setCurrent: (id: number | null) => void;
}

function readStoredId(): number | null {
  const raw = localStorage.getItem(STORAGE_KEYS.workspaceId);
  if (!isNonEmptyString(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  currentId: readStoredId(),
  loading: false,
  loaded: false,

  loadWorkspaces: async () => {
    const token = localStorage.getItem(STORAGE_KEYS.token);
    set({ loading: true });
    try {
      const list = await queryClient.query({
        queryKey: queryKeys.workspaces,
        queryFn: () => getAllWorkspaces(),
        staleTime: 60_000,
      });
      if (token === localStorage.getItem(STORAGE_KEYS.token)) {
        get().applyWorkspaces(list, get().currentId);
      }
    } finally {
      if (token === localStorage.getItem(STORAGE_KEYS.token)) set({ loading: false });
    }
  },

  applyWorkspaces: (list, preferredId) => {
    const currentId = list.some((workspace) => workspace.id === preferredId) ? preferredId : null;
    get().setCurrent(currentId);
    set({ workspaces: list, loaded: true });
  },

  reset: () => {
    get().setCurrent(null);
    set({ workspaces: [], loading: false, loaded: false });
  },

  setCurrent: (id) => {
    if (id == null) localStorage.removeItem(STORAGE_KEYS.workspaceId);
    else localStorage.setItem(STORAGE_KEYS.workspaceId, String(id));
    const previousId = get().currentId;
    if (id === previousId) return;
    set({ currentId: id });
    useTaskDraftStore.setState({ drafts: {} });
    // Prevent data from the previous tenant appearing in the new workspace.
    void queryClient.cancelQueries({ queryKey: ["workspace", previousId] }).finally(() => {
      queryClient.removeQueries({ queryKey: ["workspace", previousId] });
    });
    useJobStore.setState({
      treeData: [],
      selectedNode: null,
      treeLoading: false,
      loadingGroups: new Set(),
      loadedGroups: new Set(),
      searchExpandedKeys: null,
      openTabs: [],
      activeTabKey: null,
    });
  },
}));
