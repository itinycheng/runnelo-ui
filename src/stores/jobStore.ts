import { create } from "zustand";
import type { JobTreeNode, WorkflowLifecycleStatus } from "@/types/job";
import type { JobInfo, JobFlow } from "@/types/entities";
import { findNodeById, updateNodeById, removeNodeById, insertChild, collectSubtreeIds } from "@/utils/tree";
import {
  getJobGroups,
  getJobsByGroup,
  searchJobs,
  updateJobTags,
  getJobInfo,
  createJobInfo,
  updateJobInfo,
  createJobGroup,
  renameJobGroup,
  deleteJobGroup,
  renameTreeNode,
  deleteTreeNode,
} from "@/api/job";
import {
  getJobFlow,
  createJobFlow,
  updateJobFlow,
  copyJobFlow,
  startSchedule,
  stopSchedule,
  runFlowOnce,
  updateFlowGraph,
} from "@/api/jobFlow";
import type { FlowGraph } from "@/types/flow";
import { queryClient } from "@/app/queryClient";
import { queryKeys } from "@/api/queryKeys";
import { STORAGE_KEYS } from "@/constants/storage";
import { USE_MOCK_DEFINITION_GROUPS } from "@/config";

type MockTaskSettings = Pick<JobFlow, "cronExpr" | "config" | "priority" | "timeout" | "alerts">;
type MockTaskJobInfo = JobInfo & { mockDefinitionSettings?: MockTaskSettings };

function taskSettingsAsFlow(job: MockTaskJobInfo): JobFlow {
  const settings = job.mockDefinitionSettings;
  return {
    id: job.id,
    name: job.name,
    type: "JOB_FLOW",
    cronExpr: settings?.cronExpr,
    config: settings?.config ?? { parallelism: 1 },
    priority: settings?.priority,
    timeout: settings?.timeout ?? { enable: false },
    alerts: settings?.alerts ?? [],
    params: job.params,
  };
}

export interface OpenTab {
  key: string;
  node: JobTreeNode;
  initialTask?: JobInfo;
}

export interface WorkflowState {
  treeData: JobTreeNode[];
  selectedNode: JobTreeNode | null;
  treeLoading: boolean;
  loadingGroups: Set<string>;
  loadedGroups: Set<string>;
  searchExpandedKeys: string[] | null;
  openTabs: OpenTab[];
  activeTabKey: string | null;

  fetchTree: () => Promise<void>;
  fetchGroupChildren: (groupId: string) => Promise<void>;
  searchTree: (keyword: string, types: string[], statuses?: string[]) => Promise<void>;
  selectNode: (node: JobTreeNode | null) => Promise<void>;
  addNode: (node: JobTreeNode) => void;
  updateNodeName: (nodeId: string, newName: string) => void;
  patchNode: (nodeId: string, patch: Partial<JobTreeNode>) => void;
  removeNode: (nodeId: string) => void;
  createGroup: (name: string, pid: string) => Promise<void>;
  createWorkflow: (name: string, pid: string) => Promise<void>;
  renameNode: (node: JobTreeNode, name: string) => Promise<void>;
  deleteNode: (node: JobTreeNode) => Promise<void>;
  runOnce: (nodeId: string) => Promise<string>;
  setLifecycleStatus: (nodeId: string, status: WorkflowLifecycleStatus) => Promise<void>;
  copyDefinition: (nodeId: string) => Promise<void>;
  setNodeTags: (nodeId: string, tags: string[]) => Promise<void>;
  openTab: (node: JobTreeNode, initialTask?: JobInfo) => void;
  openTaskDraft: (task: JobInfo, groupId: string) => void;
  moveTab: (sourceKey: string, targetKey: string) => void;
  closeTab: (key: string) => void;
  setActiveTab: (key: string) => void;
  loadJobInfo: (nodeId: string) => Promise<JobInfo | null>;
  saveJobInfo: (nodeId: string, info: JobInfo) => Promise<JobInfo>;
  loadJobFlow: (nodeId: string) => Promise<JobFlow | null>;
  saveJobFlow: (nodeId: string, flow: Partial<JobFlow>) => Promise<void>;
  saveFlowGraph: (nodeId: string, flow: FlowGraph) => Promise<void>;
}

// Re-exported so existing imports (`@/stores/jobStore`) keep working; the tree
// helpers themselves now live in `@/utils/tree` and are depth-agnostic.
export { findNodeById } from "@/utils/tree";

