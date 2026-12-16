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

export const useWorkspaceStore = create<WorkspaceState>(() => ({
  workspaces: [],
  currentId: readStoredId(),
  loading: false,
  loaded: false,

  loadWorkspaces,
  applyWorkspaces,
  reset,
  setCurrent,
}));

async function loadWorkspaces(): Promise<void> {
  const token = localStorage.getItem(STORAGE_KEYS.token);
  useWorkspaceStore.setState({ loading: true });
  try {
    const list = await queryClient.query({
      queryKey: queryKeys.workspaces,
      queryFn: () => getAllWorkspaces(),
      staleTime: 60_000,
    });
    if (token === localStorage.getItem(STORAGE_KEYS.token)) {
      const { applyWorkspaces, currentId } = useWorkspaceStore.getState();
      applyWorkspaces(list, currentId);
    }
  } finally {
    if (token === localStorage.getItem(STORAGE_KEYS.token)) useWorkspaceStore.setState({ loading: false });
  }
}

function applyWorkspaces(list: Workspace[], preferredId: number | null): void {
  const currentId = list.some((workspace) => workspace.id === preferredId) ? preferredId : null;
  useWorkspaceStore.getState().setCurrent(currentId);
  useWorkspaceStore.setState({ workspaces: list, loaded: true });
}

function reset(): void {
  useWorkspaceStore.getState().setCurrent(null);
  useWorkspaceStore.setState({ workspaces: [], loading: false, loaded: false });
}

function setCurrent(id: number | null): void {
  if (id == null) localStorage.removeItem(STORAGE_KEYS.workspaceId);
  else localStorage.setItem(STORAGE_KEYS.workspaceId, String(id));
  const previousId = useWorkspaceStore.getState().currentId;
  if (id === previousId) return;
  useWorkspaceStore.setState({ currentId: id });
  useTaskDraftStore.setState({ drafts: {} });
  // Removal cancels pending fetches and finishes before the workspace can be reselected.
  queryClient.removeQueries({ queryKey: ["workspace", previousId] });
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
}
