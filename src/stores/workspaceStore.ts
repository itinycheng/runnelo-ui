import { create } from "zustand";

import { queryKeys } from "@/api/queryKeys";
import { getAllWorkspaces } from "@/api/workspace";
import { queryClient } from "@/app/queryClient";
import { STORAGE_KEYS } from "@/constants/storage";
import { useJobStore } from "@/stores/jobStore";
import { useTaskDraftStore } from "@/stores/taskDraftStore";
import type { Workspace } from "@/types/workspace";

interface WorkspaceState {
  workspaces: Workspace[];
  currentId: number | null;
  preferredId: number | null;
  scopeSignal: AbortSignal;
  loadWorkspaces: () => Promise<void>;
  applyWorkspaces: (list: Workspace[], preferredId: number | null) => void;
  reset: () => void;
  setCurrent: (id: number | null) => void;
}

let scope = new AbortController();

export const useWorkspaceStore = create<WorkspaceState>(() => ({
  workspaces: [],
  currentId: null,
  preferredId: null,
  scopeSignal: scope.signal,

  loadWorkspaces,
  applyWorkspaces,
  reset,
  setCurrent,
}));

async function loadWorkspaces(): Promise<void> {
  const token = localStorage.getItem(STORAGE_KEYS.token);
  const list = await queryClient.query({
    queryKey: queryKeys.workspaces,
    queryFn: () => getAllWorkspaces(),
  });
  if (token === localStorage.getItem(STORAGE_KEYS.token)) useWorkspaceStore.setState({ workspaces: list });
}

function applyWorkspaces(workspaces: Workspace[], preferredId: number | null): void {
  useWorkspaceStore.setState({ workspaces, preferredId });
}

function reset(): void {
  setCurrent(null);
  useWorkspaceStore.setState({ workspaces: [], preferredId: null });
}

function setCurrent(id: number | null): void {
  const { currentId: previousId, preferredId } = useWorkspaceStore.getState();
  if (id === previousId) return;
  scope.abort();
  scope = new AbortController();
  useWorkspaceStore.setState({ currentId: id, preferredId: id ?? preferredId, scopeSignal: scope.signal });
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