function persistedNodeId(node: JobTreeNode): string {
  if (node.refId == null) return node.id;
  return `${node.kind === "workflow" ? "flow" : "job"}:${node.refId}`;
}

function findTaskEditorNode(state: WorkflowState, id: string): JobTreeNode | undefined {
  return findNodeById(state.treeData, id) ?? state.openTabs.find((tab) => tab.key === id || tab.node.id === id)?.node;
}

function removeTreeNodeWithCount(tree: JobTreeNode[], nodeId: string, target: JobTreeNode | null): JobTreeNode[] {
  const withoutNode = removeNodeById(tree, nodeId);
  if (!target?.pid) return withoutNode;
  return updateNodeById(withoutNode, target.pid, (parent) => ({
    ...parent,
    childCount: parent.childCount == null ? undefined : Math.max(0, parent.childCount - 1),
  }));
}

function activeWorkspaceId(): number | null {
  const value = Number(localStorage.getItem(STORAGE_KEYS.workspaceId));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function invalidateDefinitions(): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(activeWorkspaceId()) });
}

const taskWrites = new Map<string, Promise<unknown>>();

/** Settings read and merge the persisted task before writing, so serialize them with editor saves. */
function writeTask<T>(workspaceId: number | null, taskId: number, save: () => Promise<T>): Promise<T> {
  const key = `${workspaceId}:${taskId}`;
  const token = localStorage.getItem(STORAGE_KEYS.token);
  const perform = () => {
    if (workspaceId !== activeWorkspaceId() || token !== localStorage.getItem(STORAGE_KEYS.token)) {
      throw new Error("The workspace or session changed before the task could be saved");
    }
    return save();
  };
  const write = (taskWrites.get(key) ?? Promise.resolve()).then(perform, perform);
  taskWrites.set(key, write);
  return write.finally(() => {
    if (taskWrites.get(key) === write) taskWrites.delete(key);
  });
}

async function saveTaskSettings(taskId: number, flow: Partial<JobFlow>, workspaceId: number | null) {
  const job = (await getJobInfo(taskId)) as MockTaskJobInfo;
  if (workspaceId !== activeWorkspaceId()) return;
  const settings = { ...taskSettingsAsFlow(job), ...flow };
  const updated: MockTaskJobInfo = {
    ...job,
    params: settings.params,
    ...(USE_MOCK_DEFINITION_GROUPS
      ? {
          mockDefinitionSettings: {
            cronExpr: settings.cronExpr,
            config: settings.config,
            priority: settings.priority,
            timeout: settings.timeout,
            alerts: settings.alerts,
          },
        }
      : {}),
  };
  await updateJobInfo(updated);
  await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
}

async function workflowSettingsPatch(nodeId: string | number, patch: Partial<JobFlow>): Promise<Partial<JobFlow>> {
  const latest = patch.id == null || patch.config || patch.timeout ? await getJobFlow(patch.id ?? nodeId) : undefined;
  return {
    ...patch,
    id: patch.id ?? latest?.id,
    config: patch.config && { ...latest?.config, ...patch.config },
    timeout: patch.timeout && { ...latest?.timeout, ...patch.timeout },
  };
}

function newWorkflowDefinition(flow: Partial<JobFlow>): JobFlow | undefined {
  const { id, name, type } = flow;
  if (id == null && name != null && type != null) return { ...flow, name, type };
}

let nextTaskDraftId = 0;

export const useJobStore = create<WorkflowState>((set, get) => ({
  treeData: [],
  selectedNode: null,
  treeLoading: false,
  loadingGroups: new Set(),
  loadedGroups: new Set(),
  searchExpandedKeys: null,
  openTabs: [],
  activeTabKey: null,

  fetchTree: async () => {
    set({ treeLoading: true });
    try {
      const workspaceId = activeWorkspaceId();
      const groups = await queryClient.fetchQuery({
        queryKey: queryKeys.definitions.root(workspaceId),
        queryFn: getJobGroups,
      });
      set({ treeData: Array.isArray(groups) ? groups : [], loadedGroups: new Set(), searchExpandedKeys: null });
    } finally {
      set({ treeLoading: false });
    }
  },

  fetchGroupChildren: async (groupId) => {
    const { loadingGroups, loadedGroups } = get();
    if (loadedGroups.has(groupId) || loadingGroups.has(groupId)) return;

    const newLoading = new Set(loadingGroups);
    newLoading.add(groupId);
    set({ loadingGroups: newLoading });

    try {
      const workspaceId = activeWorkspaceId();
      const children = await queryClient.fetchQuery({
        queryKey: queryKeys.definitions.children(workspaceId, groupId),
        queryFn: () => getJobsByGroup(groupId),
      });
      const safeChildren = Array.isArray(children) ? children : [];
      const { treeData, loadingGroups: currentLoading, loadedGroups: currentLoaded } = get();
      const newTree = updateNodeById(treeData, groupId, (group) => ({ ...group, children: safeChildren }));
      const newLoadingSet = new Set(currentLoading);
      newLoadingSet.delete(groupId);
      const newLoadedSet = new Set(currentLoaded);
      newLoadedSet.add(groupId);
      set({ treeData: newTree, loadingGroups: newLoadingSet, loadedGroups: newLoadedSet });
    } catch {
      const { loadingGroups: currentLoading } = get();
      const newLoadingSet = new Set(currentLoading);
      newLoadingSet.delete(groupId);
      set({ loadingGroups: newLoadingSet });
    }
  },

  searchTree: async (keyword, types, statuses) => {
    set({ treeLoading: true });
    try {
      const workspaceId = activeWorkspaceId();
      const results = await queryClient.fetchQuery({
        queryKey: queryKeys.definitions.search(workspaceId, keyword, types, statuses ?? []),
        queryFn: () => searchJobs({ keyword, types, statuses }),
      });
      const list = Array.isArray(results) ? results : [];
      set({
        treeData: list,
        loadedGroups: new Set(list.map((g) => g.id)),
        searchExpandedKeys: list.map((g) => g.id),
      });
    } finally {
      set({ treeLoading: false });
    }
  },

  selectNode: async (node) => {
    set({ selectedNode: node });
    if (!node || node.kind === "group") return;
    get().openTab(node);
  },

  addNode: (node) => {
    const { treeData } = get();
    // A node with no parent (empty `pid`) is a root node; otherwise it is
    // appended to its parent's children, at whatever depth the parent lives.
    if (!node.pid) {
      set({ treeData: [...treeData, node] });
    } else {
      set({ treeData: insertChild(treeData, node.pid, node) });
    }
  },

  updateNodeName: (nodeId, newName) => {
    set({ treeData: updateNodeById(get().treeData, nodeId, (node) => ({ ...node, name: newName })) });
  },

  patchNode: (nodeId, patch) => {
    set((state) => ({
      treeData: updateNodeById(state.treeData, nodeId, (node) => ({ ...node, ...patch })),
      selectedNode: state.selectedNode?.id === nodeId ? { ...state.selectedNode, ...patch } : state.selectedNode,
      openTabs: state.openTabs.map((tab) =>
        tab.node.id === nodeId ? { ...tab, node: { ...tab.node, ...patch } } : tab,
      ),
    }));
  },

  runOnce: async (nodeId) => {
    const node = findNodeById(get().treeData, nodeId);
    const flowRunId = await runFlowOnce(node ? persistedNodeId(node) : nodeId);
    // Reflect the triggered run immediately in the node's last-run indicator.
    get().patchNode(nodeId, { status: "running" });
    return String(flowRunId);
  },

  setLifecycleStatus: async (nodeId, status) => {
    const node = findNodeById(get().treeData, nodeId);
    if (node?.kind === "task") {
      const job = await getJobInfo(node.refId ?? nodeId);
      await updateJobInfo({ ...job, status: status === "ONLINE" ? "ONLINE" : "OFFLINE" });
    } else if (status === "SCHEDULING") {
      await startSchedule(node ? persistedNodeId(node) : nodeId);
    } else if (node?.lifecycleStatus === "SCHEDULING") {
      await stopSchedule(persistedNodeId(node));
    } else {
      const flow = await getJobFlow(node?.refId ?? nodeId);
      await updateJobFlow({ ...flow, status });
    }
    await invalidateDefinitions();
    get().patchNode(nodeId, { lifecycleStatus: status });
  },

  copyDefinition: async (nodeId) => {
    // /jobFlow/copy returns only the new id; clone the source tree node under
    // the same parent so the copy appears immediately.
    const src = findNodeById(get().treeData, nodeId);
    const newId = await copyJobFlow(src ? persistedNodeId(src) : nodeId);
    await invalidateDefinitions();
    if (src) {
      get().addNode({ ...src, id: `flow:${newId}`, refId: newId, name: `${src.name}-copy`, children: undefined });
    }
  },

  setNodeTags: async (nodeId, tags) => {
    const node = findNodeById(get().treeData, nodeId);
    await updateJobTags(node ? persistedNodeId(node) : nodeId, tags);
    await invalidateDefinitions();
    get().patchNode(nodeId, { tags });
  },

  removeNode: (nodeId) => {
    const { treeData, selectedNode, openTabs, activeTabKey } = get();
    const target = findNodeById(treeData, nodeId);
    const newTree = removeTreeNodeWithCount(treeData, nodeId, target);
    // Removing a node drops its whole subtree, so tabs/selection for any
    // descendant must be cleaned up too.
    const removedIds = new Set<string>(target ? collectSubtreeIds(target) : [nodeId]);
    const matchesDefinition = (node: JobTreeNode) =>
      target?.kind !== "group" && target?.refId != null && node.kind === target.kind && node.refId === target.refId;

    const newTabs = openTabs.filter((tab) => !removedIds.has(tab.node.id) && !matchesDefinition(tab.node));
    const newActiveKey =
      activeTabKey && !newTabs.some((tab) => tab.key === activeTabKey)
        ? (newTabs[newTabs.length - 1]?.key ?? null)
        : activeTabKey;

    let newSelected = selectedNode;
    if (selectedNode && (removedIds.has(selectedNode.id) || matchesDefinition(selectedNode))) {
      newSelected = newActiveKey ? (newTabs.find((t) => t.key === newActiveKey)?.node ?? null) : null;
    }

    set({ treeData: newTree, selectedNode: newSelected, openTabs: newTabs, activeTabKey: newActiveKey });
  },

  createGroup: async (name, pid) => {
    const id = await createJobGroup({ name, pid });
    await invalidateDefinitions();
    get().addNode({ id: String(id), name, kind: "group", pid, children: [] });
  },

  createWorkflow: async (name, pid) => {
    const workspaceId = activeWorkspaceId();
    const id = await createJobFlow(
      {
        name,
        type: "JOB_FLOW",
        config: { parallelism: 1 },
        timeout: { enable: false },
      },
      pid,
    );
    if (workspaceId !== activeWorkspaceId()) return;
    const node: JobTreeNode = {
      id: `flow:${id}`,
      refId: id,
      name,
      kind: "workflow",
      pid,
      lifecycleStatus: "OFFLINE",
    };
    get().addNode(node);
    await get().selectNode(node);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.options(workspaceId, "flows", []) }),
    ]);
  },

  renameNode: async (node, name) => {
    if (node.kind === "group") {
      await renameJobGroup({ id: node.id, name });
    } else {
      await renameTreeNode({ id: persistedNodeId(node), name });
    }
    await invalidateDefinitions();
    get().updateNodeName(node.id, name);
  },

  deleteNode: async (node) => {
    if (node.kind === "group") {
      await deleteJobGroup(node.id);
    } else {
      await deleteTreeNode(persistedNodeId(node));
    }
    await invalidateDefinitions();
    get().removeNode(node.id);
  },

  openTaskDraft: (task, pid) => {
    const node: JobTreeNode = {
      id: `draft:${++nextTaskDraftId}`,
      name: task.name,
      kind: "task",
      jobType: task.type,
      pid,
    };
    get().openTab(node, task);
    set({ selectedNode: node });
  },

  openTab: (node, initialTask) => {
    const { openTabs } = get();
    const existing = openTabs.find(
      (tab) =>
        tab.node.id === node.id || (node.refId != null && tab.node.kind === node.kind && tab.node.refId === node.refId),
    );
    if (!existing) {
      const tab = initialTask ? { key: node.id, node, initialTask } : { key: node.id, node };
      set({ openTabs: [...openTabs, tab], activeTabKey: node.id });
    } else {
      set({ activeTabKey: existing.key });
    }
  },

  moveTab: (sourceKey, targetKey) => {
    const { openTabs } = get();
    const from = openTabs.findIndex((tab) => tab.key === sourceKey);
    const to = openTabs.findIndex((tab) => tab.key === targetKey);
    if (from < 0 || to < 0 || from === to) return;

    const tabs = [...openTabs];
    const [tab] = tabs.splice(from, 1);
    tabs.splice(to, 0, tab);
    set({ openTabs: tabs });
  },

  closeTab: (key) => {
    const { openTabs, activeTabKey } = get();
    const newTabs = openTabs.filter((tab) => tab.key !== key);
    let newActiveKey = activeTabKey;
    if (activeTabKey === key) {
      const closedIndex = openTabs.findIndex((tab) => tab.key === key);
      newActiveKey = newTabs[closedIndex]?.key ?? newTabs[closedIndex - 1]?.key ?? null;
    }
    set({
      openTabs: newTabs,
      activeTabKey: newActiveKey,
      selectedNode: newActiveKey ? (newTabs.find((t) => t.key === newActiveKey)?.node ?? null) : null,
    });
  },

  setActiveTab: (key) => {
    const { openTabs } = get();
    const tab = openTabs.find((t) => t.key === key);
    set({ activeTabKey: key, selectedNode: tab?.node ?? null });
  },

  loadJobInfo: async (nodeId) => {
    const node = findTaskEditorNode(get(), nodeId);
    if (node && node.refId == null) return null;
    const id = String(node?.refId ?? nodeId);
    return queryClient.fetchQuery({
      queryKey: queryKeys.definitions.job(activeWorkspaceId(), id),
      queryFn: async () => {
        const job = await getJobInfo(id);
        if (job?.id == null) throw new Error("Task definition was not found");
        return job;
      },
    });
  },

  saveJobInfo: async (nodeId, info) => {
    const node = findTaskEditorNode(get(), nodeId);
    const workspaceId = activeWorkspaceId();
    const saved =
      info.id == null
        ? await createJobInfo(info, node?.pid)
        : await writeTask(workspaceId, info.id, () => updateJobInfo(info));
    if (workspaceId !== activeWorkspaceId()) return saved;
    const patch: Partial<JobTreeNode> = {
      name: saved.name,
      refId: saved.id,
      jobType: saved.type,
      lifecycleStatus: saved.status,
    };
    // Update the definition ID after creation while retaining the editor's tab key.
    if (!info.id && saved.id != null) {
      const id = `job:${saved.id}`;
      patch.id = id;
      if (node?.pid && !findNodeById(get().treeData, node.id)) {
        get().addNode({ ...node, ...patch, id });
      }
    }
    get().patchNode(node?.id ?? nodeId, patch);
    await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
    return saved;
  },

  loadJobFlow: async (nodeId) => {
    const node = findTaskEditorNode(get(), nodeId);
    if (node && node.refId == null) return null;
    try {
      const id = String(node?.refId ?? nodeId);
      if (node?.kind === "task") {
        return taskSettingsAsFlow(await getJobInfo(id));
      }
      return await queryClient.fetchQuery({
        queryKey: queryKeys.definitions.flow(activeWorkspaceId(), id),
        queryFn: () => getJobFlow(id),
      });
    } catch {
      return null;
    }
  },

  saveJobFlow: async (nodeId, flow) => {
    const workspaceId = activeWorkspaceId();
    const node = findTaskEditorNode(get(), nodeId);
    if (node?.kind === "task") {
      const taskId = node.refId;
      if (taskId == null) throw new Error("Save the task before editing its settings.");
      return writeTask(workspaceId, taskId, () => saveTaskSettings(taskId, flow, workspaceId));
    }
    const definition = newWorkflowDefinition(flow);
    if (definition) {
      const id = await createJobFlow(definition, node?.pid);
      if (workspaceId === activeWorkspaceId()) get().patchNode(nodeId, { name: definition.name, refId: id });
      await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
      return;
    }
    const patch = await workflowSettingsPatch(node?.refId ?? nodeId, flow);
    if (workspaceId !== activeWorkspaceId()) return;
    await updateJobFlow(patch);
    if (flow.name && workspaceId === activeWorkspaceId()) get().patchNode(nodeId, { name: flow.name, refId: patch.id });
    await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
  },

  saveFlowGraph: async (nodeId, flow) => {
    const workspaceId = activeWorkspaceId();
    await updateFlowGraph(nodeId, flow);
    await queryClient.invalidateQueries({ queryKey: queryKeys.definitions.all(workspaceId) });
  },
}));
